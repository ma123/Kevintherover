import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  articlePath,
  articlesInCluster,
  clusterCopy,
  clusterOrder,
} from "@/lib/articles";
import { siteName } from "@/lib/site";

export const metadata: Metadata = {
  title: "Articles",
  description:
    "Notes on the platform under the trip: an old Android phone as a security camera, and the same phone as a mobile robot.",
  alternates: { canonical: "/articles" },
  openGraph: {
    title: "Articles",
    description:
      "Notes on the platform under the trip: an old Android phone as a security camera, and the same phone as a mobile robot.",
    url: "/articles",
    siteName,
  },
};

export default function ArticlesPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 md:py-16">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-field">
          Under the trip
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
          Articles
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed">
          The mission stays on the front page: one village to the next. These notes are the
          platform underneath that trip. A phone you can leave as a camera. The same phone, if
          you give it wheels.
        </p>
        <div className="mt-12 space-y-12">
          {clusterOrder.map((cluster) => {
            const copy = clusterCopy[cluster];
            const items = articlesInCluster(cluster);
            return (
              <section key={cluster} aria-labelledby={`cluster-${cluster}`}>
                <h2
                  id={`cluster-${cluster}`}
                  className="font-display text-3xl font-semibold tracking-tight"
                >
                  {copy.label}
                </h2>
                <p className="mt-2 max-w-2xl text-lg">{copy.dek}</p>
                <ul className="mt-6 grid gap-3">
                  {items.map((item) => (
                    <li key={item.slug} className="border-2 border-ink">
                      <Link href={articlePath(item)} className="block px-4 py-4 hover:bg-ink hover:text-cream">
                        <span className="block font-display text-xl font-semibold leading-tight">
                          {item.title}
                        </span>
                        <span className="mt-2 block text-sm leading-relaxed">{item.description}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
