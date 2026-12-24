import Link from "@/shared/navigation/Link";
import { contactEmail } from "@/lib/site";
import { socials } from "@/lib/social";

export function SiteFooter() {
  return (
    <footer className="border-t-2 border-ink bg-ink text-cream">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-10 sm:flex-row sm:justify-between">
        <div className="max-w-sm">
          <p className="font-display text-lg font-semibold">Kevin the Rover</p>
          <p className="mt-2 text-sm text-cream/75">
            An old phone on wheels, built in a Slovak village. Open-core: the code opens
            after the mission.
          </p>
          <p className="mt-3 text-xs text-cream/60">© {new Date().getFullYear()} Kevin the Rover</p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-2 text-sm">
          <Link href="/articles" className="hover:underline">
            Articles
          </Link>
          <Link href="/tools" className="hover:underline">
            Tools
          </Link>
          {socials.map((link) => (
            <a
              key={link.name}
              href={link.href}
              target="_blank"
              rel="noreferrer noopener"
              className="hover:underline"
            >
              {link.name}
            </a>
          ))}
          <Link href="/privacy" className="hover:underline">
            Privacy
          </Link>
          <Link href="/terms" className="hover:underline">
            Terms
          </Link>
          <a href={`mailto:${contactEmail}`} className="col-span-2 hover:underline">
            {contactEmail}
          </a>
        </nav>
      </div>
    </footer>
  );
}
