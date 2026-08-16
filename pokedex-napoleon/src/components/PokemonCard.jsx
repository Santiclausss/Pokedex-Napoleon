import { useState } from 'react'
import { Heart, Scale, Sparkles } from 'lucide-react'
import useFetch from '../hooks/useFetch'
import SkeletonCard from './UI/SkeletonCard'
import { TYPE_COLORS, translateType } from '../constants/types'

// Nuestro backend. El navegador NUNCA llama a pokeapi.co directamente.
const API = '/api'

export function TypeBadge({ type }) {
  const color = TYPE_COLORS[type] || TYPE_COLORS.normal
  return (
    <span
      className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide"
      style={{
        color,
        borderColor: `${color}55`,
        backgroundColor: `${color}1f`,
        textShadow: `0 0 12px ${color}66`,
      }}
    >
      {/* `type` llega en inglés desde la API ("fire") y solo aquí, al pintarlo,
          lo traducimos a español ("Fuego"). El dato interno nunca cambia. */}
      {translateType(type)}
    </span>
  )
}

const CARD_STATS = [
  { key: 'hp', label: 'HP' },
  { key: 'attack', label: 'ATK' },
  { key: 'defense', label: 'DEF' },
  { key: 'speed', label: 'SPD' },
]

// El backend nos manda las estadísticas como [{ clave, valor }],
// mucho más simple que el formato anidado original de la PokéAPI.
function getStat(stats, name) {
  return stats?.find((s) => s.clave === name)?.valor ?? 0
}

function formatId(id) {
  return id ? `#${String(id).padStart(3, '0')}` : ''
}

export default function PokemonCard({
  pokemon,
  isFavorite,
  isSelectedForCompare,
  onToggleFavorite,
  onCompare,
  onCardClick,
}) {
  // ==========================================================================
  //  AQUÍ SUCEDE LA MAGIA: LA CARGA EN DOS NIVELES
  // ==========================================================================
  // La lista que devuelve el backend es MUY ligera a propósito. Cada elemento
  // es solamente esto:
  //
  //     { "name": "bulbasaur", "url": "/api/pokemon/1" }
  //
  // No trae imagen, ni tipos, ni estadísticas. Por eso CADA TARJETA pide su
  // propio detalle al servidor. Son 20 peticiones en paralelo, una por
  // tarjeta: por eso ves los esqueletos rellenándose poco a poco.
  //
  // La línea de abajo se lee así:
  //   "¿El objeto que me pasaron ya trae imagen? Entonces ya está completo,
  //    no pidas nada (null). ¿Solo trae el enlace? Ve a buscarlo."
  //
  // Esto hace que el componente sirva para los dos casos sin duplicar código.
  const url = pokemon?.imagen ? null : pokemon?.url
  const { data, loading } = useFetch(url)

  // Estado local del interruptor shiny (la versión de color alternativo)
  const [shiny, setShiny] = useState(false)

  // `details` es el objeto completo, venga de donde venga: o ya nos lo dieron
  // hecho, o es lo que acaba de traer useFetch.
  const details = pokemon?.imagen ? pokemon : data
  const id = details?.id
  const name = details?.nombre || pokemon?.name
  const stats = details?.estadisticas

  // Los 3 estados de la petición se traducen a 3 cosas en pantalla:
  if (loading) return <SkeletonCard />  // 1) cargando -> esqueleto animado
  if (!details) return null             // 2) falló     -> no pintamos nada

  // 3) listo -> pintamos la tarjeta.
  //
  // Fíjate en lo simple que es ahora: el backend ya eligió la mejor imagen
  // disponible y nos manda una sola dirección. Antes había que rebuscar
  // dentro de sprites.other['official-artwork'] con una cadena de respaldos,
  // porque la PokéAPI guarda las imágenes muy anidadas y no todos los
  // Pokémon tienen todas las versiones.
  const sprite = shiny ? details.imagenShiny || details.imagen : details.imagen

  const mainType = details.tipos?.[0] || 'normal'
  const accent = TYPE_COLORS[mainType] || TYPE_COLORS.normal

  return (
    <article
      onClick={() => onCardClick?.(details)}
      className={`rise-in group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl p-4 transition duration-300 hover:-translate-y-1.5 ${
        isSelectedForCompare ? 'ring-active glass' : 'glass hover:shadow-2xl'
      }`}
      style={{ boxShadow: isSelectedForCompare ? undefined : `0 18px 40px -32px ${accent}` }}
    >
      {/* Resplandor del tipo en la esquina superior */}
      <div
        className="pointer-events-none absolute -top-16 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full opacity-30 blur-3xl transition-opacity duration-300 group-hover:opacity-60"
        style={{ backgroundColor: accent }}
      />

      {/* Número gigante como marca de agua */}
      <span className="pointer-events-none absolute -right-2 -top-3 select-none font-mono text-6xl font-bold text-white/[0.04]">
        {String(id ?? 0).padStart(3, '0')}
      </span>

      <div className="relative flex items-center justify-between">
        <span className="font-mono text-xs font-bold tracking-wider text-white/40">
          {formatId(id)}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onCompare?.({ id, name, url: `${API}/pokemon/${id}` })
            }}
            className={`rounded-lg border p-1.5 transition ${
              isSelectedForCompare
                ? 'border-neon-cyan/60 bg-neon-cyan/15 text-neon-cyan'
                : 'border-transparent text-white/35 hover:border-white/15 hover:bg-white/10 hover:text-neon-cyan'
            }`}
            title="Añadir a comparar"
          >
            <Scale className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onToggleFavorite?.({ id, name })
            }}
            className={`rounded-lg border p-1.5 transition ${
              isFavorite
                ? 'border-neon-magenta/60 bg-neon-magenta/15 text-neon-magenta'
                : 'border-transparent text-white/35 hover:border-white/15 hover:bg-white/10 hover:text-neon-magenta'
            }`}
            title={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
          >
            <Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>

      <div className="relative mx-auto mt-2 flex h-48 w-48 items-center justify-center">
        <span
          className="absolute inset-6 rounded-full opacity-40 blur-2xl transition-all duration-300 group-hover:inset-3 group-hover:opacity-70"
          style={{ backgroundColor: accent }}
        />
        {sprite ? (
          <img
            src={sprite}
            alt={name}
            className="floaty relative h-44 w-44 object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.6)] transition-transform duration-300 group-hover:scale-110"
            loading="lazy"
          />
        ) : (
          <span className="relative text-xs text-white/30">Sin imagen</span>
        )}
      </div>

      <div className="relative mt-2 flex items-center justify-center gap-2">
        <h3 className="text-lg font-bold capitalize tracking-tight text-white">{name}</h3>
        <button
          type="button"
          role="switch"
          aria-checked={shiny}
          aria-label="Alternar versión shiny"
          onClick={(e) => {
            e.stopPropagation()
            setShiny((v) => !v)
          }}
          className={`relative h-5 w-10 shrink-0 rounded-full border transition-colors ${
            shiny
              ? 'border-neon-amber/70 bg-neon-amber/30 shadow-[0_0_18px_-4px_rgba(251,191,36,0.9)]'
              : 'border-white/15 bg-white/10'
          }`}
        >
          <span
            className={`absolute left-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full transition-transform ${
              shiny ? 'translate-x-5 bg-neon-amber' : 'bg-white/60'
            }`}
          />
        </button>
      </div>

      <p className="relative mt-1 flex items-center justify-center gap-1 font-mono text-[10px] uppercase tracking-[0.2em] text-white/35">
        {shiny && <Sparkles className="h-3 w-3 text-neon-amber" />}
        {shiny ? 'Shiny' : 'Normal'}
      </p>

      <div className="relative mt-3 flex flex-wrap justify-center gap-1.5">
        {details.tipos?.map((tipo) => (
          <TypeBadge key={tipo} type={tipo} />
        ))}
      </div>

      <div className="relative mt-4 space-y-2 border-t border-white/8 pt-3">
        {CARD_STATS.map(({ key, label }) => {
          const value = getStat(stats, key)
          const pct = Math.min(100, Math.round((value / 180) * 100))
          return (
            <div key={key} className="flex items-center gap-2">
              <span className="w-8 font-mono text-[10px] font-bold uppercase text-white/40">
                {label}
              </span>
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
              <span className="w-7 text-right font-mono text-[10px] font-bold text-white/60">
                {value}
              </span>
            </div>
          )
        })}
      </div>
    </article>
  )
}
