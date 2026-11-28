/** Tank mix and operator input. Positive throttle is forward. Positive steer is right. */

export type Stick = { x: number; y: number };

export type DriveCommandValue = { l: number; r: number };

export type DriveInput = {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
  boost: boolean;
  stick: Stick | null;
  limitPct: number;
  suppressed: boolean;
};

export type PadSnapshot = {
  axes: readonly number[];
  buttons: readonly { pressed: boolean }[];
};

const DEADZONE = 0.12;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function mixTank(throttle: number, steer: number, scale: number): DriveCommandValue {
  const l = Math.round(clamp(throttle + steer, -1, 1) * scale * 100);
  const r = Math.round(clamp(throttle - steer, -1, 1) * scale * 100);
  return { l, r };
}

export function commandFromInput(input: DriveInput): DriveCommandValue | "stop" {
  if (input.suppressed) return "stop";

  let throttle = 0;
  let steer = 0;
  const stick = input.stick;
  if (stick && Math.hypot(stick.x, stick.y) >= DEADZONE) {
    throttle = clamp(stick.y, -1, 1);
    steer = clamp(stick.x, -1, 1);
  } else {
    throttle = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
    steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (throttle === 0 && steer === 0) return "stop";
  }

  const scale = (input.boost ? 100 : clamp(input.limitPct, 0, 100)) / 100;
  const mixed = mixTank(throttle, steer, scale);
  if (mixed.l === 0 && mixed.r === 0) return "stop";
  return mixed;
}

export function stickFromPad(pad: PadSnapshot): { stick: Stick | null; stop: boolean } {
  const stop = Boolean(pad.buttons[0]?.pressed);
  const x = pad.axes[0] ?? 0;
  const y = -(pad.axes[1] ?? 0);
  if (!Number.isFinite(x) || !Number.isFinite(y) || Math.hypot(x, y) < DEADZONE) {
    return { stick: null, stop };
  }
  return { stick: { x: clamp(x, -1, 1), y: clamp(y, -1, 1) }, stop };
}

/** 1s, 2s, 4s, 8s, then 15s. */
export function nextBackoffMs(attempt: number): number {
  const step = Math.min(Math.max(Math.floor(attempt), 0), 4);
  return Math.min(1000 * 2 ** step, 15_000);
}
