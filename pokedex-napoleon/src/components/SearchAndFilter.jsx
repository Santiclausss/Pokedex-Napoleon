import { Search, X } from 'lucide-react'
import { TYPE_COLORS, translateType } from '../constants/types'

// Los 18 tipos, EN INGLÉS porque son los identificadores que espera la API
// (/type/fire). La traducción al español ocurre solo al pintarlos en pantalla.
const TYPES = [
  'fire',
  'water',
  'grass',
  'electric',
  'ice',
  'fighting',
  'poison',
  'ground',
  'flying',
  'psychic',
  'bug',
  'rock',
  'ghost',
  'dragon',
  'dark',
  'steel',
  'fairy',
  'normal',
]

const GENERATIONS = [
  { id: 1, label: 'Gen I' },
  { id: 2, label: 'Gen II' },
  { id: 3, label: 'Gen III' },
  { id: 4, label: 'Gen IV' },
  { id: 5, label: 'Gen V' },
  { id: 6, label: 'Gen VI' },
  { id: 7, label: 'Gen VII' },
  { id: 8, label: 'Gen VIII' },
  { id: 9, label: 'Gen IX' },
]

// Píldora genérica: si recibe `color` se tiñe con el neón de ese tipo al estar activa.
function Pill({ active, onClick, color, children }) {
  const accent = color || '#22d3ee'
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold capitalize transition duration-200 ${
        active
          ? 'text-void-950'
          : 'border-white/10 bg-white/5 text-white/60 hover:border-white/25 hover:text-white'
      }`}
      style={
        active
          ? {
              backgroundColor: accent,
              borderColor: accent,
              boxShadow: `0 0 22px -6px ${accent}`,
            }
          : undefined
      }
    >
      {children}
    </button>
  )
}

function SectionLabel({ children }) {
  return (
    <p className="mb-2 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-white/35">
      <span className="h-px w-5 bg-gradient-to-r from-neon-cyan to-transparent" />
      {children}
    </p>
  )
}

// Chip que muestra un filtro activo y permite quitarlo con la X
function ChipActivo({ color, children, onQuitar }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
      style={{ color, borderColor: `${color}66`, backgroundColor: `${color}1f` }}
    >
      {children}
      <button
        type="button"
        onClick={onQuitar}
        className="rounded-full p-0.5 transition hover:bg-white/15"
        aria-label={`Quitar filtro ${children}`}
      >
        <X className="h-3 w-3" />
      </button>
    </span>
  )
}

export default function SearchAndFilter({
  search,
  onSearchChange,
  selectedType,
  onTypeChange,
  selectedGeneration,
  onGenerationChange,
  onLimpiarFiltros,
}) {
  // Los dos filtros son independientes: pueden estar activos a la vez
  const hayFiltros = Boolean(selectedType || selectedGeneration)
  const generacion = GENERATIONS.find((g) => g.id === selectedGeneration)

  return (
    <section className="glass rounded-3xl p-5 sm:p-6">
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neon-cyan" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Buscar por nombre o ID…"
          className="w-full rounded-2xl border border-white/12 bg-void-900/60 py-3.5 pl-11 pr-11 text-sm font-medium text-white outline-none transition placeholder:text-white/30 focus:border-neon-cyan/70 focus:shadow-[0_0_30px_-10px_rgba(34,211,238,0.9)]"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-white/40 transition hover:bg-white/10 hover:text-neon-magenta"
            aria-label="Limpiar búsqueda"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="mt-5">
        <SectionLabel>Tipo</SectionLabel>
        <div className="flex flex-wrap gap-2">
          <Pill active={selectedType === ''} onClick={() => onTypeChange('')}>
            Todos
          </Pill>
          {TYPES.map((type) => (
            <Pill
              key={type}
              active={selectedType === type}
              color={TYPE_COLORS[type]}
              // Al pulsar enviamos el tipo EN INGLÉS ("fire"), porque es lo que
              // la API necesita para construir la URL /type/fire...
              onClick={() => onTypeChange(type)}
            >
              {/* ...pero lo que el usuario LEE está traducido ("Fuego"). */}
              {translateType(type)}
            </Pill>
          ))}
        </div>
      </div>

      <div className="mt-5">
        <SectionLabel>Generación</SectionLabel>
        <div className="flex flex-wrap gap-2">
          <Pill active={selectedGeneration === null} onClick={() => onGenerationChange(null)}>
            Todas
          </Pill>
          {GENERATIONS.map((gen) => (
            <Pill
              key={gen.id}
              active={selectedGeneration === gen.id}
              color="#a78bfa"
              onClick={() => onGenerationChange(gen.id)}
            >
              {gen.label}
            </Pill>
          ))}
        </div>
      </div>

      {/* Resumen de los filtros activos. Como tipo y generación SE COMBINAN,
          aquí se ve de un vistazo que los dos están puestos a la vez. */}
      {hayFiltros && (
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/8 pt-4">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white/35">
            Filtrando por
          </span>
          {selectedType && (
            <ChipActivo color={TYPE_COLORS[selectedType]} onQuitar={() => onTypeChange('')}>
              {translateType(selectedType)}
            </ChipActivo>
          )}
          {generacion && (
            <ChipActivo color="#a78bfa" onQuitar={() => onGenerationChange(null)}>
              {generacion.label}
            </ChipActivo>
          )}
          <button
            type="button"
            onClick={onLimpiarFiltros}
            className="ml-auto text-xs font-semibold text-white/45 underline-offset-2 transition hover:text-neon-magenta hover:underline"
          >
            Limpiar todo
          </button>
        </div>
      )}
    </section>
  )
}
