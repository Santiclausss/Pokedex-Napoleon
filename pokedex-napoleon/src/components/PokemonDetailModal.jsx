import { useEffect } from 'react'
import { Heart, Loader2, Ruler, Scale, Sparkles, Swords, Weight, X, Zap } from 'lucide-react'
import useFetch from '../hooks/useFetch'
import EvolutionChain from './EvolutionChain'
import { TypeBadge } from './PokemonCard'
import { TYPE_COLORS, translateType } from '../constants/types'

// Nombres en español de las 6 estadísticas. Las claves son las que usa la API.
const STATS_ES = [
  { key: 'hp', label: 'PS' },
  { key: 'attack', label: 'Ataque' },
  { key: 'defense', label: 'Defensa' },
  { key: 'special-attack', label: 'At. Especial' },
  { key: 'special-defense', label: 'Def. Especial' },
  { key: 'speed', label: 'Velocidad' },
]

// El hábitat llega en inglés desde la PokéAPI, así que lo traducimos.
const HABITATS_ES = {
  cave: 'Cueva',
  forest: 'Bosque',
  grassland: 'Pradera',
  mountain: 'Montaña',
  rare: 'Raro',
  'rough-terrain': 'Terreno escarpado',
  sea: 'Mar',
  urban: 'Urbano',
  'waters-edge': 'Orilla del agua',
}

function getStat(stats, name) {
  return stats?.find((s) => s.clave === name)?.valor ?? 0
}

// Los nombres compuestos vienen con guiones ("lightning-rod"), los dejamos
// legibles ("Lightning rod"). Las habilidades no tienen traducción oficial
// en este endpoint, por eso se quedan en inglés.
function prettify(text = '') {
  const clean = text.replace(/-/g, ' ')
  return clean.charAt(0).toUpperCase() + clean.slice(1)
}

// Convierte 0.25 en "¼" para que se lea mejor que "0.25x"
function formatearMultiplicador(valor) {
  if (valor === 0.25) return '¼'
  if (valor === 0.5) return '½'
  return valor
}

function ChipTipo({ tipo, multiplicador }) {
  const color = TYPE_COLORS[tipo]
  return (
    <span
      className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold"
      style={{ color, borderColor: `${color}55`, backgroundColor: `${color}1a` }}
    >
      {translateType(tipo)}
      <span className="font-mono opacity-70">×{formatearMultiplicador(multiplicador)}</span>
    </span>
  )
}

function Dato({ icono: Icono, etiqueta, valor }) {
  return (
    <div className="rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2.5">
      <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-white/35">
        {Icono && <Icono className="h-3 w-3" />}
        {etiqueta}
      </p>
      <p className="mt-1 text-sm font-bold text-white">{valor}</p>
    </div>
  )
}

function Seccion({ titulo, children }) {
  return (
    <section className="mt-5">
      <h3 className="mb-2.5 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-white/40">
        <span className="h-px w-4 bg-gradient-to-r from-neon-cyan to-transparent" />
        {titulo}
      </h3>
      {children}
    </section>
  )
}

export default function PokemonDetailModal({ pokemon, onClose }) {
  // ==========================================================================
  //  AQUÍ SUCEDE LA MAGIA: UNA PETICIÓN EN LUGAR DE CUATRO
  // ==========================================================================
  // Esta ficha necesita datos de cuatro sitios distintos de la PokéAPI:
  //
  //   /pokemon/{id}          datos, estadísticas, imágenes
  //   /pokemon-species/{id}  descripción en español, categoría, hábitat
  //   /type/{tipo1}          relaciones de daño
  //   /type/{tipo2}          ídem, si tiene segundo tipo
  //
  // ANTES el navegador hacía esas cuatro peticiones y calculaba aquí mismo
  // las debilidades multiplicando tipos (unas 40 líneas de código).
  //
  // AHORA pide una sola dirección: /api/pokemon/{id}/ficha. El servidor junta
  // las cuatro respuestas, hace el cálculo y devuelve el resultado montado.
  // Además, como el servidor guarda todo en caché, la segunda vez que abras
  // la ficha de un Pokémon la respuesta es prácticamente instantánea.
  const { data: ficha, loading, error } = useFetch(
    pokemon?.id ? `/api/pokemon/${pokemon.id}/ficha` : null,
  )

  // Dos detalles de usabilidad mientras el modal está abierto:
  //   1. Se cierra con la tecla Escape
  //   2. Se bloquea el scroll de la página de fondo, para que la rueda del
  //      ratón mueva la ficha y no el listado que hay detrás
  // El `return` es la función de limpieza: React la ejecuta al cerrar el modal
  // y deshace ambas cosas. Sin ella, la página quedaría bloqueada para siempre.
  useEffect(() => {
    function alPulsarTecla(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', alPulsarTecla)
    document.body.style.overflow = 'hidden'

    return () => {
      window.removeEventListener('keydown', alPulsarTecla)
      document.body.style.overflow = ''
    }
  }, [onClose])

  if (!pokemon) return null

  // Mientras llega la ficha usamos los datos que ya traía la tarjeta, así el
  // modal aparece al instante con el nombre y la imagen en vez de en blanco.
  const tipos = ficha?.tipos || pokemon.tipos || []
  const acento = TYPE_COLORS[tipos[0]] || '#22d3ee'
  const artwork = ficha?.imagenes?.artwork || pokemon.imagen

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-void-950/85 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="glass-strong rise-in my-4 w-full max-w-3xl overflow-hidden rounded-3xl"
        style={{ boxShadow: `0 40px 100px -30px ${acento}` }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ---------------------------- CABECERA ---------------------------- */}
        <div
          className="relative flex flex-col items-center gap-4 border-b border-white/10 px-6 py-6 sm:flex-row sm:items-end"
          style={{ background: `linear-gradient(160deg, ${acento}26, transparent 70%)` }}
        >
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 rounded-xl border border-white/10 bg-white/5 p-2 text-white/50 transition hover:border-neon-magenta/50 hover:text-neon-magenta"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="relative flex h-52 w-52 shrink-0 items-center justify-center">
            <span
              className="absolute inset-6 rounded-full opacity-45 blur-3xl"
              style={{ backgroundColor: acento }}
            />
            {artwork && (
              <img
                src={artwork}
                alt={pokemon.nombre}
                className="relative h-52 w-52 object-contain drop-shadow-[0_14px_30px_rgba(0,0,0,0.7)]"
              />
            )}
          </div>

          <div className="min-w-0 flex-1 text-center sm:text-left">
            <span className="font-mono text-sm font-bold tracking-wider text-white/40">
              #{String(pokemon.id).padStart(3, '0')}
            </span>
            <h2 className="text-3xl font-extrabold capitalize leading-tight text-white">
              {pokemon.nombre}
            </h2>
            {ficha?.categoria && <p className="text-sm text-white/50">{ficha.categoria}</p>}
            <div className="mt-2 flex flex-wrap justify-center gap-1.5 sm:justify-start">
              {tipos.map((t) => (
                <TypeBadge key={t} type={t} />
              ))}
              {ficha?.esLegendario && (
                <span className="rounded-full border border-neon-amber/50 bg-neon-amber/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-neon-amber">
                  Legendario
                </span>
              )}
              {ficha?.esSingular && (
                <span className="rounded-full border border-neon-violet/50 bg-neon-violet/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-neon-violet">
                  Singular
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="px-6 pb-6">
          {loading && (
            <div className="flex items-center gap-2 py-8 text-sm text-white/50">
              <Loader2 className="h-4 w-4 animate-spin text-neon-cyan" />
              Cargando ficha…
            </div>
          )}

          {error && (
            <p className="py-8 text-center text-sm text-neon-magenta">
              No se pudo cargar la ficha de este Pokémon.
            </p>
          )}

          {ficha && (
            <>
              {/* ---------------- DESCRIPCIÓN DE LA POKÉDEX ---------------- */}
              {ficha.descripcion && (
                <p
                  className="mt-5 rounded-2xl border-l-2 bg-white/[0.03] px-4 py-3 text-sm italic leading-relaxed text-white/70"
                  style={{ borderLeftColor: acento }}
                >
                  “{ficha.descripcion}”
                </p>
              )}

              {/* ------------------------ DATOS BÁSICOS ------------------------ */}
              <Seccion titulo="Datos">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {/* El servidor ya convirtió decímetros a metros y
                      hectogramos a kilos: aquí solo se pinta. */}
                  <Dato icono={Ruler} etiqueta="Altura" valor={`${ficha.alturaM.toFixed(1)} m`} />
                  <Dato icono={Weight} etiqueta="Peso" valor={`${ficha.pesoKg.toFixed(1)} kg`} />
                  <Dato icono={Zap} etiqueta="Exp. base" valor={ficha.experienciaBase ?? '—'} />
                  <Dato icono={Swords} etiqueta="Movimientos" valor={ficha.numeroDeMovimientos} />
                  <Dato
                    etiqueta="Hábitat"
                    valor={
                      ficha.habitat ? HABITATS_ES[ficha.habitat] || ficha.habitat : 'Desconocido'
                    }
                  />
                  <Dato etiqueta="Captura" valor={`${ficha.ratioCaptura ?? '—'}/255`} />
                  <Dato icono={Heart} etiqueta="Felicidad" valor={ficha.felicidadBase ?? '—'} />
                  <Dato icono={Scale} etiqueta="Total stats" valor={ficha.totalEstadisticas} />
                </div>
              </Seccion>

              {/* --------------------------- HABILIDADES --------------------------- */}
              <Seccion titulo="Habilidades">
                <div className="flex flex-wrap gap-2">
                  {ficha.habilidades.map((a) => (
                    <span
                      key={a.nombre}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/75"
                    >
                      {prettify(a.nombre)}
                      {/* Las habilidades ocultas son especiales */}
                      {a.oculta && (
                        <span className="flex items-center gap-0.5 font-mono text-[9px] uppercase text-neon-amber">
                          <Sparkles className="h-2.5 w-2.5" />
                          Oculta
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              </Seccion>

              {/* ------------------------- ESTADÍSTICAS ------------------------- */}
              <Seccion titulo="Estadísticas base">
                <div className="space-y-2">
                  {STATS_ES.map(({ key, label }) => {
                    const valor = getStat(ficha.estadisticas, key)
                    // 255 es el máximo teórico de una estadística base
                    const pct = Math.min(100, Math.round((valor / 255) * 100))
                    return (
                      <div key={key} className="flex items-center gap-3">
                        <span className="w-24 shrink-0 text-[11px] font-medium text-white/50">
                          {label}
                        </span>
                        <span className="w-8 shrink-0 text-right font-mono text-xs font-bold text-white">
                          {valor}
                        </span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/8">
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{
                              width: `${pct}%`,
                              background: `linear-gradient(90deg, ${acento}88, ${acento})`,
                              boxShadow: `0 0 12px ${acento}aa`,
                            }}
                          />
                        </div>
                      </div>
                    )
                  })}
                  <div className="flex items-center gap-3 border-t border-white/8 pt-2">
                    <span className="w-24 shrink-0 font-mono text-[11px] font-bold uppercase text-white/60">
                      Total
                    </span>
                    <span className="w-8 shrink-0 text-right font-mono text-sm font-bold text-neon-cyan">
                      {ficha.totalEstadisticas}
                    </span>
                    <div className="flex-1" />
                  </div>
                </div>
              </Seccion>

              {/* ------------------ DEBILIDADES Y RESISTENCIAS ------------------ */}
              {/* El servidor ya hizo el cálculo multiplicando los tipos: aquí
                  solo recorremos tres listas ya ordenadas. */}
              <Seccion titulo="Efectividad de tipos">
                <div className="space-y-3">
                  {ficha.efectividad.debilidades.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold text-neon-magenta">
                        Recibe más daño de
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {ficha.efectividad.debilidades.map(([t, v]) => (
                          <ChipTipo key={t} tipo={t} multiplicador={v} />
                        ))}
                      </div>
                    </div>
                  )}
                  {ficha.efectividad.resistencias.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold text-neon-lime">Resiste</p>
                      <div className="flex flex-wrap gap-1.5">
                        {ficha.efectividad.resistencias.map(([t, v]) => (
                          <ChipTipo key={t} tipo={t} multiplicador={v} />
                        ))}
                      </div>
                    </div>
                  )}
                  {ficha.efectividad.inmunidades.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold text-white/50">Inmune a</p>
                      <div className="flex flex-wrap gap-1.5">
                        {ficha.efectividad.inmunidades.map(([t, v]) => (
                          <ChipTipo key={t} tipo={t} multiplicador={v} />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </Seccion>

              {/* ------------------------- IMÁGENES ------------------------- */}
              <Seccion titulo="Sprites">
                <div className="flex flex-wrap gap-3">
                  {[
                    { src: ficha.imagenes.normal, label: 'Normal' },
                    { src: ficha.imagenes.shiny, label: 'Shiny' },
                    { src: ficha.imagenes.espalda, label: 'Espalda' },
                    { src: ficha.imagenes.espaldaShiny, label: 'Espalda shiny' },
                  ]
                    // Muchos Pokémon no tienen todas las variantes: filtramos
                    // las que vienen a null para no mostrar imágenes rotas.
                    .filter((s) => s.src)
                    .map((s) => (
                      <div key={s.label} className="flex flex-col items-center">
                        <div className="flex h-28 w-28 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
                          <img src={s.src} alt={s.label} className="h-24 w-24 object-contain" />
                        </div>
                        <span className="mt-1 font-mono text-[9px] uppercase tracking-wider text-white/35">
                          {s.label}
                        </span>
                      </div>
                    ))}
                </div>
              </Seccion>
            </>
          )}

          {/* --------------------- CADENA DE EVOLUCIÓN --------------------- */}
          <Seccion titulo="Evoluciones">
            <EvolutionChain pokemonName={pokemon.nombre} />
          </Seccion>
        </div>
      </div>
    </div>
  )
}
