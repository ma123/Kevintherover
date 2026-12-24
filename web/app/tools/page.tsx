import type { Metadata } from "next";
import Link from "@/shared/navigation/Link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { siteName } from "@/lib/site";
import { toolGroups, toolPath, tools, type ToolGroup } from "@/lib/tools";

const title = "Robot calculators and tools";
const description =
  "Free calculators for a small robot: battery range, speed, turning, slopes, gear ratios, tipping, encoders, latency, regulators, battery packs, 3D prints, and solar.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/tools" },
  openGraph: { title, description, url: "/tools", siteName },
};

const order: ToolGroup[] = ["build", "mission"];

export default function ToolsPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        <section className="mx-auto max-w-5xl px-4 py-12 md:py-16">
          <p className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-field">Tools</p>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.05] tracking-tight md:text-5xl">
            Calculators for building, and for the crossing
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed">
            The numbers Kevin&apos;s build keeps running into, as small tools. They work in your browser and
            send nothing anywhere, except the breakdown guess, which is the point of it.
          </p>
          {order.map((group) => (
            <div key={group} className="mt-12">
              <h2 className="font-display text-3xl font-semibold tracking-tight">{toolGroups[group].label}</h2>
              <p className="mt-2 max-w-2xl">{toolGroups[group].dek}</p>
              <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {tools
                  .filter((tool) => tool.group === group)
                  .map((tool) => (
                    <li key={tool.slug}>
                      <Link
                        href={toolPath(tool)}
                        className="flex h-full flex-col border-2 border-ink bg-white/60 p-5 hover:bg-ink hover:text-cream"
                      >
                        <span className="font-display text-xl font-semibold">{tool.name}</span>
                        <span className="mt-2 text-sm leading-relaxed">{tool.description}</span>
                        <span className="mt-auto pt-4 text-sm font-semibold">Open →</span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
