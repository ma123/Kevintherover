/**
 * Pure maths behind the /tools pages. No React, no DOM, so node:test can run it.
 * Every function clamps bad input to something harmless instead of throwing,
 * because the inputs come straight from form fields.
 */

export const CROSSING_KM = 3.9;

function num(value: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/* ------------------------------------------------------------------ battery */

export type RuntimeInput = {
  capacityMah: number;
  motors: number;
  /** Average current per motor while driving, in amps. */
  currentPerMotorA: number;
  /** Nano, Bluetooth module, driver logic. */
  electronicsMa?: number;
  /** Share of the rated capacity you can really use (0–1). */
  usable?: number;
  /** Average speed while driving, km/h. */
  speedKmh: number;
};

export type RuntimeResult = {
  totalA: number;
  minutes: number;
  rangeKm: number;
  /** Range as a share of the 3.9 km crossing, 0–∞. */
  crossingShare: number;
};

export function batteryRuntime(input: RuntimeInput): RuntimeResult {
  const capacityAh = num(input.capacityMah) / 1000;
  const motors = Math.round(num(input.motors, 0, 16));
  const perMotor = num(input.currentPerMotorA, 0, 100);
  const electronics = num(input.electronicsMa ?? 60, 0, 5000) / 1000;
  const usable = num(input.usable ?? 0.8, 0, 1);
  const totalA = motors * perMotor + electronics;
  const hours = totalA > 0 ? (capacityAh * usable) / totalA : 0;
  const minutes = hours * 60;
  const rangeKm = hours * num(input.speedKmh, 0, 100);
  return { totalA, minutes, rangeKm, crossingShare: rangeKm / CROSSING_KM };
}

/* -------------------------------------------------------------------- speed */

export type WheelSpeedInput = {
  diameterMm: number;
  /** No-load rpm at the gearbox output, from the motor's listing. */
  rpm: number;
  /** Real speed under load as a share of no-load speed (0–1). */
  loadFactor?: number;
};

export type WheelSpeedResult = {
  circumferenceM: number;
  metresPerSecond: number;
  kmh: number;
  /** Minutes of pure driving for the 3.9 km crossing. */
  crossingMinutes: number;
};

export function wheelSpeed(input: WheelSpeedInput): WheelSpeedResult {
  const circumferenceM = (Math.PI * num(input.diameterMm, 0, 2000)) / 1000;
  const rpm = num(input.rpm, 0, 100000) * num(input.loadFactor ?? 0.7, 0, 1);
  const metresPerSecond = (circumferenceM * rpm) / 60;
  const kmh = metresPerSecond * 3.6;
  const crossingMinutes = metresPerSecond > 0 ? (CROSSING_KM * 1000) / metresPerSecond / 60 : Infinity;
  return { circumferenceM, metresPerSecond, kmh, crossingMinutes };
}

/* ------------------------------------------------------------------ latency */

export type BlindInput = {
  speedKmh: number;
  /** Glass-to-glass video delay, ms. */
  videoMs: number;
  /** Your reaction time, ms. */
  reactionMs?: number;
  /** Time for the stop command to reach the wheels, ms. */
  controlMs?: number;
};

export type BlindResult = {
  /** Distance driven before the picture shows the obstacle. */
  unseenM: number;
  /** Distance driven while you react. */
  reactionM: number;
  /** Distance driven while the stop travels back. */
  commandM: number;
  totalM: number;
  totalMs: number;
};

export function blindDistance(input: BlindInput): BlindResult {
  const v = num(input.speedKmh, 0, 200) / 3.6;
  const video = num(input.videoMs, 0, 60000);
  const reaction = num(input.reactionMs ?? 250, 0, 10000);
  const control = num(input.controlMs ?? 100, 0, 60000);
  const unseenM = (v * video) / 1000;
  const reactionM = (v * reaction) / 1000;
  const commandM = (v * control) / 1000;
  return {
    unseenM,
    reactionM,
    commandM,
    totalM: unseenM + reactionM + commandM,
    totalMs: video + reaction + control,
  };
}

/* ------------------------------------------------------------------ divider */

export type DividerInput = {
  rTopOhm: number;
  rBottomOhm: number;
  /** Highest pack voltage, fully charged. */
  maxPackV: number;
  /** ADC reference, mV. 5000 on a 5 V Nano. */
  refMv?: number;
};

export type DividerResult = {
  ratio: number;
  pinAtMaxMv: number;
  safe: boolean;
  /** Highest pack voltage this divider can read without clipping. */
  maxReadableV: number;
  /** Pack millivolts per ADC step. */
  mvPerStep: number;
  /** Current the divider draws from the pack at max voltage, µA. */
  drainUa: number;
  /** Multiplier for the sketch: packMv = adc * this. */
  sketchFactor: number;
};

export function voltageDivider(input: DividerInput): DividerResult {
  const top = num(input.rTopOhm, 0, 1e9);
  const bottom = num(input.rBottomOhm, 0, 1e9);
  const ref = num(input.refMv ?? 5000, 1, 100000);
  const total = top + bottom;
  const ratio = total > 0 ? bottom / total : 0;
  const maxMv = num(input.maxPackV, 0, 1000) * 1000;
  const pinAtMaxMv = maxMv * ratio;
  const maxReadableV = ratio > 0 ? ref / ratio / 1000 : 0;
  const mvPerStep = ratio > 0 ? ref / 1023 / ratio : 0;
  const drainUa = total > 0 ? (maxMv / total) * 1000 : 0;
  return {
    ratio,
    pinAtMaxMv,
    safe: ratio > 0 && pinAtMaxMv <= ref,
    maxReadableV,
    mvPerStep,
    drainUa,
    sketchFactor: mvPerStep,
  };
}

/* ------------------------------------------------- driver, fuse, and wire */

export type DriverSpec = {
  id: string;
  name: string;
  /** Continuous current per channel, A. */
  continuousA: number;
  /** Short peak per channel, A. */
  peakA: number;
  minV: number;
  maxV: number;
  /** Rough voltage lost inside the driver, V. */
  dropV: number;
  channels: number;
  note: string;
};

export const drivers: readonly DriverSpec[] = [
  {
    id: "l9110s",
    name: "L9110S",
    continuousA: 0.8,
    peakA: 1.5,
    minV: 2.5,
    maxV: 12,
    dropV: 0.8,
    channels: 2,
    note: "Tiny and cheap. Fine for small TT motors. Kevin uses two of these.",
  },
  {
    id: "drv8833",
    name: "DRV8833",
    continuousA: 1.2,
    peakA: 2,
    minV: 2.7,
    maxV: 10.8,
    dropV: 0.4,
    channels: 2,
    note: "Efficient, low voltage only. Good with 1S or 2S packs.",
  },
  {
    id: "tb6612",
    name: "TB6612FNG",
    continuousA: 1.2,
    peakA: 3.2,
    minV: 4.5,
    maxV: 13.5,
    dropV: 0.5,
    channels: 2,
    note: "The sensible upgrade from an L298N: smaller, cooler, less voltage lost.",
  },
  {
    id: "l298n",
    name: "L298N",
    continuousA: 2,
    peakA: 3,
    minV: 5,
    maxV: 35,
    dropV: 2,
    channels: 2,
    note: "Common and tough, but it burns about 2 V as heat. Remove the enable jumpers.",
  },
  {
    id: "bts7960",
    name: "BTS7960",
    continuousA: 15,
    peakA: 43,
    minV: 5.5,
    maxV: 27,
    dropV: 0.2,
    channels: 1,
    note: "One big channel per board. For heavy motors and a real outdoor chassis.",
  },
];

export type DriverCheck = {
  driver: DriverSpec;
  ok: boolean;
  /** Fine for running, but a stall is beyond the peak rating. */
  stallRisk: boolean;
  boards: number;
  reasons: string[];
};

export type DriverInput = {
  motors: number;
  /** Motors wired in parallel on one driver channel (Kevin: 1). */
  motorsPerChannel: number;
  runningA: number;
  stallA: number;
  packV: number;
};

export function checkDrivers(input: DriverInput): DriverCheck[] {
  const motors = Math.max(1, Math.round(num(input.motors, 1, 16)));
  const perChannel = Math.max(1, Math.round(num(input.motorsPerChannel, 1, 8)));
  const channelsNeeded = Math.ceil(motors / perChannel);
  const runA = num(input.runningA, 0, 200) * perChannel;
  const stallA = num(input.stallA, 0, 500) * perChannel;
  const packV = num(input.packV, 0, 100);
  return drivers.map((driver) => {
    const reasons: string[] = [];
    if (packV < driver.minV) reasons.push(`Pack below its ${driver.minV} V minimum.`);
    if (packV > driver.maxV) reasons.push(`Pack above its ${driver.maxV} V maximum.`);
    if (runA > driver.continuousA) {
      reasons.push(`Each channel runs ${runA.toFixed(2)} A, over its ${driver.continuousA} A.`);
    }
    const stallRisk = stallA > driver.peakA;
    if (stallA > driver.peakA * 2) {
      reasons.push(`A stall pulls ${stallA.toFixed(1)} A, far past its ${driver.peakA} A peak.`);
    }
    return {
      driver,
      ok: reasons.length === 0,
      stallRisk,
      boards: Math.ceil(channelsNeeded / driver.channels),
      reasons,
    };
  });
}

export const fuseSizes: readonly number[] = [1, 2, 3, 4, 5, 7.5, 10, 15, 20, 25, 30, 40];

/** Smallest standard blade fuse above the running current with 25 % headroom. */
export function fuseFor(totalRunningA: number): number {
  const target = num(totalRunningA, 0, 1000) * 1.25;
  return fuseSizes.find((size) => size >= target) ?? fuseSizes[fuseSizes.length - 1]!;
}

export type WireSize = { awg: number; mm2: number; maxA: number };

/** Conservative ratings for short runs of stranded copper in a small chassis. */
export const wireSizes: readonly WireSize[] = [
  { awg: 26, mm2: 0.13, maxA: 1 },
  { awg: 24, mm2: 0.2, maxA: 2 },
  { awg: 22, mm2: 0.33, maxA: 3 },
  { awg: 20, mm2: 0.5, maxA: 5 },
  { awg: 18, mm2: 0.82, maxA: 7 },
  { awg: 16, mm2: 1.3, maxA: 10 },
  { awg: 14, mm2: 2.1, maxA: 15 },
  { awg: 12, mm2: 3.3, maxA: 20 },
  { awg: 10, mm2: 5.3, maxA: 30 },
  { awg: 8, mm2: 8.4, maxA: 40 },
];

/** The wire has to survive the fuse's current, not just the running current. */
export function wireFor(amps: number): WireSize {
  const need = num(amps, 0, 1000);
  return wireSizes.find((wire) => wire.maxA >= need) ?? wireSizes[wireSizes.length - 1]!;
}

/* --------------------------------------------------------------------- data */

/** Bitrates from docs/protocol.md. Audio is Opus, roughly 32 kbps. */
export const videoLevels = [
  { id: "thumb", label: "Small picture (320×240, 10 fps)", kbps: 150 },
  { id: "full", label: "Sharp picture (720p, up to 1.5 Mbps)", kbps: 1500 },
] as const;

export const SECOND_CAMERA_KBPS = 250;
export const AUDIO_KBPS = 32;
export const TELEMETRY_KBPS = 2;

export type DataInput = {
  videoKbps: number;
  secondCamera: boolean;
  audio: boolean;
  minutes: number;
  /** Packet and protocol overhead, 0–1. */
  overhead?: number;
};

export type DataResult = { kbps: number; megabytes: number; perHourMb: number };

export function dataUsage(input: DataInput): DataResult {
  const kbps =
    num(input.videoKbps, 0, 100000) +
    (input.secondCamera ? SECOND_CAMERA_KBPS : 0) +
    (input.audio ? AUDIO_KBPS : 0) +
    TELEMETRY_KBPS;
  const factor = 1 + num(input.overhead ?? 0.1, 0, 1);
  const perHourMb = ((kbps * 3600) / 8 / 1000) * factor;
  const megabytes = (perHourMb * num(input.minutes, 0, 100000)) / 60;
  return { kbps, megabytes, perHourMb };
}

export const dataPlansGb: readonly number[] = [1, 2, 3, 5, 10, 20, 50, 100];

/** A plan with at least twice the estimate, because retries and tests eat data too. */
export function planFor(megabytes: number): number | null {
  const needGb = (num(megabytes) * 2) / 1000;
  return dataPlansGb.find((gb) => gb >= needGb) ?? null;
}

/* ------------------------------------------------------------- phone check */

export type PhoneInput = {
  android: number;
  camera: "fine" | "scratched" | "cracked" | "none";
  microphone: boolean;
  bluetooth: boolean;
  battery: "good" | "weak" | "swollen";
};

export type Verdict = { ok: boolean; reasons: string[] };

export function phoneCheck(input: PhoneInput): { camera: Verdict; robot: Verdict } {
  const base: string[] = [];
  if (!Number.isFinite(input.android) || input.android < 8) {
    base.push("The app needs Android 8 or newer.");
  }
  if (input.camera === "none" || input.camera === "cracked") {
    base.push("A cracked or dead camera is not a picture you can use.");
  }
  if (input.battery === "swollen") {
    base.push("A swollen battery is a fire risk. Recycle the phone, do not give it a job.");
  }
  if (!input.microphone) base.push("No microphone means no sound from the robot's side.");

  const cameraReasons = [...base];
  const robotReasons = [...base];
  if (!input.bluetooth) robotReasons.push("The robot talks to its motor board over Bluetooth.");
  if (input.battery === "weak") {
    robotReasons.push("A phone that dies at 40 % will die in the field. A camera can stay plugged in.");
  }
  // Without a microphone the camera still works, so that one is a warning, not a no.
  const hard = (reasons: string[]) =>
    reasons.filter((reason) => !reason.startsWith("No microphone")).length === 0;
  return {
    camera: { ok: hard(cameraReasons), reasons: cameraReasons },
    robot: { ok: hard(robotReasons), reasons: robotReasons },
  };
}

/* ------------------------------------------------------------------- parts */

export type Part = {
  id: string;
  name: string;
  group: "brain" | "motion" | "power" | "body";
  qty: number;
  /** Rough price per piece in euros. People overwrite it with their own. */
  eur: number;
  required: boolean;
  note: string;
};

export const defaultParts: readonly Part[] = [
  { id: "phone", name: "Old Android phone (8+)", group: "brain", qty: 1, eur: 0, required: true, note: "The one in the drawer." },
  { id: "nano", name: "Arduino Nano (clone)", group: "brain", qty: 1, eur: 6, required: true, note: "CH340 clones need a driver." },
  { id: "hm10", name: "HM-10 Bluetooth LE module", group: "brain", qty: 1, eur: 5, required: true, note: "Set to 9600 baud." },
  { id: "driver", name: "L9110S motor driver", group: "motion", qty: 2, eur: 2, required: true, note: "One board per side for four motors." },
  { id: "motors", name: "TT gearmotor (1:48)", group: "motion", qty: 4, eur: 2.5, required: true, note: "Two is enough with a caster." },
  { id: "wheels", name: "Wheels", group: "motion", qty: 4, eur: 1.5, required: true, note: "Toy car wheels are free." },
  { id: "pack", name: "Motor battery pack", group: "power", qty: 1, eur: 12, required: true, note: "Separate from the phone." },
  { id: "switch", name: "Switch for the motor pack", group: "power", qty: 1, eur: 1, required: true, note: "Somewhere you can reach." },
  { id: "fuse", name: "Inline fuse and holder", group: "power", qty: 1, eur: 3, required: true, note: "Cheapest part you will wish you had." },
  { id: "resistors", name: "Resistors (1k, 2k, 10k, 30k)", group: "power", qty: 1, eur: 1, required: false, note: "Logic divider and battery divider." },
  { id: "powerbank", name: "USB power bank for the phone", group: "power", qty: 1, eur: 15, required: false, note: "For long drives." },
  { id: "chassis", name: "Chassis (plank or printed)", group: "body", qty: 1, eur: 5, required: true, note: "A plank works. Kevin's is printed." },
  { id: "mount", name: "Phone mount or strap", group: "body", qty: 1, eur: 4, required: true, note: "Firm, with air around it." },
  { id: "wires", name: "Wires, zip ties, screws", group: "body", qty: 1, eur: 5, required: true, note: "Motor wires thicker than jumpers." },
  { id: "sim", name: "Data SIM", group: "power", qty: 1, eur: 5, required: false, note: "Only when you leave the Wi-Fi." },
];

export function partsTotal(parts: readonly Pick<Part, "qty" | "eur">[]): number {
  return parts.reduce((sum, part) => sum + num(part.qty, 0, 1000) * num(part.eur, 0, 100000), 0);
}

/* ----------------------------------------------------------------- arrival */

export type ArrivalInput = {
  drivenKm: number;
  totalKm?: number;
  /** Kilometres driven on a driving day. */
  kmPerDay: number;
  /** Driving days per week (0–7). */
  daysPerWeek: number;
  from: Date;
};

export type ArrivalResult = {
  remainingKm: number;
  drivingDays: number;
  weeks: number;
  arrival: Date | null;
};

export function arrivalEstimate(input: ArrivalInput): ArrivalResult {
  const total = num(input.totalKm ?? CROSSING_KM, 0, 10000);
  const remainingKm = Math.max(0, total - num(input.drivenKm, 0, 10000));
  const perDay = num(input.kmPerDay, 0, 1000);
  const days = num(input.daysPerWeek, 0, 7);
  if (remainingKm === 0) {
    return { remainingKm, drivingDays: 0, weeks: 0, arrival: new Date(input.from) };
  }
  if (perDay <= 0 || days <= 0) {
    return { remainingKm, drivingDays: Infinity, weeks: Infinity, arrival: null };
  }
  const drivingDays = Math.ceil(remainingKm / perDay);
  const weeks = drivingDays / days;
  const arrival = new Date(input.from.getTime() + Math.ceil(weeks * 7) * 24 * 60 * 60 * 1000);
  return { remainingKm, drivingDays, weeks, arrival };
}

/* ----------------------------------------------------------------- guesses */

/** Guesses are tenths of a kilometre, 0.0 to 3.9. */
export function parseGuessKm(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(n)) return null;
  const tenths = Math.round(n * 10);
  if (Math.abs(n * 10 - tenths) > 1e-6) return null;
  if (tenths < 0 || tenths > CROSSING_KM * 10) return null;
  return tenths / 10;
}

/** Counts per half-kilometre bucket: 0–0.4, 0.5–0.9, … 3.5–3.9. */
export function guessBuckets(guesses: readonly number[]): { from: number; to: number; count: number }[] {
  const buckets = Array.from({ length: 8 }, (_, index) => ({
    from: index * 0.5,
    to: index * 0.5 + 0.4,
    count: 0,
  }));
  for (const guess of guesses) {
    const km = parseGuessKm(guess);
    if (km === null) continue;
    const index = Math.min(7, Math.floor((km * 10) / 5));
    buckets[index]!.count += 1;
  }
  return buckets;
}

/* ------------------------------------------------------------ configurator */

export type MotorSpec = {
  id: string;
  name: string;
  rpm: number;
  runningA: number;
  stallA: number;
  ratedV: number;
  eur: number;
};

export const motorSpecs: readonly MotorSpec[] = [
  { id: "tt", name: "TT gearmotor 1:48 (yellow)", rpm: 200, runningA: 0.25, stallA: 1.5, ratedV: 6, eur: 2.5 },
  { id: "n20", name: "N20 micro gearmotor 1:100", rpm: 300, runningA: 0.1, stallA: 0.8, ratedV: 6, eur: 4 },
  { id: "ga25", name: "25GA gearmotor 12 V", rpm: 130, runningA: 0.4, stallA: 2.5, ratedV: 12, eur: 9 },
  { id: "ga37", name: "37GA gearmotor 12 V", rpm: 110, runningA: 0.6, stallA: 5, ratedV: 12, eur: 15 },
];

export type PackSpec = { id: string; name: string; volts: number; mah: number; eur: number };

export const packSpecs: readonly PackSpec[] = [
  { id: "aa4", name: "4× AA NiMH", volts: 4.8, mah: 2000, eur: 10 },
  { id: "li2s", name: "2S Li-ion (2× 18650)", volts: 7.4, mah: 2500, eur: 12 },
  { id: "lipo2s", name: "2S LiPo 2200 mAh", volts: 7.4, mah: 2200, eur: 15 },
  { id: "li3s", name: "3S Li-ion (3× 18650)", volts: 11.1, mah: 2500, eur: 18 },
];

export type WheelSpec = { id: string; name: string; diameterMm: number; eur: number };

export const wheelSpecs: readonly WheelSpec[] = [
  { id: "toy", name: "Toy car wheels", diameterMm: 45, eur: 0 },
  { id: "tt65", name: "65 mm TT wheels", diameterMm: 65, eur: 1.5 },
  { id: "rc85", name: "85 mm rubber wheels", diameterMm: 85, eur: 3 },
  { id: "rc130", name: "130 mm off-road wheels", diameterMm: 130, eur: 6 },
];

export type BuildInput = {
  motorId: string;
  packId: string;
  wheelId: string;
  driverId: string;
  motors: 2 | 4;
};

export type BuildResult = {
  motor: MotorSpec;
  pack: PackSpec;
  wheel: WheelSpec;
  driver: DriverSpec;
  /** Voltage the motors see after the driver's loss. */
  motorV: number;
  kmh: number;
  minutes: number;
  rangeKm: number;
  canCross: boolean;
  driverCheck: DriverCheck;
  fuseA: number;
  eur: number;
  warnings: string[];
};

function pick<T extends { id: string }>(list: readonly T[], id: string): T {
  return list.find((item) => item.id === id) ?? list[0]!;
}

export function evaluateBuild(input: BuildInput): BuildResult {
  const motor = pick(motorSpecs, input.motorId);
  const pack = pick(packSpecs, input.packId);
  const wheel = pick(wheelSpecs, input.wheelId);
  const driver = pick(drivers, input.driverId);
  const motors = input.motors === 2 ? 2 : 4;
  const motorV = Math.max(0, pack.volts - driver.dropV);
  // DC motor speed scales roughly with voltage; never past 130 % of rated, where they cook.
  const voltShare = Math.min(1.3, motorV / motor.ratedV);
  const speed = wheelSpeed({ diameterMm: wheel.diameterMm, rpm: motor.rpm * voltShare, loadFactor: 0.7 });
  // Four wheels that skid-steer pull more than two on a caster.
  const perMotorA = motor.runningA * Math.max(0.3, voltShare) * (motors === 4 ? 1.2 : 1);
  const runtime = batteryRuntime({
    capacityMah: pack.mah,
    motors,
    currentPerMotorA: perMotorA,
    speedKmh: speed.kmh,
  });
  const check = checkDrivers({
    motors,
    motorsPerChannel: 1,
    runningA: perMotorA,
    stallA: motor.stallA * Math.max(0.3, voltShare),
    packV: pack.volts,
  }).find((item) => item.driver.id === driver.id)!;

  const warnings: string[] = [...check.reasons];
  if (check.stallRisk && !check.reasons.some((line) => line.startsWith("A stall"))) warnings.push("A stall pulls more than the driver's peak. Let go fast when it sticks.");
  if (voltShare > 1.15) warnings.push("The motors get well above their rated voltage. They will run hot.");
  if (voltShare < 0.6) warnings.push("The motors get much less than their rated voltage. Expect a crawl.");
  if (wheel.diameterMm < 60) warnings.push("Wheels this small are for floors, not fields.");
  if (motor.id === "n20") warnings.push("N20 motors are tiny. A phone plus a pack is a heavy load for them.");

  const eur =
    motor.eur * motors +
    wheel.eur * motors +
    pack.eur +
    driverPrice(driver.id) * check.boards +
    partsTotal(defaultParts.filter((part) => ["nano", "hm10", "switch", "fuse", "chassis", "mount", "wires"].includes(part.id)));

  return {
    motor,
    pack,
    wheel,
    driver,
    motorV,
    kmh: speed.kmh,
    minutes: runtime.minutes,
    rangeKm: runtime.rangeKm,
    canCross: runtime.rangeKm >= CROSSING_KM,
    driverCheck: check,
    fuseA: fuseFor(runtime.totalA),
    eur,
    warnings,
  };
}

const driverPrices: Record<string, number> = {
  l9110s: 2,
  drv8833: 3,
  tb6612: 5,
  l298n: 4,
  bts7960: 9,
};

function driverPrice(id: string): number {
  return driverPrices[id] ?? 5;
}
