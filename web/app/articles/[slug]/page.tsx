import type { Metadata } from "next";
import Link from "@/shared/navigation/Link";
import { notFound } from "next/navigation";
import { Blocks, Inline } from "@/components/articles/ArticleBody";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  articleBySlug,
  articleJsonLd,
  articlePath,
  articles,
  clusterCopy,
  relatedArticles,
  wordCount,
} from "@/lib/articles";
import { siteName } from "@/lib/site";
import { toolPath, toolsForArticle } from "@/lib/tools";

export const dynamicParams = false;

export function generateStaticParams() {
  return articles.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = articleBySlug(slug);
  if (!item) return {};
  return {
    title: item.title,
    description: item.description,
    alternates: { canonical: articlePath(item) },
    openGraph: {
      type: "article",
      modifiedTime: item.updated,
      title: item.title,
      description: item.description,
      url: articlePath(item),
      siteName,
    },
  };
}

function formatDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = articleBySlug(slug);
  if (!item) notFound();
  const related = relatedArticles(item);
  const calculators = toolsForArticle(item.slug);
  const minutes = Math.max(1, Math.round(wordCount(item) / 220));

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        <article className="mx-auto max-w-3xl px-4 py-12 md:py-16">
          <p className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-field">
            <Link href="/articles" className="underline decoration-2 underline-offset-4">
              Articles
            </Link>
            <span aria-hidden="true"> / </span>
            {clusterCopy[item.cluster].label}
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.05] tracking-tight md:text-5xl">
            {item.title}
          </h1>
          <p className="mt-4 text-sm">
            Updated{" "}
            <time dateTime={item.updated}>{formatDate(item.updated)}</time>
            <span aria-hidden="true"> · </span>
            {minutes} min read
            <span aria-hidden="true"> · </span>
            From the build notes of <Link href="/" className="underline underline-offset-4">Kevin the Rover</Link>
          </p>
          <section aria-labelledby="in-short" className="mt-8 border-2 border-ink bg-sun p-5">
            <h2 id="in-short" className="font-display text-lg font-semibold">In short</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {item.summary.map((line) => (
                <li key={line}>
                  <Inline text={line} />
                </li>
              ))}
            </ul>
          </section>
          <div className="mt-8 space-y-5 text-lg leading-relaxed">
            <Blocks blocks={item.intro} />
          </div>
          {item.sections.length > 2 ? (
            <nav aria-label="On this page" className="mt-10 border-l-4 border-field pl-4">
              <p className="font-display text-sm font-semibold uppercase tracking-[0.14em]">On this page</p>
              <ol className="mt-2 space-y-1">
                {item.sections.map((section) => (
                  <li key={section.id}>
                    <a href={`#${section.id}`} className="underline decoration-1 underline-offset-4 hover:decoration-2">
                      {section.heading}
                    </a>
                  </li>
                ))}
                {item.faq.length ? (
                  <li>
                    <a href="#questions" className="underline decoration-1 underline-offset-4 hover:decoration-2">
                      Questions
                    </a>
                  </li>
                ) : null}
              </ol>
            </nav>
          ) : null}
          {item.sections.map((section) => (
            <section key={section.id} aria-labelledby={section.id} className="mt-12">
              <h2
                id={section.id}
                className="scroll-mt-20 font-display text-2xl font-semibold leading-tight tracking-tight md:text-3xl"
              >
                {section.heading}
              </h2>
              <div className="mt-4 space-y-5 text-lg leading-relaxed">
                <Blocks blocks={section.body} />
              </div>
            </section>
          ))}
          {item.faq.length ? (
            <section aria-labelledby="questions" className="mt-12">
              <h2 id="questions" className="scroll-mt-20 font-display text-2xl font-semibold tracking-tight md:text-3xl">
                Questions
              </h2>
              <dl className="mt-4 divide-y-2 divide-ink border-y-2 border-ink">
                {item.faq.map((entry) => (
                  <div key={entry.q} className="py-4">
                    <dt className="font-display text-lg font-semibold">{entry.q}</dt>
                    <dd className="mt-1 text-lg leading-relaxed">
                      <Inline text={entry.a} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
          {calculators.length ? (
            <aside className="mt-10 border-2 border-ink bg-sun p-5">
              <p className="font-display text-lg font-semibold">Work it out for your build</p>
              <p className="mt-1">Free calculators that use the numbers from this guide.</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {calculators.map((tool) => (
                  <li key={tool.slug}>
                    <Link
                      href={toolPath(tool)}
                      className="inline-flex border-2 border-ink bg-cream px-3 py-2 text-sm font-semibold hover:bg-ink hover:text-cream"
                    >
                      {tool.name} →
                    </Link>
                  </li>
                ))}
              </ul>
            </aside>
          ) : null}
        </article>
        <section className="border-y-2 border-ink bg-field text-cream">
          <div className="mx-auto max-w-3xl px-4 py-12">
            <h2 className="font-display text-3xl font-semibold tracking-tight">Keep reading</h2>
            <ul className="mt-6 grid gap-4">
              {related.map((other) => (
                <li key={other.slug} className="border-2 border-cream p-4">
                  <h3 className="font-display text-xl font-semibold leading-tight">
                    <Link href={articlePath(other)} className="underline decoration-2 underline-offset-4">
                      {other.title}
                    </Link>
                  </h3>
                  <p className="mt-2 leading-relaxed">{other.description}</p>
                </li>
              ))}
            </ul>
            <Link
              href="/"
              className="mt-8 inline-flex border-2 border-cream bg-sun px-4 py-3 font-display font-semibold text-ink"
            >
              Back to the mission
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
      <JsonLd data={articleJsonLd(item)} />
    </div>
  );
}
