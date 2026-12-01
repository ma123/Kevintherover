export const loginErrors = {
  auth: "That link didn't work. Ask for a new one.",
  robot:
    "That session belongs to a robot. Sign in with your email to open mission control.",
  config: "Sign-in isn't plugged in yet.",
  session: "Your session ended. Sign in again.",
  busy: "Sign-in is busy right now. Wait a minute and try again.",
} as const;

export type LoginErrorCode = keyof typeof loginErrors;

export function loginError(value: string | null): LoginErrorCode | null {
  if (value && Object.prototype.hasOwnProperty.call(loginErrors, value)) {
    return value as LoginErrorCode;
  }
  return null;
}
