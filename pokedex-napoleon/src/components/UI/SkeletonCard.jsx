export default function SkeletonCard() {
  return (
    <div className="glass animate-pulse rounded-2xl p-4">
      <div className="flex items-start justify-between">
        <div className="h-3 w-12 rounded bg-white/10" />
        <div className="flex gap-1">
          <div className="h-6 w-6 rounded-lg bg-white/8" />
          <div className="h-6 w-6 rounded-lg bg-white/8" />
        </div>
      </div>
      <div className="mx-auto mt-4 h-44 w-44 rounded-full bg-gradient-to-br from-neon-cyan/15 to-neon-magenta/10" />
      <div className="mx-auto mt-4 h-4 w-2/3 rounded bg-white/10" />
      <div className="mt-3 flex justify-center gap-1.5">
        <div className="h-5 w-16 rounded-full bg-white/8" />
        <div className="h-5 w-16 rounded-full bg-white/8" />
      </div>
      <div className="mt-5 space-y-2.5 border-t border-white/8 pt-3">
        <div className="h-1.5 w-full rounded-full bg-white/8" />
        <div className="h-1.5 w-5/6 rounded-full bg-white/8" />
        <div className="h-1.5 w-4/6 rounded-full bg-white/8" />
        <div className="h-1.5 w-3/6 rounded-full bg-white/8" />
      </div>
    </div>
  )
}
