import Projects from "./projects";

export default function Home() {
  return (
    <main className="mx-auto grid min-h-screen max-w-3xl content-center gap-5 px-6 py-16">
      <h1 className="text-5xl font-bold tracking-tight sm:text-7xl">SiteFlow AI</h1>
      <p className="max-w-lg text-lg text-slate-300">
        Turn field observations into draft reports, review findings, and assign follow-up tasks.
      </p>
      <Projects />
    </main>
  );
}
