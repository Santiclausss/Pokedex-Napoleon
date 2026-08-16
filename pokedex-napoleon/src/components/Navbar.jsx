import { Heart, LogOut, Scale, Zap } from 'lucide-react'

export default function Navbar({
  showFavorites,
  favoritesCount,
  compareCount,
  usuario,
  onToggleFavorites,
  onOpenCompare,
  onCerrarSesion,
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-void-950/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onToggleFavorites}
          className="group flex items-center gap-3"
        >
          <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-neon-cyan to-neon-magenta shadow-[0_0_24px_-4px_rgba(34,211,238,0.9)] transition group-hover:rotate-6">
            <Zap className="h-5 w-5 text-void-950" fill="currentColor" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="bg-gradient-to-r from-neon-cyan via-white to-neon-magenta bg-clip-text text-xl font-extrabold tracking-tight text-transparent">
              POKÉDEX
            </span>
            <span className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.3em] text-white/35">
              Neo Arcade
            </span>
          </span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleFavorites}
            className={`glow-magenta flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
              showFavorites
                ? 'border-neon-magenta/60 bg-neon-magenta/15 text-neon-magenta shadow-[0_0_24px_-8px_rgba(244,63,157,0.9)]'
                : 'border-white/12 bg-white/5 text-white/70 hover:text-white'
            }`}
          >
            <Heart className={`h-4 w-4 ${showFavorites ? 'fill-current' : ''}`} />
            <span className="hidden sm:inline">Favoritos</span>
            {favoritesCount > 0 && (
              <span className="rounded-full bg-neon-magenta/20 px-2 font-mono text-[11px] font-bold text-neon-magenta">
                {favoritesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCompare}
            className="glow-cyan flex items-center gap-2 rounded-full border border-white/12 bg-white/5 px-4 py-2 text-sm font-semibold text-white/70 transition hover:text-white"
          >
            <Scale className="h-4 w-4" />
            <span className="hidden sm:inline">Comparar</span>
            {compareCount > 0 && (
              <span className="rounded-full bg-neon-cyan/20 px-2 font-mono text-[11px] font-bold text-neon-cyan">
                {compareCount}/2
              </span>
            )}
          </button>

          {/* Usuario conectado + cerrar sesión */}
          <div className="ml-1 flex items-center gap-2 border-l border-white/10 pl-3">
            <span className="hidden font-mono text-[11px] uppercase tracking-wider text-white/40 sm:inline">
              {usuario}
            </span>
            <button
              type="button"
              onClick={onCerrarSesion}
              title="Cerrar sesión"
              className="rounded-full border border-white/12 bg-white/5 p-2 text-white/60 transition hover:border-neon-magenta/50 hover:text-neon-magenta"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}
