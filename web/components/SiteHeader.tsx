import Link from "next/link";
import type { ReactNode } from "react";

export function SiteHeader({
  action,
  wide = false,
}: {
  action?: ReactNode;
  wide?: boolean;
}) {
  return (
    <header className="sticky top-0 z-20 border-b-2 border-ink bg-field text-cream">
      <div
        className={`flex items-center justify-between gap-4 px-4 py-3 ${wide ? "" : "mx-auto max-w-5xl"}`}
      >
        <Link href="/" className="whitespace-nowrap font-display text-lg font-semibold tracking-tight">
          Kevin the Rover
        </Link>
        {action ?? (
          <nav aria-label="Main" className="flex items-center gap-3 sm:gap-5">
            <Link href="/#timeline" className="hidden text-sm font-semibold sm:inline">
              Timeline
            </Link>
            <Link href="/articles" className="text-sm font-semibold">
              Articles
            </Link>
            <Link
              href="/#waitlist"
              className="border-2 border-ink bg-sun px-3 py-1.5 text-sm font-semibold text-ink hover:bg-cream"
            >
              Follow
            </Link>
            <Link href="/login" className="text-xs font-semibold text-cream/80 hover:text-cream">
              <span className="sm:hidden">Login</span>
              <span className="hidden sm:inline">Operator login</span>
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
