import type { Metadata } from "next";
import Link from "@/shared/navigation/Link";
import { notFound } from "next/navigation";
import { Blocks, Inline } from "@/components/articles/ArticleBody";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { ToolBody } from "@/components/tools/ToolBody";
import { articleBySlug, articlePath } from "@/lib/articles";
import { siteName } from "@/lib/site";
import { toolBySlug, toolGroups, toolGuide, toolJsonLd, toolPath, tools } from "@/lib/tools";

export const dynamicParams = false;

export function generateStaticParams() {
  return tools.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = toolBySlug(slug);
  if (!tool) return {};
  return {
    title: tool.title,
    description: tool.description,
    alternates: { canonical: toolPath(tool) },
    openGraph: {
      title: tool.title,
      description: tool.description,
      url: toolPath(tool),
      siteName,
    },
  };
}

export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = toolBySlug(slug);
  if (!tool) notFound();
  const related = tool.related.map((item) => articleBySlug(item)).filter((item) => item !== undefined);
  const guide = toolGuide(tool.slug);
  const others = tools.filter((other) => other.slug !== tool.slug && other.group === tool.group).slice(0, 4);

  return (
    <div className="flex min-h-screen flex-col">
      <div className="print:hidden">
        <SiteHeader />
      </div>
      <main id="main" className="flex-1">
        <section className="mx-auto max-w-5xl px-4 py-12 md:py-16">
          <p className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-field print:hidden">
            <Link href="/tools" className="underline decoration-2 underline-offset-4">
              Tools
            </Link>
            <span aria-hidden="true"> / </span>
            {toolGroups[tool.group].label}
          </p>
          <h1 className="mt-3 max-w-3xl font-display text-4xl font-semibold leading-[1.05] tracking-tight md:text-5xl">
            {tool.title}
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed">{tool.intro}</p>
          <div className="mt-8">
            <ToolBody slug={tool.slug} />
          </div>
        </section>

        {guide ? (
          <section aria-label="How this calculator works" className="mx-auto max-w-3xl px-4 pb-14 print:hidden">
            {guide.sections.map((section) => (
              <div key={section.heading} className="mt-10 first:mt-0">
                <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">{section.heading}</h2>
                <div className="mt-4 space-y-5 text-lg leading-relaxed">
                  <Blocks blocks={section.body} />
                </div>
              </div>
            ))}
            {guide.faq.length ? (
              <div className="mt-10">
                <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">Questions</h2>
                <dl className="mt-4 divide-y-2 divide-ink border-y-2 border-ink">
                  {guide.faq.map((entry) => (
                    <div key={entry.q} className="py-4">
                      <dt className="font-display text-lg font-semibold">{entry.q}</dt>
                      <dd className="mt-1 text-lg leading-relaxed">
                        <Inline text={entry.a} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
          </section>
        ) : null}

        <section className="border-y-2 border-ink bg-field text-cream print:hidden">
          <div className="mx-auto grid max-w-5xl gap-10 px-4 py-12 md:grid-cols-2">
            <div>
              <h2 className="font-display text-3xl font-semibold tracking-tight">The guides behind it</h2>
              <ul className="mt-6 grid gap-4">
                {related.map((article) => (
                  <li key={article.slug} className="border-2 border-cream p-4">
                    <h3 className="font-display text-xl font-semibold leading-tight">
                      <Link href={articlePath(article)} className="underline decoration-2 underline-offset-4">
                        {article.title}
                      </Link>
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed">{article.description}</p>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="font-display text-3xl font-semibold tracking-tight">More tools</h2>
              <ul className="mt-6 grid gap-3">
                {others.map((other) => (
                  <li key={other.slug}>
                    <Link
                      href={toolPath(other)}
                      className="flex items-center justify-between gap-3 border-2 border-cream px-4 py-3 font-display font-semibold hover:bg-cream hover:text-ink"
                    >
                      {other.name} <span aria-hidden="true">→</span>
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/tools" className="inline-flex border-2 border-cream bg-sun px-4 py-3 font-display font-semibold text-ink">
                    All tools
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </section>
      </main>
      <div className="print:hidden">
        <SiteFooter />
      </div>
      <JsonLd data={toolJsonLd(tool)} />
    </div>
  );
}
