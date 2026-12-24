import type { Metadata } from "next";
import Link from "@/shared/navigation/Link";
import { Kevin } from "@/components/Kevin";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { readAlertSender } from "@/lib/motion-alert";
import { readConfirmToken } from "@/lib/newsletter";

export const metadata: Metadata = {
  title: "Confirm the mission notes",
  robots: { index: false, follow: false },
};

/** The address in a valid link, read on the server when the page is asked for. */
function emailFromLink(token: string): string | null {
  const sender = readAlertSender();
  return sender && token ? readConfirmToken(token, Date.now(), sender.apiKey) : null;
}

/**
 * Where the confirmation e-mail's link lands. It only shows a button: the click, not
 * the visit, confirms, because mail scanners open every link in an e-mail.
 */
export default async function ConfirmNewsletterPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const raw = (await searchParams).token;
  const token = typeof raw === "string" ? raw : "";
  const email = emailFromLink(token);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="main" className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 py-16">
        <Kevin decorative className="mb-6 w-28" />
        {email ? (
          <>
            <h1 className="font-display text-4xl font-semibold">One click and you&apos;re in.</h1>
            <p className="mt-3 text-lg">
              Mission notes for <strong className="break-all">{email}</strong>. A few e-mails a year, when there is
              real news.
            </p>
            <form method="post" action="/api/waitlist/confirm" className="mt-6">
              <input type="hidden" name="token" value={token} />
              <button
                type="submit"
                className="min-h-11 border-2 border-ink bg-sun px-4 py-3 font-display font-semibold hover:shadow-[4px_4px_0_var(--color-ink)]"
              >
                Confirm the mission notes
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="font-display text-4xl font-semibold">That link has run out.</h1>
            <p className="mt-3 text-lg">
              It expired or got cut on the way. Leave your email on the front page again, and I&apos;ll send a fresh one.
            </p>
            <Link
              href="/#waitlist"
              className="mt-6 inline-flex w-fit border-2 border-ink bg-sun px-4 py-3 font-display font-semibold"
            >
              Back to the field
            </Link>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
