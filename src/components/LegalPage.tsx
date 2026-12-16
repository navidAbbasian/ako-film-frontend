import type { LegalDoc } from "@/lib/legal";

export function LegalPage({ doc }: { doc: LegalDoc }) {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 pb-20 pt-28 sm:px-8">
      <h1 className="text-3xl font-black sm:text-4xl">{doc.title}</h1>
      <p className="mt-2 text-sm text-white/45">{doc.updated}</p>
      <p className="mt-6 text-base leading-8 text-white/80">{doc.intro}</p>
      <div className="mt-8 space-y-8">
        {doc.sections.map((s) => (
          <section key={s.h} className="rounded-2xl bg-white/[0.03] p-5 ring-1 ring-white/[0.06] sm:p-6">
            <h2 className="mb-3 text-lg font-extrabold">{s.h}</h2>
            <div className="space-y-3 text-[15px] leading-8 text-white/70">
              {s.p.map((t) => (
                <p key={t}>{t}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </article>
  );
}
