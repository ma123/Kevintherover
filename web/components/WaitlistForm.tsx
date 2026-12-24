"use client";

import Link from "@/shared/navigation/Link";
import { useId, useState } from "react";
import { waitlistCode, waitlistMessages } from "@/lib/waitlist";

const fieldClass =
  "h-12 w-full min-w-0 border-2 border-ink bg-cream px-3 text-base text-ink";
const buttonClass =
  "inline-flex h-12 items-center justify-center whitespace-nowrap border-2 border-ink px-5 font-display text-base font-semibold disabled:cursor-not-allowed disabled:opacity-60";

/**
 * The newsletter signup. `compact` is the short hero version; the full one
 * carries the heading and is the #waitlist anchor. Ids come from useId so
 * both can sit on one page.
 */
export function WaitlistForm({ compact = false }: { compact?: boolean }) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const id = useId();
  const emailId = `${id}-email`;
  const companyId = `${id}-company`;
  const noteId = `${id}-note`;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({
          email: String(data.get("email") ?? ""),
          company: String(data.get("company") ?? ""),
        }),
      });
      const body = (await response.json()) as { message?: unknown };
      if (typeof body.message === "string" && body.message) {
        setMessage(body.message);
      } else {
        const code = waitlistCode(response.ok ? "ok" : "down");
        setMessage(code ? waitlistMessages[code] : waitlistMessages.down);
      }
      if (response.ok) form.reset();
    } catch (error) {
      console.error("waitlist submit failed", error);
      setMessage(waitlistMessages.down);
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      id={compact ? undefined : "waitlist"}
      action="/api/waitlist"
      method="post"
      onSubmit={onSubmit}
      className={compact ? "relative max-w-xl" : "relative scroll-mt-20"}
    >
      {compact ? null : (
        <>
          <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
            Follow the mission
          </h2>
          <p className="mt-3 max-w-xl text-lg leading-relaxed">
            Leave an email. I&apos;ll send one note to confirm. After that I don&apos;t
            write often. When the crossing date is real, you&apos;ll hear it from me first.
          </p>
        </>
      )}
      <div className="absolute -left-[9999px] h-0 overflow-hidden" aria-hidden="true">
        <label htmlFor={companyId}>Company</label>
        <input id={companyId} name="company" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <label
        className={`block text-sm font-semibold ${compact ? "" : "mt-6"}`}
        htmlFor={emailId}
      >
        {compact ? "Get one email when the crossing date is real" : "Email"}
      </label>
      <div className="mt-2 flex flex-col gap-3 sm:max-w-xl sm:flex-row">
        <input
          id={emailId}
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          aria-describedby={noteId}
          className={fieldClass}
        />
        <button
          type="submit"
          className={`${buttonClass} ${
            compact
              ? "bg-sun text-ink hover:bg-ink hover:text-cream"
              : "bg-ink text-cream hover:bg-cream hover:text-ink"
          }`}
          disabled={pending}
        >
          {pending ? "Sending…" : "Count me in"}
        </button>
      </div>
      <p id={noteId} className="mt-3 max-w-xl text-sm leading-relaxed text-ink/80">
        Mission news only, a few emails a year. Unsubscribe in one click. How the
        address is handled: <Link href="/privacy" className="underline underline-offset-2">privacy</Link>.
      </p>
      {message ? (
        <p className="mt-3 border-2 border-ink bg-mint px-3 py-2 text-base" role="status">
          {message}
        </p>
      ) : null}
    </form>
  );
}
