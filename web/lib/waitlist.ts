export const waitlistMessages = {
  ok: "Hi. I'm Kevin. I wrote your email down. I'll wave when I leave the village.",
  already: "You're already on the list. I'll still wave.",
  slow: "Easy. I can only take a few notes at a time. Try again in a little while.",
  invalid: "That doesn't look like an email address.",
  down: "I couldn't write that down. Try again in a minute.",
  offline: "The waitlist isn't plugged in yet.",
  rejected: "That request didn't come from this site.",
} as const;

export type WaitlistCode = keyof typeof waitlistMessages;

export function waitlistCode(value: string | null): WaitlistCode | null {
  if (value && Object.prototype.hasOwnProperty.call(waitlistMessages, value)) {
    return value as WaitlistCode;
  }
  return null;
}
