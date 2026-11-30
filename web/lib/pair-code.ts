const PAIR_CODE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

export function normalizePairCode(input: string): string | null {
  const code = input.replace(/[\s-]+/g, "").toUpperCase();
  return PAIR_CODE.test(code) ? code : null;
}

const ROBOT_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizeRobotId(input: string): string | null {
  const id = input.trim().toLowerCase();
  return ROBOT_ID.test(id) ? id : null;
}

/** Map a claim_robot exception to a sentence an operator can act on. */
export function claimErrorMessage(raw: string): string {
  const message = raw.toLowerCase();
  if (message.includes("expired")) {
    return "That code expired. Ask the phone for a new one.";
  }
  if (message.includes("already paired")) {
    return "That robot already has an operator.";
  }
  if (message.includes("anonymous")) {
    return "Robot sessions cannot claim a robot. Sign in with email.";
  }
  if (message.includes("invalid pairing")) {
    return "That code does not match a robot. Check the phone and try again.";
  }
  if (message.includes("not authenticated")) {
    return "Sign in to claim a robot.";
  }
  return "I could not pair that robot. Try the code again.";
}
