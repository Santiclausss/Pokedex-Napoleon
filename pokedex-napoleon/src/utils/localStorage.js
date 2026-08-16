/**
 * ============================================================================
 *  FAVORITOS — PERSISTENCIA EN EL NAVEGADOR (esto NO es la API)
 * ============================================================================
 *
 * localStorage es un almacén de datos del propio navegador. Sobrevive a
 * recargas y a cerrar la pestaña, pero es LOCAL: si abres la app en otro
 * ordenador o en otro navegador, los favoritos no están ahí. Para eso haría
 * falta una base de datos y un backend con usuarios.
 *
 * Guardamos solo lo mínimo —{ id, name }— y no el Pokémon entero. Cuando abres
 * la pestaña de favoritos, App.jsx reconstruye la URL con ese id y las tarjetas
 * vuelven a pedir el detalle a la API. Idea a recordar:
 * GUARDAR LO MÍNIMO, RECUPERAR EL RESTO.
 */

// La "clave" bajo la que se guarda. localStorage funciona como un diccionario.
const FAVORITES_KEY = 'pokedex-favorites'

export function loadFavorites() {
  // Los try/catch están porque localStorage PUEDE FALLAR de verdad: en modo
  // incógnito, si el usuario lo bloqueó, o si el almacenamiento está lleno.
  // Sin esto, la app entera se caería con una pantalla en blanco.
  try {
    const raw = localStorage.getItem(FAVORITES_KEY)
    // localStorage solo guarda TEXTO, así que hay que convertirlo de vuelta a
    // objeto con JSON.parse. Si no hay nada guardado, empezamos con [].
    const parsed = raw ? JSON.parse(raw) : []
    // Comprobación defensiva: si alguien manipuló el dato a mano y no es un
    // array, devolvemos uno vacío en vez de reventar al hacer .map()
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveFavorites(favorites) {
  try {
    // JSON.stringify hace lo contrario que parse: objeto -> texto
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites))
  } catch {
    // storage unavailable or full; ignore
  }
}

/**
 * Añade o quita un favorito según si ya estaba (comportamiento de interruptor).
 *
 * OJO, CONCEPTO IMPORTANTE DE REACT: nunca modificamos el array original con
 * push() o splice(). Creamos uno NUEVO con filter() y el spread [...]. React
 * compara referencias para saber si algo cambió; si mutáramos el array, la
 * referencia sería la misma y la pantalla no se actualizaría.
 */
export function toggleFavorite(favorites, pokemon) {
  const exists = favorites.some((f) => f.id === pokemon.id)
  const next = exists
    ? favorites.filter((f) => f.id !== pokemon.id)                 // quitar
    : [...favorites, { id: pokemon.id, name: pokemon.name }]       // añadir
  saveFavorites(next)  // guardamos en el navegador
  return next          // y devolvemos el array nuevo para el estado de React
}
