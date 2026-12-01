"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const fieldClass =
  "w-full border-2 border-ink bg-cream px-3 py-3 text-base text-ink";
const buttonClass =
  "inline-flex w-full items-center justify-center border-2 border-ink bg-sun px-4 py-3 font-display text-base font-semibold text-ink hover:bg-ink hover:text-cream disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-sun disabled:hover:text-ink";

/** Tells the server about the attempt (it posts to Discord). Fire and forget: never blocks sign-in. */
function reportAttempt(method: "email" | "google", email?: string) {
  try {
    void fetch("/api/login-attempt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ method, email }),
      // Google sign-in leaves the page right away; keepalive lets the request finish.
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // An alert is never worth a failed sign-in.
  }
}

export function LoginForm({ notice }: { notice: string | null }) {
  const [message, setMessage] = useState<string | null>(notice);
  const [pending, setPending] = useState<"email" | "google" | null>(null);

  async function sendLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    setPending("email");
    setMessage(null);
    reportAttempt("email", email);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          shouldCreateUser: true,
        },
      });
      if (error) {
        console.error("magic link failed", error);
        setMessage("I could not send the link. Check the email and try again.");
        return;
      }
      setMessage(
        "Check your inbox. The link is the key. Open it in this same browser.",
      );
    } catch (error) {
      console.error("magic link failed", error);
      setMessage("I could not send the link. Try again in a minute.");
    } finally {
      setPending(null);
    }
  }

  async function signInWithGoogle() {
    setPending("google");
    setMessage(null);
    reportAttempt("google");
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error || !data.url) {
        console.error("google sign-in failed", error);
        setMessage("Google sign-in didn't start. Try the magic link.");
        setPending(null);
      }
    } catch (error) {
      console.error("google sign-in failed", error);
      setMessage("Google sign-in didn't start. Try the magic link.");
      setPending(null);
    }
  }

  return (
    <div className="border-2 border-ink bg-cream p-5 sm:p-8">
      <h1 className="font-display text-4xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-3 text-lg leading-relaxed">
        Magic link. No password. I email you a door.
      </p>
      <form onSubmit={sendLink} className="mt-6 space-y-3">
        <label htmlFor="email" className="block text-sm font-semibold">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className={fieldClass}
        />
        <button type="submit" className={buttonClass} disabled={pending !== null}>
          {pending === "email" ? "Sending..." : "Email me a link"}
        </button>
      </form>
      <button
        type="button"
        onClick={signInWithGoogle}
        disabled={pending !== null}
        className="mt-3 inline-flex w-full items-center justify-center border-2 border-ink bg-cream px-4 py-3 font-display text-base font-semibold text-ink hover:bg-ink hover:text-cream disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending === "google" ? "Opening Google..." : "Sign in with Google"}
      </button>
      {message ? (
        <p className="mt-4" role="status">
          {message}
        </p>
      ) : null}
    </div>
  );
}
