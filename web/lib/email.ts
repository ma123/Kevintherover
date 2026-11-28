const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Trim and accept an address the waitlist check constraint will store. */
export function normalizeEmail(input: string): string | null {
  const email = input.trim();
  if (email.length < 3 || email.length > 254) return null;
  if (!EMAIL.test(email)) return null;
  return email;
}
