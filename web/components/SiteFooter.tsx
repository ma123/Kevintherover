import Link from "next/link";
import { aspects } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t-2 border-ink bg-ink text-cream">
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-display text-lg">Kevin the Rover</p>
          <p className="mt-1">Open-core. Code coming after the mission.</p>
        </div>
        <nav aria-label="What Kevin is" className="flex flex-col gap-1 text-sm font-semibold">
          {aspects.map((aspect) => (
            <Link key={aspect.path} href={aspect.path}>
              {aspect.heading}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
