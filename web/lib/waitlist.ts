export const waitlistMessages = {
  ok: "Check your inbox. I sent a short note. Open it, and I'll know you want the updates.",
  confirmed: "You're in. I'll write when the date is real.",
  already: "You're already on the list. I'll still wave.",
  slow: "Easy. I can only take a few notes at a time. Try again in a little while.",
  invalid: "That doesn't look like an email address.",
  down: "I couldn't send that note. Try again in a minute.",
  offline: "The list isn't plugged in yet.",
  rejected: "That request didn't come from this site.",
  expired: "That link has expired or got cut. Leave your email again and I'll send a fresh one.",
} as const;

export type WaitlistCode = keyof typeof waitlistMessages;

export function waitlistCode(value: string | null): WaitlistCode | null {
  if (value && Object.prototype.hasOwnProperty.call(waitlistMessages, value)) {
    return value as WaitlistCode;
  }
  return null;
}
