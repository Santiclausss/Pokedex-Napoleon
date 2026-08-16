/**
 * ============================================================================
 *  CLIENTE DE LA POKÉAPI + CACHÉ EN MEMORIA
 * ============================================================================
 *
 * Este archivo es el ÚNICO que habla con la PokéAPI. El navegador ya no la
 * llama nunca: le pide los datos a nuestro servidor, y es el servidor quien
 * sale a internet a buscarlos.
 *
 *   ANTES:  Navegador  ──────────────────────────────►  pokeapi.co
 *   AHORA:  Navegador  ──►  Nuestro servidor  ──────►  pokeapi.co
 *                              (con caché)
 *
 * ¿Qué ganamos con el intermediario?
 *   1. CACHÉ: si 20 alumnos abren la app, la PokéAPI recibe una sola petición
 *      en vez de 20. El resto se sirven desde la memoria del servidor.
 *   2. VELOCIDAD: responder desde memoria tarda microsegundos; salir a
 *      internet tarda cientos de milisegundos.
 *   3. TRABAJO PESADO: el servidor puede combinar varias peticiones y hacer
 *      cálculos, y mandarle al navegador el resultado ya masticado.
 *   4. CONTROL: si mañana cambiamos de proveedor de datos, solo se toca este
 *      archivo. El frontend ni se entera.
 */

const POKEAPI = 'https://pokeapi.co/api/v2'

// --------------------------------------------------------------------------
//  LA CACHÉ
// --------------------------------------------------------------------------
// Un Map es como un objeto pero pensado para usarse como diccionario.
// Guardamos: clave = la URL pedida, valor = { datos, guardadoEn }
const cache = new Map()

// Cuánto tiempo damos por buenos los datos guardados: 1 hora.
// Los datos de Pokémon no cambian casi nunca, así que podemos ser generosos.
const DURACION_CACHE_MS = 60 * 60 * 1000

// Contadores para poder enseñar en clase cuánto trabajo ahorra la caché
export const estadisticas = {
  peticionesRecibidas: 0,
  aciertosDeCache: 0,
  llamadasAPokeApi: 0,
}

/**
 * Pide una URL a la PokéAPI, usando la caché si es posible.
 * Todas las demás funciones de este archivo pasan por aquí.
 */
async function pedirConCache(ruta) {
  const url = `${POKEAPI}${ruta}`
  estadisticas.peticionesRecibidas++

  const guardado = cache.get(url)

  // ¿Lo tenemos guardado y todavía es reciente? Lo devolvemos sin salir a la red
  if (guardado && Date.now() - guardado.guardadoEn < DURACION_CACHE_MS) {
    estadisticas.aciertosDeCache++
    return guardado.datos
  }

  // No lo tenemos (o ha caducado): toca preguntarle a la PokéAPI
  estadisticas.llamadasAPokeApi++
  const respuesta = await fetch(url)

  if (!respuesta.ok) {
    // Creamos un error con el código HTTP para poder reenviarlo tal cual
    const error = new Error(`La PokéAPI respondió ${respuesta.status} en ${ruta}`)
    error.status = respuesta.status
    throw error
  }

  const datos = await respuesta.json()
  cache.set(url, { datos, guardadoEn: Date.now() })
  return datos
}

// El ID viene dentro de la URL: ".../pokemon/25/" -> 25
export function idDesdeUrl(url) {
  return Number(url.split('/').filter(Boolean).pop())
}

// --------------------------------------------------------------------------
//  FUNCIONES QUE USAN LAS RUTAS
// --------------------------------------------------------------------------

export function listaPaginada(limite, desplazamiento) {
  return pedirConCache(`/pokemon?limit=${limite}&offset=${desplazamiento}`)
}

export function detalle(idOrNombre) {
  return pedirConCache(`/pokemon/${String(idOrNombre).toLowerCase()}`)
}

export function especie(idOrNombre) {
  return pedirConCache(`/pokemon-species/${String(idOrNombre).toLowerCase()}`)
}

export function porTipo(tipo) {
  return pedirConCache(`/type/${tipo.toLowerCase()}`)
}

export function porGeneracion(numero) {
  return pedirConCache(`/generation/${numero}`)
}

// La lista completa (solo nombre + url) se usa para las búsquedas.
// Es la petición más pesada, así que la caché aquí es especialmente útil.
export function listaCompleta() {
  return pedirConCache('/pokemon?limit=100000')
}

export function cadenaEvolutiva(url) {
  // Esta URL viene completa desde los datos de la especie, así que le
  // quitamos la parte base para reutilizar la misma caché.
  return pedirConCache(url.replace(POKEAPI, ''))
}
