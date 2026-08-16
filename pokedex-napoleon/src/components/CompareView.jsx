import { useEffect, useState } from 'react'
import { Search, Scale, Trash2, X } from 'lucide-react'
import useFetch from '../hooks/useFetch'
import { TypeBadge } from './PokemonCard'
import { TYPE_COLORS } from '../constants/types'

// Ya no apuntamos a pokeapi.co: todo pasa por nuestro backend
const API = '/api'

const COMPARE_STATS = [
  { key: 'hp', label: 'HP' },
  { key: 'attack', label: 'Ataque' },
  { key: 'defense', label: 'Defensa' },
  { key: 'special-attack', label: 'At. Esp.' },
  { key: 'special-defense', label: 'Def. Esp.' },
  { key: 'speed', label: 'Velocidad' },
]

// El backend manda las estadísticas como [{ clave, valor }]
function getStat(stats, name) {
  return stats?.find((s) => s.clave === name)?.valor ?? 0
}

function CompareColumn({ pokemon, onRemove }) {
  // pokemon.url ya es "/api/pokemon/25", así que le añadimos "/ficha" para
  // pedir la versión completa (con altura, peso y habilidades).
  const { data, loading, error } = useFetch(pokemon?.url ? `${pokemon.url}/ficha` : null)

  if (!pokemon) {
    return (
      <div className="flex min-h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-white/12 bg-white/[0.02] p-4 text-center">
        <Scale className="h-7 w-7 text-white/20" />
        <p className="mt-3 text-sm text-white/35">Selecciona un Pokémon</p>
      </div>
    )
  }

  if (loading) {
    return <div className="min-h-72 animate-pulse rounded-2xl border border-white/10 bg-white/5 p-4" />
  }

  if (error || !data) {
    return (
      <div className="flex min-h-72 items-center justify-center rounded-2xl border border-neon-magenta/30 bg-neon-magenta/5 p-4 text-center text-sm text-white/50">
        No se pudo cargar este Pokémon.
      </div>
    )
  }

  const id = `#${String(data.id).padStart(3, '0')}`
  const accent = TYPE_COLORS[data.tipos?.[0]] || '#22d3ee'

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <div
        className="pointer-events-none absolute -top-20 left-1/2 h-44 w-44 -translate-x-1/2 rounded-full opacity-25 blur-3xl"
        style={{ backgroundColor: accent }}
      />

      <button
        type="button"
        onClick={() => onRemove(data.id)}
        className="absolute right-3 top-3 z-10 rounded-lg border border-transparent p-1.5 text-white/30 transition hover:border-neon-magenta/50 hover:bg-neon-magenta/10 hover:text-neon-magenta"
        title="Quitar de la comparación"
      >
        <Trash2 className="h-4 w-4" />
      </button>

      <div className="relative flex flex-col items-center">
        <div className="relative flex h-36 w-36 items-center justify-center">
          <span
            className="absolute inset-5 rounded-full opacity-50 blur-2xl"
            style={{ backgroundColor: accent }}
          />
          <img
            src={
              data.imagenes?.artwork || data.imagenes?.normal
            }
            alt={data.nombre}
            className="relative h-32 w-32 object-contain"
          />
        </div>
        <span className="mt-1 font-mono text-xs font-bold tracking-wider text-white/40">{id}</span>
        <h4 className="text-lg font-bold capitalize text-white">{data.nombre}</h4>
        <div className="mt-2 flex gap-1.5">
          {data.tipos?.map((tipo) => (
            <TypeBadge key={tipo} type={tipo} />
          ))}
        </div>
      </div>

      <div className="relative mt-4 space-y-2 border-t border-white/8 pt-4">
        {COMPARE_STATS.map(({ key, label }) => {
          const value = getStat(data.estadisticas, key)
          const pct = Math.min(100, Math.round((value / 200) * 100))
          return (
            <div key={key} className="flex items-center gap-2">
              <span className="w-16 shrink-0 text-[11px] font-medium text-white/45">{label}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/8">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${pct}%`,
                    background: `linear-gradient(90deg, ${accent}88, ${accent})`,
                    boxShadow: `0 0 10px ${accent}aa`,
                  }}
                />
              </div>
              <span className="w-7 text-right font-mono text-[11px] font-bold text-white/70">
                {value}
              </span>
            </div>
          )
        })}
      </div>

      <div className="relative mt-4 space-y-1.5 border-t border-white/8 pt-4 text-xs text-white/50">
        <p>
          <span className="font-semibold text-white/70">Altura:</span>{' '}
          {data.alturaM.toFixed(1)} m
        </p>
        <p>
          <span className="font-semibold text-white/70">Peso:</span>{' '}
          {data.pesoKg.toFixed(1)} kg
        </p>
        <p className="capitalize">
          <span className="font-semibold text-white/70">Habilidades:</span>{' '}
          {data.habilidades?.map((h) => h.nombre).join(', ')}
        </p>
      </div>
    </div>
  )
}

export default function CompareView({ compare, onClose, onAdd, onRemove, onClear }) {
  const [query, setQuery] = useState('')

  // ==========================================================================
  //  BÚSQUEDA BAJO DEMANDA: pedir solo al pulsar el botón
  // ==========================================================================
  // A diferencia del buscador principal (que reacciona a cada tecla), aquí
  // queremos pedir SOLO cuando el usuario envía el formulario.
  //
  // El truco: guardamos la URL en un estado que empieza en null. Mientras sea
  // null, useFetch no hace nada. Al pulsar "Añadir" ponemos la URL, cambia la
  // dependencia del hook y la petición sale. Es la misma idea de "URL como
  // interruptor" que se usa en App.jsx.
  const [submitUrl, setSubmitUrl] = useState(null)
  const { data: found, loading: finding, error: findError } = useFetch(submitUrl)

  // Cuando la respuesta llega, añadimos el Pokémon a la comparación y
  // devolvemos la URL a null para dejar el buscador listo para otra búsqueda.
  useEffect(() => {
    if (found) {
      onAdd({ id: found.id, name: found.nombre, url: `${API}/pokemon/${found.id}` })
      setQuery('')
      setSubmitUrl(null)
    }
  }, [found, onAdd])

  function handleSubmit(e) {
    // Sin esto el formulario recargaría la página entera (comportamiento HTML
    // por defecto) y perderíamos todo el estado de la aplicación.
    e.preventDefault()

    // La API distingue mayúsculas: /pokemon/Pikachu da 404, /pokemon/pikachu no.
    // Por eso normalizamos a minúsculas y quitamos espacios sobrantes.
    const q = query.trim().toLowerCase()
    if (!q || compare.length >= 2) return

    // Aquí "se enciende" la petición. Este endpoint acepta nombre o ID
    // indistintamente: /pokemon/pikachu y /pokemon/25 devuelven lo mismo.
    setSubmitUrl(`${API}/pokemon/${q}`)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-void-950/80 p-4 backdrop-blur-md sm:items-center"
      onClick={onClose}
    >
      <div
        className="glass-strong rise-in w-full max-w-3xl overflow-hidden rounded-3xl shadow-[0_40px_100px_-30px_rgba(34,211,238,0.5)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-neon-cyan/12 to-transparent px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-neon-cyan/20 text-neon-cyan">
              <Scale className="h-4 w-4" />
            </span>
            <div className="leading-tight">
              <h2 className="text-lg font-bold text-white">Comparar Pokémon</h2>
              <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-white/35">
                {compare.length}/2 seleccionados
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-white/50 transition hover:border-neon-magenta/50 hover:text-neon-magenta"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 py-5">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neon-cyan" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Añadir por nombre o ID…"
                className="w-full rounded-2xl border border-white/12 bg-void-900/60 py-3 pl-11 pr-4 text-sm font-medium text-white outline-none transition placeholder:text-white/30 focus:border-neon-cyan/70 focus:shadow-[0_0_30px_-10px_rgba(34,211,238,0.9)]"
              />
            </div>
            <button
              type="submit"
              disabled={finding || compare.length >= 2}
              className="rounded-2xl bg-gradient-to-r from-neon-cyan to-neon-violet px-5 text-sm font-bold text-void-950 shadow-[0_0_28px_-8px_rgba(34,211,238,0.9)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
            >
              {finding ? 'Buscando…' : 'Añadir'}
            </button>
          </form>
          {findError && (
            <p className="mt-2 text-xs font-semibold text-neon-magenta">
              No se encontró ese Pokémon. Revisa el nombre o ID.
            </p>
          )}

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <CompareColumn pokemon={compare[0]} onRemove={onRemove} />
            <CompareColumn pokemon={compare[1]} onRemove={onRemove} />
          </div>
        </div>

        <div className="flex justify-between border-t border-white/10 px-6 py-4">
          <button
            type="button"
            onClick={onClear}
            className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-white/60 transition hover:border-neon-magenta/50 hover:text-neon-magenta"
          >
            Limpiar
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/12 bg-white/8 px-5 py-2 text-sm font-semibold text-white transition hover:border-neon-cyan/60 hover:text-neon-cyan"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  )
}
