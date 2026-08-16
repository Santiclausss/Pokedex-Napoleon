/**
 * ============================================================================
 *  TIPOS DE POKÉMON: COLORES Y TRADUCCIÓN
 * ============================================================================
 *
 * IMPORTANTE PARA ENTENDER EL CÓDIGO:
 * Las claves de estos objetos están EN INGLÉS a propósito, porque son los
 * identificadores que usa la API. La URL que se pide es literalmente:
 *
 *     https://pokeapi.co/api/v2/type/fire     ✅ funciona
 *     https://pokeapi.co/api/v2/type/fuego    ❌ da error 404
 *
 * Por eso la app trabaja internamente en inglés y SOLO traduce en el último
 * momento, justo antes de pintar el texto en pantalla. Es la forma habitual
 * de separar "el dato" de "cómo se muestra el dato".
 */

// Cada tipo aporta su propio color neón: se usa en insignias, halos de sprite
// y barras de estadísticas.
export const TYPE_COLORS = {
  normal: '#a8a29e',
  fire: '#fb923c',
  water: '#38bdf8',
  grass: '#4ade80',
  electric: '#facc15',
  ice: '#67e8f9',
  fighting: '#f87171',
  poison: '#c084fc',
  ground: '#d6a35c',
  flying: '#93c5fd',
  psychic: '#f472b6',
  bug: '#a3e635',
  rock: '#d4b483',
  ghost: '#a78bfa',
  dragon: '#818cf8',
  dark: '#94a3b8',
  steel: '#cbd5e1',
  fairy: '#f9a8d4',
}

// Nombres oficiales en español de cada tipo.
export const TYPE_NAMES_ES = {
  normal: 'Normal',
  fire: 'Fuego',
  water: 'Agua',
  grass: 'Planta',
  electric: 'Eléctrico',
  ice: 'Hielo',
  fighting: 'Lucha',
  poison: 'Veneno',
  ground: 'Tierra',
  flying: 'Volador',
  psychic: 'Psíquico',
  bug: 'Bicho',
  rock: 'Roca',
  ghost: 'Fantasma',
  dragon: 'Dragón',
  dark: 'Siniestro',
  steel: 'Acero',
  fairy: 'Hada',
}

/**
 * Traduce un tipo al español para mostrarlo en pantalla.
 * Si llegara un tipo desconocido (la API podría añadir tipos nuevos en el
 * futuro), devolvemos el nombre original en inglés en vez de dejar un hueco.
 */
export function translateType(type) {
  return TYPE_NAMES_ES[type] || type
}

// Nombres de las 6 estadísticas. La API las devuelve con estas claves exactas.
export const STAT_NAMES_ES = {
  hp: 'PS',
  attack: 'Ataque',
  defense: 'Defensa',
  'special-attack': 'At. Especial',
  'special-defense': 'Def. Especial',
  speed: 'Velocidad',
}

// Hábitats que devuelve el endpoint /pokemon-species
export const HABITAT_NAMES_ES = {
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

/**
 * Convierte un identificador de la API en un texto legible.
 * La API usa guiones para separar palabras: "lightning-rod" -> "Lightning rod"
 */
export function humanize(text) {
  if (!text) return ''
  const clean = text.replace(/-/g, ' ')
  return clean.charAt(0).toUpperCase() + clean.slice(1)
}
