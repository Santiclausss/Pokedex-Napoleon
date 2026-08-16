import { Fragment } from 'react'
import { ChevronRight, GitFork, Loader2 } from 'lucide-react'
import useFetch from '../hooks/useFetch'
import { TYPE_COLORS } from '../constants/types'

/**
 * ============================================================================
 *  CADENA DE EVOLUCIÓN
 * ============================================================================
 *
 * COMPARA ESTE ARCHIVO CON LA VERSIÓN ANTERIOR: es el mejor ejemplo de para
 * qué sirve tener un backend.
 *
 * ANTES (todo en el navegador) hacían falta:
 *   1. useFetch a /pokemon-species/{nombre}   -> para sacar la URL de la cadena
 *   2. useFetch a esa URL                      -> devolvía un árbol anidado
 *   3. una función recursiva para aplanarlo
 *   4. un useEffect con Promise.all pidiendo el detalle de cada evolución
 *   5. dos estados extra (useState) para guardar el resultado y el "cargando"
 *
 * AHORA: una sola petición. El servidor hace esos cuatro pasos y nos devuelve
 * la lista lista para pintar. El componente ha pasado de 80 líneas a 30, y
 * el navegador de hacer 5 o 6 peticiones a hacer 1.
 */
export default function EvolutionChain({ pokemonName }) {
  const url = pokemonName ? `/api/pokemon/${pokemonName}/evoluciones` : null
  const { data, loading, error } = useFetch(url)

  if (!pokemonName) return null

  if (loading) {
    return (
      <section className="glass rounded-2xl p-6">
        <div className="flex items-center gap-2 text-sm font-medium text-white/50">
          <Loader2 className="h-4 w-4 animate-spin text-neon-cyan" />
          Cargando evolución…
        </div>
      </section>
    )
  }

  const evoluciones = data?.evoluciones ?? []
  if (error || evoluciones.length === 0) return null

  return (
    <section className="glass rounded-2xl p-6">
      <h3 className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-white/45">
        <GitFork className="h-3.5 w-3.5 text-neon-violet" />
        Cadena de evolución
      </h3>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        {evoluciones.map((evo, i) => {
          const accent = TYPE_COLORS[evo.tipos?.[0]] || '#a78bfa'
          return (
            <Fragment key={evo.id}>
              {i > 0 && <ChevronRight className="h-5 w-5 shrink-0 text-neon-cyan/60" />}
              <div className="flex w-32 flex-col items-center">
                <div className="relative flex h-28 w-28 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
                  <span
                    className="absolute inset-5 rounded-full opacity-45 blur-xl"
                    style={{ backgroundColor: accent }}
                  />
                  <img
                    src={evo.imagen}
                    alt={evo.nombre}
                    className="relative h-24 w-24 object-contain"
                    loading="lazy"
                  />
                </div>
                <span className="mt-2 w-full truncate text-center text-xs font-semibold capitalize text-white/75">
                  {evo.nombre}
                </span>
                <span className="font-mono text-[10px] text-white/30">
                  #{String(evo.id).padStart(3, '0')}
                </span>
              </div>
            </Fragment>
          )
        })}
      </div>
    </section>
  )
}
