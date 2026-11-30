"use client";

import { useState } from "react";
import { waitlistCode, waitlistMessages } from "@/lib/waitlist";

const fieldClass =
  "w-full border-2 border-ink bg-cream px-3 py-3 text-base text-ink";
const buttonClass =
  "inline-flex items-center justify-center border-2 border-ink bg-sun px-4 py-3 font-display text-base font-semibold text-ink hover:bg-ink hover:text-cream disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-sun disabled:hover:text-ink";

export function WaitlistForm() {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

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
      id="waitlist"
      action="/api/waitlist"
      method="post"
      onSubmit={onSubmit}
      className="relative scroll-mt-6 border-2 border-ink bg-cream p-5 sm:p-8"
    >
      <h2 className="font-display text-3xl font-semibold tracking-tight">
        Follow the mission
      </h2>
      <p className="mt-3 max-w-xl text-lg leading-relaxed">
        Leave an email. I&apos;ll send one note to confirm. After that I don&apos;t
        write often. When the date is real, you&apos;ll hear it from me.
      </p>
      <div className="absolute -left-[9999px] h-0 overflow-hidden" aria-hidden="true">
        <label htmlFor="company">Company</label>
        <input
          id="company"
          name="company"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>
      <div className="mt-6 flex flex-col gap-3 sm:max-w-xl sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="mb-2 block text-sm font-semibold" htmlFor="email">
            Email
          </label>
          <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className={fieldClass}
        />
        </div>
        <button type="submit" className={buttonClass} disabled={pending}>
          {pending ? "Sending the note..." : "Count me in"}
        </button>
      </div>
      <p className="mt-4 max-w-xl text-sm leading-relaxed">
        By sending this, you ask for mission notes by email. You can unsubscribe
        any time.
      </p>
      {message ? (
        <p className="mt-4 text-base" role="status">
          {message}
        </p>
      ) : null}
    </form>
  );
}
