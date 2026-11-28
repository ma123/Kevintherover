import Link from "next/link";
import type { ReactNode } from "react";
import { aspects } from "@/lib/site";

export function SiteHeader({
  action,
  wide = false,
}: {
  action?: ReactNode;
  wide?: boolean;
}) {
  const brand = (
    <Link href="/" className="whitespace-nowrap font-display text-lg font-semibold tracking-tight">
      Kevin the Rover
    </Link>
  );
  function loginLink() {
    return (
      <Link href="/login" className="border-2 border-cream px-3 py-1.5 text-sm font-semibold">
        Login
      </Link>
    );
  }

  return (
    <header className="sticky top-0 z-20 border-b-2 border-ink bg-field text-cream">
      <div className={`px-4 py-3 ${wide ? "" : "mx-auto max-w-5xl"}`}>
        {action ? (
          <div className="flex items-center justify-between gap-4">
            {brand}
            {action}
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center justify-between gap-4">
              {brand}
              <span className="sm:hidden">{loginLink()}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <nav aria-label="What Kevin is" className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
                {aspects.map((aspect) => (
                  <Link key={aspect.path} href={aspect.path}>
                    {aspect.nav}
                  </Link>
                ))}
              </nav>
              <span className="hidden sm:inline-flex">{loginLink()}</span>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
