import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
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
      title: item.title,
      description: item.description,
      url: articlePath(item),
      siteName,
    },
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = articleBySlug(slug);
  if (!item) notFound();
  const related = relatedArticles(item);
  const calculators = toolsForArticle(item.slug);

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
          <div className="mt-8 space-y-4 text-lg leading-relaxed">
            {item.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          {calculators.length ? (
            <aside className="mt-10 border-2 border-ink bg-sun p-5">
              <p className="font-display text-lg font-semibold">Work it out for your build</p>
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
