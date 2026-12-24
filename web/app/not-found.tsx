import Link from "@/shared/navigation/Link";
import { Kevin } from "@/components/Kevin";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="main" className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 py-16">
        <Kevin decorative className="mb-6 w-28" />
        <h1 className="font-display text-4xl font-semibold">I rolled past that page.</h1>
        <p className="mt-3 text-lg">It isn&apos;t on the map.</p>
        <Link
          href="/"
          className="mt-6 inline-flex w-fit border-2 border-ink bg-sun px-4 py-3 font-display font-semibold"
        >
          Back to the field
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
