import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { aspects, aspectJsonLd, type Aspect } from "@/lib/site";

export function AspectArticle({ aspect }: { aspect: Aspect }) {
  const others = aspects.filter((item) => item.path !== aspect.path);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">
        <article className="mx-auto max-w-3xl px-4 py-12 md:py-16">
          <p className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-field">
            {aspect.kicker}
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
            {aspect.heading}
          </h1>
          <div className="mt-8 space-y-4 text-lg leading-relaxed">
            {aspect.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </article>

        <section className="border-y-2 border-ink bg-field text-cream">
          <div className="mx-auto max-w-3xl px-4 py-12">
            <h2 className="font-display text-3xl font-semibold tracking-tight">The other two jobs</h2>
            <ul className="mt-6 grid gap-4">
              {others.map((item) => (
                <li key={item.path} className="border-2 border-cream p-4">
                  <h3 className="font-display text-xl font-semibold leading-tight">
                    <Link href={item.path} className="underline decoration-2 underline-offset-4">
                      {item.heading}
                    </Link>
                  </h3>
                  <p className="mt-2 leading-relaxed">{item.summary}</p>
                </li>
              ))}
            </ul>
            <Link
              href="/#waitlist"
              className="mt-8 inline-flex border-2 border-cream bg-sun px-4 py-3 font-display font-semibold text-ink"
            >
              Follow the mission
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
      <JsonLd data={aspectJsonLd(aspect)} />
    </div>
  );
}
