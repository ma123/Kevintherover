import Link from "next/link";
import type { ReactNode } from "react";

export function SiteHeader({ action }: { action?: ReactNode }) {
  return (
    <header className="border-b-2 border-ink bg-field text-cream">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="font-display text-lg font-semibold tracking-tight">
          Kevin the Rover
        </Link>
        {action ?? (
          <Link
            href="/login"
            className="border-2 border-cream px-3 py-1.5 text-sm font-semibold"
          >
            Login
          </Link>
        )}
      </div>
    </header>
  );
}
