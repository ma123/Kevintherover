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
          <div className="flex items-center gap-4">
            <Link href="/articles" className="text-sm font-semibold">
              Articles
            </Link>
            <Link href="/login" className="border-2 border-cream px-3 py-1.5 text-sm font-semibold">
              Login
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
