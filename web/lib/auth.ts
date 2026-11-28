/** True when a JWT claim or user record marks an anonymous robot session. */
export function isAnonymousValue(value: unknown): boolean {
  return value === true || value === "true";
}
