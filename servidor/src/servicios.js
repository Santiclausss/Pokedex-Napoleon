/**
 * ============================================================================
 *  SERVICIOS: EL TRABAJO PESADO QUE ANTES HACÍA EL NAVEGADOR
 * ============================================================================
 *
 * Aquí está la parte interesante de tener un backend. Estas funciones
 * combinan VARIAS peticiones a la PokéAPI y hacen cálculos, para que el
 * navegador reciba el resultado ya terminado en UNA sola respuesta.
 *
 * Ejemplo: la ficha de un Pokémon necesitaba 4 peticiones desde el navegador.
 * Ahora el navegador hace 1 sola y el servidor se encarga del resto.
 */

import {
  cadenaEvolutiva,
  detalle,
  especie,
  idDesdeUrl,
  listaCompleta,
  porGeneracion,
  porTipo,
} from './pokeapi.js'

// Los 18 tipos, para calcular las relaciones de daño
const TIPOS = [
  'normal', 'fire', 'water', 'grass', 'electric', 'ice',
  'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug',
  'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy',
]

/**
 * Reescribe las URLs que devuelve la PokéAPI para que apunten a NOSOTROS.
 *
 *   antes:  https://pokeapi.co/api/v2/pokemon/25/
 *   ahora:  /api/pokemon/25
 *
 * Es un detalle pequeño pero importante: si dejáramos las URLs originales,
 * el navegador seguiría llamando a la PokéAPI por su cuenta al cargar cada
 * tarjeta, y no habríamos conseguido nada. Así TODO pasa por el backend.
 */
export function aUrlPropia(elemento) {
  return { name: elemento.name, url: `/api/pokemon/${idDesdeUrl(elemento.url)}` }
}

/**
 * Lo mismo, pero para las IMÁGENES.
 *
 * Los sprites no están en pokeapi.co: la API solo nos da un enlace que apunta
 * a los servidores de GitHub. Si dejáramos ese enlace tal cual, el navegador
 * seguiría descargando las imágenes por su cuenta desde fuera, y no todo
 * pasaría por nuestro backend.
 *
 *   antes:  https://raw.githubusercontent.com/PokeAPI/sprites/.../25.png
 *   ahora:  /api/imagen?u=https%3A%2F%2Fraw.githubusercontent.com%2F...
 *
 * encodeURIComponent convierte los caracteres especiales (":", "/", "?") en
 * códigos seguros, para que la dirección completa quepa dentro de otra
 * dirección sin romperla.
 */
export function aImagenPropia(url) {
  if (!url) return null
  return `/api/imagen?u=${encodeURIComponent(url)}`
}

/**
 * --------------------------------------------------------------------------
 *  FILTRO COMBINADO: tipo + generación
 * --------------------------------------------------------------------------
 * La PokéAPI no tiene un endpoint que acepte los dos filtros a la vez, así
 * que hacemos la INTERSECCIÓN aquí, en el servidor.
 *
 * Antes esto lo calculaba el navegador y le obligaba a descargarse las dos
 * listas enteras (más de 250 elementos para quedarse con 15). Ahora se baja
 * solo el resultado final.
 */
export async function filtrar({ tipo, generacion }) {
  // Promise.all lanza las dos peticiones A LA VEZ, no una detrás de otra.
  // Si cada una tarda 200 ms, en total tardamos 200 y no 400.
  const [datosTipo, datosGeneracion] = await Promise.all([
    tipo ? porTipo(tipo) : null,
    generacion ? porGeneracion(generacion) : null,
  ])

  // La respuesta de /type envuelve cada Pokémon: { slot, pokemon: {name, url} }
  const listaTipo = datosTipo
    ? datosTipo.pokemon.map((e) => ({ name: e.pokemon.name, url: e.pokemon.url }))
    : null

  // La de /generation devuelve ESPECIES, que no traen sprites ni stats.
  // Como especie y Pokémon comparten ID, reescribimos la URL.
  const listaGeneracion = datosGeneracion
    ? datosGeneracion.pokemon_species.map((s) => ({
        name: s.name,
        url: s.url.replace('/pokemon-species/', '/pokemon/'),
      }))
    : null

  // Con los dos filtros: nos quedamos con los que están en AMBAS listas.
  // Usamos un Set porque buscar en él es inmediato, mientras que recorrer un
  // array entero por cada elemento sería mucho más lento.
  if (listaTipo && listaGeneracion) {
    const idsGeneracion = new Set(listaGeneracion.map((p) => idDesdeUrl(p.url)))
    const resultado = listaTipo.filter((p) => idsGeneracion.has(idDesdeUrl(p.url)))
    // Los ordenamos por número de Pokédex para que salgan en orden
    return resultado
      .sort((a, b) => idDesdeUrl(a.url) - idDesdeUrl(b.url))
      .map(aUrlPropia)
  }

  // Con un solo filtro, devolvemos esa lista tal cual
  return (listaTipo || listaGeneracion || []).map(aUrlPropia)
}

/**
 * --------------------------------------------------------------------------
 *  BÚSQUEDA POR NOMBRE O NÚMERO
 * --------------------------------------------------------------------------
 * Antes el navegador se descargaba la lista COMPLETA (más de 1300 Pokémon)
 * en cada búsqueda para filtrarla él mismo. Ahora esa lista vive en la caché
 * del servidor y el navegador solo recibe los resultados que coinciden.
 */
export async function buscar(termino) {
  const texto = termino.trim().toLowerCase()
  if (!texto) return { resultados: [], exacto: null }

  const { results } = await listaCompleta()
  const esNumero = /^\d+$/.test(texto)

  const coincidencias = esNumero
    ? results.filter((p) => String(idDesdeUrl(p.url)).startsWith(texto))
    : results.filter((p) => p.name.startsWith(texto))

  // La coincidencia exacta se destaca arriba, en grande
  const exacto = esNumero
    ? results.find((p) => idDesdeUrl(p.url) === Number(texto))
    : results.find((p) => p.name === texto)

  return {
    // Limitamos a 20: no tiene sentido mandar cientos de resultados
    resultados: coincidencias.slice(0, 20).map(aUrlPropia),
    exacto: exacto ? aUrlPropia(exacto) : null,
    total: coincidencias.length,
  }
}

/**
 * --------------------------------------------------------------------------
 *  CADENA DE EVOLUCIÓN
 * --------------------------------------------------------------------------
 * Antes el navegador encadenaba 3 peticiones y luego una más por cada
 * evolución. Ahora todo eso pasa aquí y devolvemos la lista ya montada.
 */

// El árbol de evoluciones viene anidado; esta función recursiva lo aplana.
// Recorremos TODAS las ramas (no solo la primera), así que Eevee sale entero.
function aplanar(nodo, salida = []) {
  if (!nodo) return salida
  salida.push(nodo.species.name)
  for (const siguiente of nodo.evolves_to || []) {
    aplanar(siguiente, salida)
  }
  return salida
}

export async function evoluciones(nombre) {
  const datosEspecie = await especie(nombre)
  if (!datosEspecie.evolution_chain?.url) return []

  const cadena = await cadenaEvolutiva(datosEspecie.evolution_chain.url)
  const nombres = aplanar(cadena.chain)

  // Pedimos el detalle de cada eslabón a la vez con Promise.all
  const detalles = await Promise.all(
    nombres.map((n) => detalle(n).catch(() => null)),
  )

  // Devolvemos SOLO lo que el frontend necesita pintar, no el objeto entero.
  // Así la respuesta pesa unos pocos KB en vez de cientos.
  return detalles.filter(Boolean).map((p) => ({
    id: p.id,
    nombre: p.name,
    imagen: aImagenPropia(
      p.sprites?.other?.['official-artwork']?.front_default || p.sprites?.front_default,
    ),
    tipos: p.types.map((t) => t.type.name),
  }))
}

/**
 * --------------------------------------------------------------------------
 *  EFECTIVIDAD DE TIPOS (debilidades y resistencias)
 * --------------------------------------------------------------------------
 * La PokéAPI no dice "Charizard es débil a Roca". Solo dice, por cada tipo,
 * qué le hace más o menos daño. Hay que calcularlo multiplicando.
 */
async function calcularEfectividad(nombresDeTipos) {
  const datos = await Promise.all(nombresDeTipos.map((t) => porTipo(t)))

  // Empezamos suponiendo que todos los tipos hacen daño normal (x1)
  const multiplicadores = {}
  TIPOS.forEach((t) => {
    multiplicadores[t] = 1
  })

  // Y aplicamos las relaciones de cada tipo del Pokémon.
  // Si tiene dos tipos, los multiplicadores SE MULTIPLICAN entre sí: por eso
  // Roca le hace x4 a Charizard (x2 por Fuego y x2 por Volador).
  for (const tipo of datos) {
    tipo.damage_relations.double_damage_from.forEach((t) => {
      multiplicadores[t.name] *= 2
    })
    tipo.damage_relations.half_damage_from.forEach((t) => {
      multiplicadores[t.name] *= 0.5
    })
    tipo.damage_relations.no_damage_from.forEach((t) => {
      multiplicadores[t.name] *= 0
    })
  }

  // Lo repartimos en tres grupos ya ordenados, listos para pintar
  const entradas = Object.entries(multiplicadores)
  return {
    debilidades: entradas.filter(([, v]) => v > 1).sort((a, b) => b[1] - a[1]),
    resistencias: entradas.filter(([, v]) => v > 0 && v < 1).sort((a, b) => a[1] - b[1]),
    inmunidades: entradas.filter(([, v]) => v === 0),
  }
}

/**
 * --------------------------------------------------------------------------
 *  FICHA COMPLETA
 * --------------------------------------------------------------------------
 * Junta 4 endpoints distintos en una sola respuesta:
 *   /pokemon/{id}          datos, stats, sprites
 *   /pokemon-species/{id}  descripción en español, categoría, hábitat
 *   /type/{tipo1}          relaciones de daño
 *   /type/{tipo2}          ídem, si tiene segundo tipo
 */
export async function ficha(idOrNombre) {
  const pokemon = await detalle(idOrNombre)
  const tipos = pokemon.types.map((t) => t.type.name)

  // Las dos cosas que faltan se piden a la vez
  const [datosEspecie, efectividad] = await Promise.all([
    especie(pokemon.species.name).catch(() => null),
    calcularEfectividad(tipos),
  ])

  // De todos los idiomas que trae la API nos quedamos con el español
  const descripcion = datosEspecie?.flavor_text_entries
    ?.find((e) => e.language.name === 'es')
    ?.flavor_text.replace(/[\n\f\r]/g, ' ')

  const categoria = datosEspecie?.genera?.find((g) => g.language.name === 'es')?.genus

  return {
    id: pokemon.id,
    nombre: pokemon.name,
    tipos,
    descripcion: descripcion || null,
    categoria: categoria || null,
    // La API da altura en decímetros y peso en hectogramos: lo pasamos a
    // metros y kilos aquí para que el frontend no tenga que saberlo.
    alturaM: pokemon.height / 10,
    pesoKg: pokemon.weight / 10,
    experienciaBase: pokemon.base_experience,
    numeroDeMovimientos: pokemon.moves.length,
    habilidades: pokemon.abilities.map((a) => ({
      nombre: a.ability.name,
      oculta: a.is_hidden,
    })),
    estadisticas: pokemon.stats.map((s) => ({
      clave: s.stat.name,
      valor: s.base_stat,
    })),
    // El total no lo da la API: lo sumamos nosotros
    totalEstadisticas: pokemon.stats.reduce((suma, s) => suma + s.base_stat, 0),
    // Todas las imágenes se sirven a través de nuestro backend
    imagenes: {
      artwork: aImagenPropia(pokemon.sprites?.other?.['official-artwork']?.front_default),
      artworkShiny: aImagenPropia(pokemon.sprites?.other?.['official-artwork']?.front_shiny),
      normal: aImagenPropia(pokemon.sprites?.front_default),
      shiny: aImagenPropia(pokemon.sprites?.front_shiny),
      espalda: aImagenPropia(pokemon.sprites?.back_default),
      espaldaShiny: aImagenPropia(pokemon.sprites?.back_shiny),
    },
    habitat: datosEspecie?.habitat?.name || null,
    ratioCaptura: datosEspecie?.capture_rate ?? null,
    felicidadBase: datosEspecie?.base_happiness ?? null,
    esLegendario: datosEspecie?.is_legendary ?? false,
    esSingular: datosEspecie?.is_mythical ?? false,
    efectividad,
  }
}

/**
 * Versión reducida para las tarjetas de la rejilla. El navegador pide muchas
 * a la vez, así que mandamos solo lo justo para pintar una tarjeta.
 */
export async function tarjeta(idOrNombre) {
  const p = await detalle(idOrNombre)
  return {
    id: p.id,
    nombre: p.name,
    tipos: p.types.map((t) => t.type.name),
    imagen: aImagenPropia(
      p.sprites?.other?.['official-artwork']?.front_default || p.sprites?.front_default,
    ),
    imagenShiny: aImagenPropia(
      p.sprites?.other?.['official-artwork']?.front_shiny || p.sprites?.front_shiny,
    ),
    estadisticas: p.stats.map((s) => ({ clave: s.stat.name, valor: s.base_stat })),
  }
}
