import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Heart, SearchX, TriangleAlert } from 'lucide-react'
import Navbar from './components/Navbar'
import SearchAndFilter from './components/SearchAndFilter'
import PokemonGrid from './components/PokemonGrid'
import PokemonCard from './components/PokemonCard'
import EvolutionChain from './components/EvolutionChain'
import PokemonDetailModal from './components/PokemonDetailModal'
import CompareView from './components/CompareView'
import Login from './components/Login'
import SkeletonCard from './components/UI/SkeletonCard'
import useFetch from './hooks/useFetch'
import { loadFavorites, toggleFavorite } from './utils/localStorage'
import { borrarSesion, cargarSesion } from './utils/auth'
import { translateType } from './constants/types'

// ============================================================================
//  CONFIGURACIÓN DE LA API
// ============================================================================
// IMPORTANTE: esta app YA NO llama a pokeapi.co directamente.
// Llama a NUESTRO PROPIO SERVIDOR, que es quien sale a internet a buscar los
// datos. Por eso la dirección base es "/api" y no una URL completa:
//
//     Navegador  ──►  Nuestro backend  ──►  pokeapi.co
//                       (con caché)
//
// Al ser una ruta relativa, funciona igual en tu ordenador y en internet:
// el navegador la resuelve contra la dirección donde esté servida la web.
// El backend vive en el puerto 3100 y Vite reenvía las peticiones (ver el
// "proxy" configurado en vite.config.js).
const API = '/api'

// Cuántos Pokémon pedimos por página en la vista principal
const PAGE_SIZE = 20

// El ID viene dentro de la URL que devuelve el listado:
//   ".../pokemon/25/"  ->  25
// Partimos por "/", quitamos los trozos vacíos y nos quedamos con el último.
function extractIdFromUrl(url) {
  return Number(url.split('/').filter(Boolean).pop())
}

function SkeletonGrid() {
  return (
    <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
      {Array.from({ length: 10 }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  )
}

function ErrorState({ message }) {
  return (
    <div className="glass mt-10 flex flex-col items-center justify-center rounded-3xl px-6 py-14 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-neon-magenta/15 text-neon-magenta">
        <TriangleAlert className="h-6 w-6" />
      </span>
      <p className="mt-4 text-base font-semibold text-white/85">{message}</p>
      <p className="mt-1 text-sm text-white/40">Inténtalo con otro nombre, ID o tipo.</p>
    </div>
  )
}

function EmptyFavorites() {
  return (
    <div className="glass mt-10 flex flex-col items-center justify-center rounded-3xl border-dashed px-6 py-14 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-neon-magenta/15 text-neon-magenta">
        <Heart className="h-6 w-6" />
      </span>
      <p className="mt-4 text-base font-semibold text-white/85">Aún no tienes favoritos</p>
      <p className="mt-1 text-sm text-white/40">
        Toca el corazón de un Pokémon para guardarlo aquí.
      </p>
    </div>
  )
}

// Se muestra cuando la combinación de filtros no devuelve ningún Pokémon.
// Pasa de verdad: no hay ningún tipo Hielo en la Generación VII, por ejemplo.
function EmptyFilter({ descripcion, onLimpiar }) {
  return (
    <div className="glass mt-10 flex flex-col items-center justify-center rounded-3xl px-6 py-14 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-neon-violet/15 text-neon-violet">
        <SearchX className="h-6 w-6" />
      </span>
      <p className="mt-4 text-base font-semibold text-white/85">
        No hay Pokémon {descripcion}
      </p>
      <p className="mt-1 text-sm text-white/40">
        Prueba con otro tipo o con otra generación.
      </p>
      <button
        type="button"
        onClick={onLimpiar}
        className="glow-cyan mt-5 rounded-full border border-white/12 bg-white/5 px-5 py-2 text-sm font-semibold text-white/70 transition hover:text-neon-cyan"
      >
        Quitar filtros
      </button>
    </div>
  )
}

function ResultCount({ children }) {
  return (
    <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-white/40">
      {children}
    </p>
  )
}

function Pagination({ offset, count, onPrev, onNext }) {
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE))
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1
  const navButton =
    'glow-cyan flex items-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white/70 transition hover:text-neon-cyan disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:text-white/70 disabled:hover:shadow-none'

  return (
    <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center sm:gap-5">
      <button type="button" onClick={onPrev} disabled={offset <= 0} className={navButton}>
        <ChevronLeft className="h-4 w-4" />
        Anterior
      </button>
      <span className="glass rounded-full px-5 py-2 font-mono text-xs tracking-wider text-white/50">
        PÁG <span className="font-bold text-neon-cyan">{currentPage}</span> / {totalPages}
      </span>
      <button
        type="button"
        onClick={onNext}
        disabled={offset + PAGE_SIZE >= count}
        className={navButton}
      >
        Siguiente
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  )
}

function App() {
  // ==========================================================================
  //  SESIÓN: quién ha iniciado sesión
  // ==========================================================================
  // Pasamos la FUNCIÓN cargarSesion a useState (sin paréntesis), no su
  // resultado. Así React la ejecuta una sola vez, en el primer renderizado,
  // en vez de leer el localStorage en cada repintado de la pantalla.
  const [sesion, setSesion] = useState(cargarSesion)

  const [searchInput, setSearchInput] = useState('')
  const searchTerm = searchInput.trim().toLowerCase()
  const [selectedType, setSelectedType] = useState('')
  const [selectedGeneration, setSelectedGeneration] = useState(null)
  const [offset, setOffset] = useState(0)
  const [favorites, setFavorites] = useState(loadFavorites)
  const [showFavorites, setShowFavorites] = useState(false)
  const [compare, setCompare] = useState([])
  const [compareOpen, setCompareOpen] = useState(false)
  // Guardamos el OBJETO COMPLETO del Pokémon pulsado (no solo su nombre).
  // Las tarjetas ya pidieron su detalle a la API, así que reaprovechamos esos
  // datos y el modal se abre al instante, sin esperar una nueva petición.
  const [detallePokemon, setDetallePokemon] = useState(null)

  // ==========================================================================
  //  AQUÍ SUCEDE LA MAGIA (1/2): LAS URLs CONDICIONALES
  // ==========================================================================
  // Construimos 4 URLs distintas, una por cada modo de la app. La clave es que
  // SOLO UNA vale un string en cada momento; las otras 3 valen `null`.
  //
  // ¿Por qué así y no con un if? Porque las Reglas de los Hooks de React
  // prohíben llamar a un hook dentro de un if: hay que llamarlos SIEMPRE, en
  // el mismo orden y la misma cantidad. Como no podemos escribir
  //     if (buscando) useFetch(...)      // ❌ ilegal en React
  // hacemos lo contrario: llamamos a los 4 siempre, y le pasamos `null` a los
  // que no toca. useFetch, al recibir null, no lanza ninguna petición.
  //
  // Resultado: cambiar un estado (escribir, elegir tipo, cambiar de página)
  // reescribe estas URLs, y useFetch dispara la petición correcta él solo.

  // Fíjate en que todas empiezan por `sesion &&`: mientras nadie haya iniciado
  // sesión, las 3 valen null y la app no pide nada al servidor.

  // Modo BÚSQUEDA. Antes el navegador se descargaba los más de 1300 Pokémon
  // en cada búsqueda para filtrarlos él mismo. Ahora esa lista vive en la
  // caché del backend y solo nos llegan los resultados que coinciden.
  const searchUrl = sesion && searchTerm ? `${API}/buscar?q=${encodeURIComponent(searchTerm)}` : null

  // Modo FILTRO. Una sola dirección sirve para tipo, generación o los dos a
  // la vez: el backend se encarga de cruzarlos. Antes esto eran DOS peticiones
  // y una intersección hecha aquí en el navegador.
  const filterUrl =
    sesion && (selectedType || selectedGeneration)
      ? `${API}/filtrar?${new URLSearchParams({
          ...(selectedType && { tipo: selectedType }),
          ...(selectedGeneration && { generacion: selectedGeneration }),
        })}`
      : null

  // Modo LISTA (el de por defecto): solo se activa si NO hay ningún filtro.
  // `offset` es el desplazamiento que hace la paginación: 0, 20, 40, 60...
  const listUrl =
    sesion && !searchTerm && !selectedType && !selectedGeneration
      ? `${API}/pokemon?limite=${PAGE_SIZE}&desde=${offset}`
      : null

  // Los 3 hooks se llaman siempre, pero 2 reciben null y no hacen nada.
  // Renombramos las variables con `:` porque las 3 devuelven data/loading/error.
  const { data: searchData, loading: searchLoading, error: searchError } = useFetch(searchUrl)
  const { data: filterData, loading: filterLoading, error: filterError } = useFetch(filterUrl)
  const { data: listData, loading: listLoading, error: listError } = useFetch(listUrl)

  // ==========================================================================
  //  AQUÍ SUCEDE LA MAGIA (2/2): LEER LA RESPUESTA DEL BACKEND
  // ==========================================================================
  // Esta parte es ahora MUCHO más corta que antes, y ese es justo el punto:
  // el trabajo no ha desaparecido, se ha mudado al servidor.
  //
  // Antes había aquí cuatro bloques distintos para adaptar cada endpoint de
  // la PokéAPI, porque cada uno devolvía el JSON con una forma diferente
  // (unos envolvían los Pokémon, otros daban especies en vez de Pokémon...).
  // Ahora el backend nos lo entrega todo con la MISMA forma: una lista de
  // { name, url }. Solo hay que leerla.

  // El `?? []` evita que la app reviente mientras la respuesta va llegando:
  // hasta entonces `searchData` vale null.
  const searchResults = searchData?.resultados ?? []
  const exactMatch = searchData?.exacto ?? null
  const filteredPokemon = filterData?.resultados ?? []

  // FAVORITOS: en localStorage solo guardamos { id, name } para ahorrar
  // espacio. Aquí reconstruimos la URL a partir del ID y las tarjetas se
  // encargan de volver a pedir el detalle a la API.
  const favoritePokemon = useMemo(
    () => favorites.map((f) => ({ name: f.name, url: `${API}/pokemon/${f.id}` })),
    [favorites],
  )

  // ==========================================================================
  //  PUERTA DE ENTRADA: si no hay sesión, mostramos el login y nada más
  // ==========================================================================
  // MUY IMPORTANTE: este `return` va DESPUÉS de todos los hooks (useState,
  // useFetch, useMemo). Las Reglas de los Hooks exigen que se llamen siempre
  // los mismos, en el mismo orden. Si pusiéramos este return al principio de
  // la función, en unos renderizados se ejecutarían los hooks y en otros no,
  // y React lanzaría un error.
  if (!sesion) {
    return <Login onEntrar={(usuario) => setSesion({ usuario })} />
  }

  function handleCerrarSesion() {
    borrarSesion()
    setSesion(null)
    // Devolvemos la app a su estado inicial para que el siguiente usuario no
    // se encuentre los filtros ni las vistas del anterior
    setShowFavorites(false)
    setCompareOpen(false)
    setDetallePokemon(null)
  }

  function handleToggleFavorite(pokemon) {
    setFavorites((prev) => toggleFavorite(prev, pokemon))
  }

  function handleCompare(pokemon) {
    setCompare((prev) => {
      const exists = prev.some((p) => p.id === pokemon.id)
      if (exists) return prev.filter((p) => p.id !== pokemon.id)
      if (prev.length >= 2) return prev
      return [...prev, { id: pokemon.id, name: pokemon.name, url: `${API}/pokemon/${pokemon.id}` }]
    })
  }

  function handleRemoveCompare(id) {
    setCompare((prev) => prev.filter((p) => p.id !== id))
  }

  function handleAddCompare(pokemon) {
    setCompare((prev) => {
      if (prev.some((p) => p.id === pokemon.id) || prev.length >= 2) return prev
      return [...prev, pokemon]
    })
  }

  // Se dispara al pulsar cualquier tarjeta. `pokemon` es el objeto completo
  // que la tarjeta ya tenía cargado, con stats, sprites, tipos y demás.
  function handleOpenDetail(pokemon) {
    setDetallePokemon(pokemon || null)
  }

  // Tipo y generación se COMBINAN entre sí: puedes tener "Fuego" y "Gen V"
  // activos a la vez. Por eso ninguno borra al otro; solo limpian la búsqueda,
  // que sí es excluyente (si buscas por nombre, los filtros no pintan nada).
  function handleTypeChange(type) {
    setSelectedType(type)
    setSearchInput('')
    setOffset(0)
  }

  function handleGenerationChange(gen) {
    setSelectedGeneration(gen)
    setSearchInput('')
    setOffset(0)
  }

  function handleLimpiarFiltros() {
    setSelectedType('')
    setSelectedGeneration(null)
    setSearchInput('')
    setOffset(0)
  }

  function handleSearchChange(value) {
    setSearchInput(value)
    if (value) {
      setSelectedType('')
      setSelectedGeneration(null)
    }
  }

  function handlePrevPage() {
    setOffset((o) => Math.max(0, o - PAGE_SIZE))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleNextPage() {
    setOffset((o) => o + PAGE_SIZE)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  let content = null

  if (showFavorites) {
    content =
      favorites.length === 0 ? (
        <EmptyFavorites />
      ) : (
        <PokemonGrid
          pokemon={favoritePokemon}
          favorites={favorites}
          compare={compare}
          onToggleFavorite={handleToggleFavorite}
          onCompare={handleCompare}
          onCardClick={handleOpenDetail}
        />
      )
  } else if (searchTerm) {
    if (searchLoading) {
      content = <SkeletonGrid />
    } else if (searchError) {
      content = <ErrorState message="No se pudo realizar la búsqueda." />
    } else if (searchResults.length === 0) {
      content = (
        <ErrorState
          message={`No se encontraron Pokémon que empiecen con “${searchInput.trim()}”.`}
        />
      )
    } else {
      // El backend ya limita los resultados a 20, así que aquí solo pintamos
      const exactId = exactMatch ? extractIdFromUrl(exactMatch.url) : null
      content = (
        <div className="mt-6 space-y-8">
          {exactMatch && (
            <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr]">
              <PokemonCard
                pokemon={exactMatch}
                isFavorite={favorites.some((f) => f.id === exactId || f.name === exactMatch.name)}
                isSelectedForCompare={compare.some(
                  (c) => c.id === exactId || c.name === exactMatch.name,
                )}
                onToggleFavorite={handleToggleFavorite}
                onCompare={handleCompare}
                onCardClick={handleOpenDetail}
              />
              <EvolutionChain pokemonName={exactMatch.name} />
            </div>
          )}
          <div>
            <ResultCount>
              {searchResults.length} resultado{searchResults.length !== 1 ? 's' : ''} · “
              {searchInput.trim()}”
            </ResultCount>
            <PokemonGrid
              pokemon={searchResults}
              favorites={favorites}
              compare={compare}
              onToggleFavorite={handleToggleFavorite}
              onCardClick={handleOpenDetail}
              onCompare={handleCompare}
            />
          </div>
        </div>
      )
    }
  } else if (selectedType || selectedGeneration) {
    // Una sola rama cubre los tres casos: solo tipo, solo generación, o ambos.
    // Esperamos a que terminen TODAS las peticiones activas antes de pintar:
    // si mostráramos la intersección con una lista a medio cargar, saldrían
    // resultados incompletos que luego cambiarían solos.
    // Ahora es UNA sola petición al backend, así que basta con un loading
    const cargando = filterLoading
    const fallo = filterError

    // Texto que describe el filtro activo, para que quede claro qué se ve
    const descripcion = [
      selectedType && `de tipo ${translateType(selectedType)}`,
      selectedGeneration && `en la Generación ${selectedGeneration}`,
    ]
      .filter(Boolean)
      .join(' ')

    if (cargando) {
      content = <SkeletonGrid />
    } else if (fallo) {
      content = <ErrorState message="No se pudieron cargar los filtros seleccionados." />
    } else if (filteredPokemon.length === 0) {
      // Caso real: no existe ningún Pokémon de tipo Hielo en la Generación VII
      content = <EmptyFilter descripcion={descripcion} onLimpiar={handleLimpiarFiltros} />
    } else {
      content = (
        <div className="mt-6">
          <ResultCount>
            {filteredPokemon.length} Pokémon {descripcion}
          </ResultCount>
          <PokemonGrid
            pokemon={filteredPokemon}
            favorites={favorites}
            compare={compare}
            onToggleFavorite={handleToggleFavorite}
            onCardClick={handleOpenDetail}
            onCompare={handleCompare}
          />
        </div>
      )
    }
  } else if (listLoading) {
    content = <SkeletonGrid />
  } else if (listError) {
    content = <ErrorState message="No se pudo cargar la lista de Pokémon." />
  } else {
    content = (
      <>
        <PokemonGrid
          pokemon={listData?.resultados ?? []}
          favorites={favorites}
          compare={compare}
          onCardClick={handleOpenDetail}
          onToggleFavorite={handleToggleFavorite}
          onCompare={handleCompare}
        />
        {listData && (
          <Pagination
            offset={offset}
            count={listData.total}
            onPrev={handlePrevPage}
            onNext={handleNextPage}
          />
        )}
      </>
    )
  }

  return (
    <div className="aurora relative min-h-screen">
      <div className="relative z-10">
        <Navbar
          showFavorites={showFavorites}
          favoritesCount={favorites.length}
          compareCount={compare.length}
          usuario={sesion.usuario}
          onToggleFavorites={() => setShowFavorites((v) => !v)}
          onOpenCompare={() => setCompareOpen(true)}
          onCerrarSesion={handleCerrarSesion}
        />
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {showFavorites ? (
            <div className="mb-2">
              <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                Tus <span className="text-neon-magenta">favoritos</span>
              </h1>
              <p className="mt-1 text-sm text-white/45">
                {favorites.length} Pokémon guardados en este navegador.
              </p>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  Explora la{' '}
                  <span className="bg-gradient-to-r from-neon-cyan to-neon-magenta bg-clip-text text-transparent">
                    Pokédex
                  </span>
                </h1>
                <p className="mt-1 text-sm text-white/45">
                  Busca, filtra por tipo o generación, compara estadísticas y guarda favoritos.
                </p>
              </div>
              <SearchAndFilter
                search={searchInput}
                onSearchChange={handleSearchChange}
                selectedType={selectedType}
                onTypeChange={handleTypeChange}
                selectedGeneration={selectedGeneration}
                onGenerationChange={handleGenerationChange}
                onLimpiarFiltros={handleLimpiarFiltros}
              />
            </>
          )}
          {content}
        </main>
        <footer className="border-t border-white/8 py-8 text-center font-mono text-[10px] uppercase tracking-[0.3em] text-white/25">
          Datos de PokéAPI · Neo Arcade UI
        </footer>
      </div>
      {compareOpen && (
        <CompareView
          compare={compare}
          onClose={() => setCompareOpen(false)}
          onAdd={handleAddCompare}
          onRemove={handleRemoveCompare}
          onClear={() => setCompare([])}
        />
      )}
      {detallePokemon && (
        <PokemonDetailModal
          pokemon={detallePokemon}
          onClose={() => setDetallePokemon(null)}
        />
      )}
    </div>
  )
}

export default App
