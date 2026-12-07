export default function Loading() {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-[#0C1114] px-6 text-white"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-5 text-center">
        <div className="relative flex h-16 w-16 items-center justify-center">
          <div
            className="absolute inset-0 animate-spin rounded-full border-2 border-white/10 border-t-[#B7F34A]"
            aria-hidden="true"
          />
          <span className="text-xl font-black tracking-tight text-[#B7F34A]">
            MP
          </span>
        </div>
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.2em]">
            MatchPoint
          </p>
          <p className="mt-2 text-sm text-white/60">
            Loading your next game...
          </p>
        </div>
      </div>
    </main>
  )
}
