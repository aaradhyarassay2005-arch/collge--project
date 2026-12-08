import Link from "next/link";

export default function Home() {
  return (
    <main className="relative grid min-h-screen overflow-hidden bg-[#14251f] px-6 py-8 text-white sm:px-10 lg:px-16">
      <header className="relative z-10 flex h-fit items-center justify-between">
        <span className="text-xs font-black tracking-[0.2em] text-[#c6f36b]">CAMPUS / LIVE</span>
        <nav className="flex items-center gap-3">
          <Link href="/login" className="rounded-full px-4 py-2 text-sm font-semibold text-white/80 hover:text-white">Sign in</Link>
          <Link href="/register" className="rounded-full bg-[#c6f36b] px-5 py-2.5 text-sm font-bold text-[#14251f] hover:bg-[#b6e65a]">Join campus</Link>
        </nav>
      </header>
      <section className="relative z-10 mx-auto flex w-full max-w-7xl flex-col justify-center py-20">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#c6f36b]">A little more campus life</p>
        <h1 className="mt-6 max-w-4xl text-5xl font-semibold leading-[1.02] tracking-tight sm:text-7xl lg:text-8xl">Find your people.<br /><span className="text-[#c6f36b]">Show up.</span></h1>
        <p className="mt-7 max-w-xl text-base leading-7 text-white/65 sm:text-lg">Discover what’s happening around campus, save your seat in a tap, and keep your entry pass right in your pocket.</p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link href="/register" className="rounded-xl bg-[#c6f36b] px-6 py-3.5 text-sm font-bold text-[#14251f] transition hover:bg-[#b6e65a]">Find your next event <span aria-hidden="true">↗</span></Link>
          <Link href="/login" className="rounded-xl border border-white/20 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/5">I have an account</Link>
        </div>
      </section>
      <div className="pointer-events-none absolute -bottom-72 -right-32 h-[46rem] w-[46rem] rounded-full border border-white/10" />
      <div className="pointer-events-none absolute -bottom-56 -right-16 h-[34rem] w-[34rem] rounded-full border border-white/10" />
      <div className="pointer-events-none absolute bottom-0 right-24 hidden h-40 w-40 rounded-t-full bg-[#c6f36b] md:block" />
      <footer className="relative z-10 flex items-end justify-between text-xs text-white/40"><span>College events, thoughtfully organized.</span><span>Discover · Register · Scan in</span></footer>
    </main>
  );
}
