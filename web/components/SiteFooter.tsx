import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t-2 border-ink bg-ink text-cream">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-8 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-display text-lg">Kevin the Rover</p>
        <div className="flex flex-col gap-1 text-sm sm:items-end">
          <Link href="/articles" className="font-semibold">
            Articles
          </Link>
          <p>Open-core. Code coming after the mission.</p>
        </div>
      </div>
    </footer>
  );
}
