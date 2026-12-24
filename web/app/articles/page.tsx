import type { Metadata } from "next";
import Link from "@/shared/navigation/Link";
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
  title: "Guides: old phone cameras and phone robots",
  description:
    "In-depth guides to turning an old Android phone into a private security camera, and the same phone into a remote-controlled robot. From Kevin the Rover's build.",
  alternates: { canonical: "/articles" },
  openGraph: {
    title: "Guides: old phone cameras and phone robots",
    description:
      "In-depth guides to turning an old Android phone into a private security camera, and the same phone into a remote-controlled robot. From Kevin the Rover's build.",
    url: "/articles",
    siteName,
  },
};

export default function ArticlesPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 md:py-16">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-field">
          Under the trip
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
          Guides
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed">
          The mission stays on the front page: one village to the next. These guides are the
          platform underneath that trip, written from building it. A phone you can leave as a
          camera. The same phone, if you give it wheels.
        </p>
        <nav aria-label="Article topics" className="mt-8 flex flex-wrap gap-2">
          {clusterOrder.map((cluster) => (
            <a
              key={cluster}
              href={`#cluster-${cluster}`}
              className="inline-flex min-h-11 items-center gap-2 border-2 border-ink bg-white/60 px-3 text-sm font-semibold hover:bg-ink hover:text-cream"
            >
              {clusterCopy[cluster].label}
              <span className="text-xs font-normal opacity-75">{articlesInCluster(cluster).length}</span>
            </a>
          ))}
        </nav>
        <div className="mt-12 space-y-12">
          {clusterOrder.map((cluster) => {
            const copy = clusterCopy[cluster];
            const items = articlesInCluster(cluster);
            return (
              <section key={cluster} aria-labelledby={`cluster-${cluster}`} >
                <h2
                  id={`cluster-${cluster}`}
                  className="scroll-mt-20 font-display text-3xl font-semibold tracking-tight"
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
