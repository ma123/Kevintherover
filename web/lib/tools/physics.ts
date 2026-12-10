/**
 * The maths behind the second set of builder tools: turning, slopes, gears,
 * tipping, obstacles, encoders, latency, regulators, battery packs, 3D prints,
 * and solar. Pure functions, no React, so node:test can run them. Bad input is
 * clamped to something harmless instead of throwing, because it comes straight
 * from form fields.
 */

import { CROSSING_KM } from "./calc.ts";

export const G = 9.81;

function num(value: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

const deg = (radians: number) => (radians * 180) / Math.PI;
const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** Slope in percent (rise per 100 of run) to degrees, and back. */
export function slopeDeg(percent: number): number {
  return deg(Math.atan(num(percent, 0, 10000) / 100));
}
export function slopePct(degrees: number): number {
  return Math.tan(rad(num(degrees, 0, 89.9))) * 100;
}

/* ------------------------------------------------------------------ terrain */

export type TerrainId = "floor" | "carpet" | "gravel" | "dry-grass" | "wet-grass" | "mud";

/** Rolling resistance and grip, rough figures for small rubber wheels. */
export const terrains: readonly { id: TerrainId; name: string; rolling: number; grip: number }[] = [
  { id: "floor", name: "Smooth floor", rolling: 0.02, grip: 0.6 },
  { id: "carpet", name: "Carpet", rolling: 0.06, grip: 0.7 },
  { id: "gravel", name: "Gravel road", rolling: 0.08, grip: 0.55 },
  { id: "dry-grass", name: "Dry short grass", rolling: 0.12, grip: 0.55 },
  { id: "wet-grass", name: "Wet grass", rolling: 0.15, grip: 0.35 },
  { id: "mud", name: "Mud", rolling: 0.25, grip: 0.3 },
];

export function terrainById(id: TerrainId) {
  return terrains.find((item) => item.id === id) ?? terrains[0]!;
}

/* -------------------------------------------------------------- turn radius */

export type ChassisId = "caster" | "skid-floor" | "skid-grass";

/**
 * How much wider a chassis behaves than its track when it turns. Two wheels and a
 * caster turn on the geometry. Four wheels skid sideways, so they need more.
 */
export const chassisTypes: readonly { id: ChassisId; name: string; factor: number }[] = [
  { id: "caster", name: "2 wheels + caster", factor: 1 },
  { id: "skid-floor", name: "4-wheel skid steer, floor", factor: 1.4 },
  { id: "skid-grass", name: "4-wheel skid steer, grass", factor: 1.8 },
];

export type TurnInput = {
  /** Distance between the left and right wheel centres. */
  trackMm: number;
  /** Full-power speed of one side, cm/s. */
  topSpeedCms: number;
  /** Left and right power, −100 to 100 %. */
  leftPct: number;
  rightPct: number;
  /** Effective track factor, 1 for a caster chassis. */
  slipFactor?: number;
};

export type TurnResult = {
  /** Forward speed of the centre, cm/s. */
  speedCms: number;
  /** Turn rate, degrees per second. Positive is to the left. */
  degPerSecond: number;
  /** Radius of the centre's path, cm. Infinity when driving straight, 0 on the spot. */
  radiusCm: number;
  /** Seconds for a full circle. Infinity when not turning. */
  fullTurnSeconds: number;
  kind: "straight" | "arc" | "spin" | "stopped";
};

export function turnRadius(input: TurnInput): TurnResult {
  const track = num(input.trackMm, 1) / 10;
  const effective = track * num(input.slipFactor ?? 1, 1, 5);
  const top = num(input.topSpeedCms, 0, 10000);
  const left = (num(input.leftPct, -100, 100) / 100) * top;
  const right = (num(input.rightPct, -100, 100) / 100) * top;
  const speedCms = (left + right) / 2;
  const omega = (right - left) / effective;
  const degPerSecond = deg(omega);
  if (Math.abs(left) < 1e-9 && Math.abs(right) < 1e-9) {
    return { speedCms: 0, degPerSecond: 0, radiusCm: Infinity, fullTurnSeconds: Infinity, kind: "stopped" };
  }
  if (Math.abs(omega) < 1e-9) {
    return { speedCms, degPerSecond: 0, radiusCm: Infinity, fullTurnSeconds: Infinity, kind: "straight" };
  }
  const radiusCm = Math.abs(speedCms / omega);
  return {
    speedCms,
    degPerSecond,
    radiusCm,
    fullTurnSeconds: 360 / Math.abs(degPerSecond),
    kind: radiusCm < 0.5 ? "spin" : "arc",
  };
}

/* ------------------------------------------------------------- slope torque */

export type SlopeInput = {
  massKg: number;
  slopePercent: number;
  wheelDiameterMm: number;
  /** Driven motors that share the load. */
  motors: number;
  terrain: TerrainId;
  /** Gearmotor stall torque, kg·cm (the unit listings use). */
  stallKgCm: number;
};

export type SlopeResult = {
  angleDeg: number;
  /** Force along the slope the wheels must push, newtons. */
  forceN: number;
  /** Torque each motor must give, kg·cm. */
  torquePerMotorKgCm: number;
  /** Required torque as a share of stall. Over 0.5 is hot and slow; over 1 it does not move. */
  stallShare: number;
  /** Steepest slope the motors can climb at half of stall, percent. */
  maxSlopeMotorsPct: number;
  /** Steepest slope before the wheels spin, percent. */
  maxSlopeGripPct: number;
  verdict: "easy" | "working" | "struggling" | "stuck" | "slipping";
};

const KGCM_TO_NM = G / 100;

export function slopeTorque(input: SlopeInput): SlopeResult {
  const mass = num(input.massKg, 0.01);
  const angle = rad(slopeDeg(input.slopePercent));
  const radiusM = num(input.wheelDiameterMm, 1) / 2000;
  const motors = Math.round(num(input.motors, 1, 16));
  const terrain = terrainById(input.terrain);
  const stallNm = num(input.stallKgCm, 0) * KGCM_TO_NM;

  const forceN = mass * G * (Math.sin(angle) + terrain.rolling * Math.cos(angle));
  const torqueNm = (forceN * radiusM) / motors;
  const torquePerMotorKgCm = torqueNm / KGCM_TO_NM;
  const stallShare = stallNm > 0 ? torqueNm / stallNm : Infinity;

  // Half of stall shared by all motors, minus rolling, gives the steepest slope.
  const available = (0.5 * stallNm * motors) / radiusM / (mass * G);
  // sin θ + c cos θ = a  →  θ = asin(a / √(1+c²)) − atan(c)
  const c = terrain.rolling;
  const ratio = available / Math.sqrt(1 + c * c);
  const maxMotorAngle = ratio >= 1 ? Math.PI / 2 : ratio <= c / Math.sqrt(1 + c * c) ? 0 : Math.asin(ratio) - Math.atan(c);
  const maxSlopeMotorsPct = Math.min(Math.tan(Math.max(0, Math.min(maxMotorAngle, rad(80)))) * 100, 1000);
  // Wheels hold while tan θ + rolling ≤ grip (all wheels driven).
  const maxSlopeGripPct = Math.max(0, (terrain.grip - terrain.rolling) * 100);

  let verdict: SlopeResult["verdict"];
  if (input.slopePercent > maxSlopeGripPct) verdict = "slipping";
  else if (stallShare >= 1) verdict = "stuck";
  else if (stallShare > 0.5) verdict = "struggling";
  else if (stallShare > 0.25) verdict = "working";
  else verdict = "easy";

  return {
    angleDeg: deg(angle),
    forceN,
    torquePerMotorKgCm,
    stallShare,
    maxSlopeMotorsPct,
    maxSlopeGripPct,
    verdict,
  };
}

/* --------------------------------------------------------------- gear ratio */

export type GearInput = {
  /** Bare motor, before the gearbox. */
  motorFreeRpm: number;
  motorStallMnm: number;
  /** Gearbox efficiency, 0–1. Cheap plastic gearboxes are 0.5–0.7. */
  efficiency?: number;
  wheelDiameterMm: number;
  massKg: number;
  motors: number;
  /** Rolling resistance plus slope, as a share of the weight. */
  loadShare: number;
};

export type GearPoint = {
  ratio: number;
  /** Speed under this load, km/h. 0 when it stalls. */
  kmh: number;
  /** Motor torque as a share of stall at this load. */
  stallShare: number;
  /** No-load speed, km/h. */
  freeKmh: number;
};

export const commonRatios = [20, 30, 48, 75, 100, 150, 210, 298] as const;

export function gearPoint(input: GearInput, ratio: number): GearPoint {
  const r = num(ratio, 1, 10000);
  const eff = num(input.efficiency ?? 0.6, 0.05, 1);
  const n0 = num(input.motorFreeRpm, 0);
  const ts = num(input.motorStallMnm, 0) / 1000;
  const radiusM = num(input.wheelDiameterMm, 1) / 2000;
  const motors = Math.round(num(input.motors, 1, 16));
  const wheelTorque = (num(input.massKg, 0.01) * G * num(input.loadShare, 0, 2) * radiusM) / motors;
  const motorTorque = wheelTorque / (r * eff);
  const stallShare = ts > 0 ? motorTorque / ts : Infinity;
  const motorRpm = stallShare >= 1 ? 0 : n0 * (1 - stallShare);
  const toKmh = (rpm: number) => ((rpm / r) * Math.PI * radiusM * 2 * 60) / 1000;
  return { ratio: r, kmh: toKmh(motorRpm), stallShare, freeKmh: toKmh(n0) };
}

/** Ratio list with speeds, and the fastest one that keeps the motor under half of stall. */
export function gearRatios(input: GearInput, ratios: readonly number[] = commonRatios) {
  const points = ratios.map((ratio) => gearPoint(input, ratio));
  const healthy = points.filter((point) => point.stallShare <= 0.5);
  const best = healthy.length ? healthy.reduce((a, b) => (b.kmh > a.kmh ? b : a)) : null;
  return { points, best };
}

/* ----------------------------------------------------------------- tip over */

export type TipInput = {
  bodyMassG: number;
  /** Height of the body's centre of mass above the ground. */
  bodyCogMm: number;
  phoneMassG: number;
  /** Height of the phone's centre above the ground. */
  phoneCogMm: number;
  trackMm: number;
  wheelbaseMm: number;
  /** How far forward of the axle midpoint the combined weight sits. */
  forwardOffsetMm?: number;
};

export type TipResult = {
  cogMm: number;
  massG: number;
  sideDeg: number;
  forwardDeg: number;
  backwardDeg: number;
  /** The weakest direction. */
  minDeg: number;
};

export function tipOver(input: TipInput): TipResult {
  const body = num(input.bodyMassG, 0);
  const phone = num(input.phoneMassG, 0);
  const massG = Math.max(body + phone, 1);
  const cogMm = Math.max((body * num(input.bodyCogMm, 0) + phone * num(input.phoneCogMm, 0)) / massG, 1);
  const halfTrack = num(input.trackMm, 1) / 2;
  const halfBase = num(input.wheelbaseMm, 1) / 2;
  const offset = Math.max(-halfBase, Math.min(halfBase, Number.isFinite(input.forwardOffsetMm) ? input.forwardOffsetMm! : 0));
  const sideDeg = deg(Math.atan(halfTrack / cogMm));
  const forwardDeg = deg(Math.atan((halfBase - offset) / cogMm));
  const backwardDeg = deg(Math.atan((halfBase + offset) / cogMm));
  return { cogMm, massG, sideDeg, forwardDeg, backwardDeg, minDeg: Math.min(sideDeg, forwardDeg, backwardDeg) };
}

/* ---------------------------------------------------------------- obstacles */

export type ObstacleInput = {
  wheelDiameterMm: number;
  /** Lowest point of the body between the axles. */
  clearanceMm: number;
  wheelbaseMm: number;
  drive: "4wd" | "2wd-caster";
  /** Caster wheel diameter, used only with a caster. */
  casterMm?: number;
  terrain: TerrainId;
};

export type ObstacleResult = {
  /** Highest square step it should climb, mm. */
  stepMm: number;
  /** What limits the step. */
  limit: "wheels" | "caster" | "belly";
  /** Crest angle before the belly scrapes, degrees. */
  breakoverDeg: number;
  /** Widest gap (rut, crack) a wheel can roll across, mm. */
  gapMm: number;
};

/**
 * Rule-of-thumb climbing: a driven wheel with good grip gets over about 40 % of its
 * diameter, less as grip drops. A caster gets over about a quarter of its own.
 */
export function obstacles(input: ObstacleInput): ObstacleResult {
  const d = num(input.wheelDiameterMm, 1);
  const clearance = num(input.clearanceMm, 0);
  const base = num(input.wheelbaseMm, 1);
  const grip = terrainById(input.terrain).grip;
  const share = 0.15 + (0.25 * Math.min(grip, 0.6)) / 0.6; // 0.15 with no grip … 0.40 at 0.6 or more
  let stepMm = d * share;
  let limit: ObstacleResult["limit"] = "wheels";
  if (input.drive === "2wd-caster") {
    const caster = num(input.casterMm ?? 20, 1) * 0.25;
    if (caster < stepMm) {
      stepMm = caster;
      limit = "caster";
    }
  }
  if (clearance < stepMm) {
    stepMm = clearance;
    limit = "belly";
  }
  const breakoverDeg = deg(2 * Math.atan((2 * clearance) / base));
  const gapMm = d * 0.4;
  return { stepMm, limit, breakoverDeg, gapMm };
}

/* ------------------------------------------------------------------ encoder */

export type EncoderInput = {
  /** Pulses per motor turn on one channel, before the gearbox. */
  pulsesPerRev: number;
  /** Edges counted per pulse: 1 (one channel, rising), 2, or 4 (full quadrature). */
  edges: number;
  gearRatio: number;
  wheelDiameterMm: number;
  /** How wrong the diameter you typed in could be, %. */
  diameterErrorPct: number;
  /** Wheel slip on the surface, %. */
  slipPct: number;
  distanceKm: number;
  speedKmh: number;
};

export type EncoderResult = {
  ticksPerWheelRev: number;
  mmPerTick: number;
  ticksPerMetre: number;
  /** Interrupts per second per wheel at this speed. */
  ticksPerSecond: number;
  /** Distance error at the end, metres. */
  errorM: number;
};

export function encoder(input: EncoderInput): EncoderResult {
  const ticksPerWheelRev =
    num(input.pulsesPerRev, 0) * Math.round(num(input.edges, 1, 4)) * num(input.gearRatio, 0);
  const circumferenceMm = Math.PI * num(input.wheelDiameterMm, 1);
  const mmPerTick = ticksPerWheelRev > 0 ? circumferenceMm / ticksPerWheelRev : Infinity;
  const ticksPerMetre = ticksPerWheelRev > 0 ? 1000 / mmPerTick : 0;
  const speedMs = num(input.speedKmh, 0) / 3.6;
  const errorShare = (num(input.diameterErrorPct, 0, 100) + num(input.slipPct, 0, 100)) / 100;
  return {
    ticksPerWheelRev,
    mmPerTick,
    ticksPerMetre,
    ticksPerSecond: ticksPerMetre * speedMs,
    errorM: num(input.distanceKm, 0) * 1000 * errorShare,
  };
}

/* ------------------------------------------------------------------ latency */

export type LinkId = "wifi" | "lte" | "3g";

export const links: readonly { id: LinkId; name: string; oneWayMs: number; jitterMs: number }[] = [
  { id: "wifi", name: "Home Wi-Fi", oneWayMs: 15, jitterMs: 40 },
  { id: "lte", name: "LTE (4G)", oneWayMs: 45, jitterMs: 80 },
  { id: "3g", name: "3G / weak signal", oneWayMs: 120, jitterMs: 200 },
];

export type LatencyInput = {
  cameraMs: number;
  encodeMs: number;
  link: LinkId;
  decodeMs: number;
  reactionMs: number;
  /** Phone to motor board, usually Bluetooth LE. */
  bluetoothMs: number;
  /** One pass of the Arduino loop plus the driver. */
  boardMs: number;
  speedKmh: number;
};

export type LatencySegment = { id: string; label: string; ms: number; leg: "picture" | "you" | "command" };

export function latencyBudget(input: LatencyInput) {
  const link = links.find((item) => item.id === input.link) ?? links[0]!;
  const segments: LatencySegment[] = [
    { id: "camera", label: "Camera", ms: num(input.cameraMs), leg: "picture" },
    { id: "encode", label: "Encode", ms: num(input.encodeMs), leg: "picture" },
    { id: "net-up", label: `${link.name} + buffer`, ms: link.oneWayMs + link.jitterMs, leg: "picture" },
    { id: "decode", label: "Decode + screen", ms: num(input.decodeMs), leg: "picture" },
    { id: "reaction", label: "You", ms: num(input.reactionMs), leg: "you" },
    { id: "net-down", label: `${link.name} back`, ms: link.oneWayMs, leg: "command" },
    { id: "bluetooth", label: "Bluetooth", ms: num(input.bluetoothMs), leg: "command" },
    { id: "board", label: "Board + driver", ms: num(input.boardMs), leg: "command" },
  ];
  const totalMs = segments.reduce((sum, item) => sum + item.ms, 0);
  const pictureMs = segments.filter((item) => item.leg === "picture").reduce((sum, item) => sum + item.ms, 0);
  const metresPerSecond = num(input.speedKmh) / 3.6;
  return {
    segments,
    totalMs,
    pictureMs,
    blindCm: (totalMs / 1000) * metresPerSecond * 100,
  };
}

/* ---------------------------------------------------------------- regulator */

export type RegulatorInput = {
  vinV: number;
  voutV: number;
  currentMa: number;
  /** Thermal resistance junction to air, °C/W. */
  thetaJa: number;
  ambientC: number;
  /** Efficiency of a step-down module, 0–1. */
  buckEfficiency?: number;
};

export type RegulatorResult = {
  linearHeatW: number;
  linearEfficiency: number;
  junctionC: number;
  /** Linear regulators stop or shut down around 125 °C; keep under 100. */
  linearOk: boolean;
  /** Dropout: an AMS1117 needs about 1.2 V of headroom. */
  headroomOk: boolean;
  buckHeatW: number;
  /** Current from the pack with each option, mA. */
  linearInputMa: number;
  buckInputMa: number;
};

export function regulator(input: RegulatorInput): RegulatorResult {
  const vin = num(input.vinV, 0, 100);
  const vout = num(input.voutV, 0, 100);
  const amps = num(input.currentMa, 0) / 1000;
  const drop = Math.max(0, vin - vout);
  const linearHeatW = drop * amps;
  const junctionC = num(input.ambientC, -40, 80) + linearHeatW * num(input.thetaJa, 1, 500);
  const outW = vout * amps;
  const eff = num(input.buckEfficiency ?? 0.85, 0.3, 0.99);
  const buckInW = outW / eff;
  return {
    linearHeatW,
    linearEfficiency: vin > 0 ? Math.min(1, vout / vin) : 0,
    junctionC,
    linearOk: junctionC <= 100,
    headroomOk: drop >= 1.2,
    buckHeatW: buckInW - outW,
    linearInputMa: amps * 1000,
    buckInputMa: vin > 0 ? (buckInW / vin) * 1000 : 0,
  };
}

/* --------------------------------------------------------------------- pack */

export type CellId = "18650" | "lipo" | "nimh-aa" | "alkaline-aa";

export const cells: readonly {
  id: CellId;
  name: string;
  nominalV: number;
  fullV: number;
  emptyV: number;
  mah: number;
  /** Internal resistance of one healthy cell, milliohms. */
  mohm: number;
  /** Continuous discharge limit, amps. */
  maxA: number;
}[] = [
  { id: "18650", name: "18650 Li-ion", nominalV: 3.6, fullV: 4.2, emptyV: 3.0, mah: 2500, mohm: 50, maxA: 10 },
  { id: "lipo", name: "LiPo pouch (1000 mAh 20C)", nominalV: 3.7, fullV: 4.2, emptyV: 3.3, mah: 1000, mohm: 20, maxA: 20 },
  { id: "nimh-aa", name: "NiMH AA", nominalV: 1.2, fullV: 1.4, emptyV: 1.0, mah: 2000, mohm: 40, maxA: 4 },
  { id: "alkaline-aa", name: "Alkaline AA", nominalV: 1.5, fullV: 1.6, emptyV: 1.0, mah: 1800, mohm: 200, maxA: 1 },
];

export type PackInput = {
  cell: CellId;
  series: number;
  parallel: number;
  /** Running current of everything on the pack. */
  runningA: number;
  /** All motors stalled at once. */
  stallA: number;
  /** Lowest voltage the driver or board accepts. */
  brownoutV: number;
};

export function pack(input: PackInput) {
  const cell = cells.find((item) => item.id === input.cell) ?? cells[0]!;
  const s = Math.round(num(input.series, 1, 12));
  const p = Math.round(num(input.parallel, 1, 8));
  const resistance = ((cell.mohm / 1000) * s) / p;
  const running = num(input.runningA);
  const stall = num(input.stallA);
  const nominalV = cell.nominalV * s;
  const maxA = cell.maxA * p;
  const stallV = cell.nominalV * s - stall * resistance;
  const emptyStallV = cell.emptyV * s - stall * resistance;
  return {
    cell,
    series: s,
    parallel: p,
    cellCount: s * p,
    nominalV,
    fullV: cell.fullV * s,
    emptyV: cell.emptyV * s,
    mah: cell.mah * p,
    wh: (nominalV * cell.mah * p) / 1000,
    resistanceOhm: resistance,
    runningV: nominalV - running * resistance,
    stallV,
    emptyStallV,
    maxA,
    runningOk: running <= maxA,
    stallOk: stall <= maxA * 1.5,
    brownout: emptyStallV < num(input.brownoutV),
  };
}

/* ----------------------------------------------------------------- 3D print */

export type MaterialId = "pla" | "petg" | "abs" | "tpu";

export const materials: readonly { id: MaterialId; name: string; density: number; eurPerKg: number }[] = [
  { id: "pla", name: "PLA", density: 1.24, eurPerKg: 20 },
  { id: "petg", name: "PETG", density: 1.27, eurPerKg: 22 },
  { id: "abs", name: "ABS / ASA", density: 1.04, eurPerKg: 24 },
  { id: "tpu", name: "TPU (tyres)", density: 1.21, eurPerKg: 35 },
];

export type PrintInput = {
  /** Solid volume of the part, from CAD or the slicer, cm³. */
  volumeCm3: number;
  infillPct: number;
  /** Share of the volume that is walls and top/bottom skins, %. */
  shellPct: number;
  material: MaterialId;
  eurPerKg: number;
  /** Rough throughput of your printer, g/h. */
  gramsPerHour: number;
};

export function printWeight(input: PrintInput) {
  const material = materials.find((item) => item.id === input.material) ?? materials[0]!;
  const volume = num(input.volumeCm3);
  const shell = num(input.shellPct, 0, 100) / 100;
  const infill = num(input.infillPct, 0, 100) / 100;
  const filled = shell + (1 - shell) * infill;
  const grams = volume * filled * material.density;
  // 1.75 mm filament: cross-section 0.02405 cm².
  const metres = grams / material.density / 0.024053 / 100;
  return {
    material,
    filledShare: filled,
    grams,
    eur: (grams / 1000) * num(input.eurPerKg),
    hours: grams / num(input.gramsPerHour, 1),
    metres,
  };
}

/* -------------------------------------------------------------------- solar */

/** Rough peak-sun hours per day for a flat panel in western Slovakia, by month. */
export const slovakSunHours = [1.0, 1.6, 2.6, 3.8, 4.7, 5.1, 5.3, 4.8, 3.5, 2.2, 1.2, 0.9] as const;
export const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export type SolarInput = {
  panelW: number;
  /** 0–11. */
  month: number;
  /** Charger, wiring, angle, dust, 0–1. */
  systemEfficiency?: number;
  packV: number;
  /** Average current while driving, amps. */
  drivingA: number;
  speedKmh: number;
  packWh: number;
};

export function solar(input: SolarInput) {
  const month = Math.round(num(input.month, 0, 11));
  const sunHours = slovakSunHours[month]!;
  const whPerDay = num(input.panelW) * sunHours * num(input.systemEfficiency ?? 0.6, 0.05, 1);
  const drivingW = num(input.packV) * num(input.drivingA);
  const speed = num(input.speedKmh);
  const whPerKm = speed > 0 ? drivingW / speed : Infinity;
  const kmPerDay = whPerKm > 0 && Number.isFinite(whPerKm) ? whPerDay / whPerKm : 0;
  const daysToFill = whPerDay > 0 ? num(input.packWh) / whPerDay : Infinity;
  return {
    sunHours,
    whPerDay,
    whPerKm,
    kmPerDay,
    crossingShare: kmPerDay / CROSSING_KM,
    daysToFill,
  };
}
