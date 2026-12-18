/**
 * Shared wire types for signaling, the control data channel, and telemetry.
 * docs/protocol.md is the written spec. Android will mirror these shapes later.
 */

export const SIGNAL_EVENT = "signal";

export const DATA_CHANNEL = {
  label: "control",
  ordered: false,
  maxRetransmits: 0,
} as const;

export const DRIVE_HZ = 20;
export const TELEMETRY_MS = 1000;
export const DRIVE_WATCHDOG_MS = 500;
/**
 * The control channel never retransmits (maxRetransmits: 0), so one lost packet can
 * swallow a stop. Each stop goes out this many times, one drive tick apart.
 */
export const STOP_REPEATS = 3;
export const BOARD_WATCHDOG_MS = 400;

export const QUALITY = {
  thumb: { width: 320, height: 240, frameRate: 10, maxBitrate: 150_000 },
  full: { width: 1280, height: 720, frameRate: 30, maxBitrate: 1_500_000 },
  fullFallback: { width: 640, height: 480, frameRate: 24, maxBitrate: 1_500_000 },
} as const;

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type SignalRole = "operator" | "robot";
export type CameraFacing = "front" | "back";
export type QualityLevel = "thumb" | "full";
export type BleState = "connected" | "scanning" | "off";
/** uart: a clone with its own serial-port ids, found by its characteristics. */
export type BleProfile = "hm10" | "nus" | "uart";

/** A Bluetooth LE device the phone hears. known: it would connect to it on its own. */
export type NearbyBoard = { id: string; name: string | null; rssi: number; known: boolean };
export type ThermalStatus = "none" | "light" | "moderate" | "severe";
export type NetworkType = "LTE" | "5G" | "WIFI" | "NONE";
export type EventKind = "bump" | "flipped" | "ble_lost" | "ble_ok" | "ble_unusable" | "low_battery";

export type SignalMessage =
  /** takeover: replace another window's live call instead of being told "busy". */
  | { type: "offer"; session: string; sdp: string; takeover?: boolean }
  | { type: "answer"; session: string; sdp: string }
  | {
      type: "candidate";
      session: string;
      from: SignalRole;
      candidate: string;
      sdpMid: string | null;
      sdpMLineIndex: number | null;
    }
  /** busy: the robot has a live operator. replaced: another window took over. */
  | { type: "bye"; session: string; reason?: ByeReason };

export type ByeReason = "busy" | "replaced";

/** awake: camera ready, calls welcome. standby: in the channel, camera off, no calls until woken. */
export type PowerState = "awake" | "standby";

/** A phone that does not send power (an older app) is awake. */
export type PresenceTrack =
  | { role: "robot"; appVersion: string; power?: PowerState }
  | { role: "operator" };

/** Broadcast event for power commands, operator to phone. */
export const POWER_EVENT = "power";

/**
 * wake: standby to awake. standby: end the mission, keep listening.
 * off: what Stop on the phone used to do; only a tap on the phone wakes it again.
 */
export type PowerCommand = { type: "wake" } | { type: "standby" } | { type: "off" };

export type RobotPresence = { online: boolean; standby: boolean };

/**
 * robot: drive, motor board, trips. camera: a security camera, no driving, stays awake.
 * Stored on the robot row; the broadcast only makes the phone switch at once instead of
 * at its next registration poll.
 */
export type RobotMode = "robot" | "camera";
export const ROBOT_MODES: readonly RobotMode[] = ["robot", "camera"];

/** Broadcast event for a mode switch, operator to phone: { mode }. */
export const MODE_EVENT = "mode";

export function isRobotMode(value: unknown): value is RobotMode {
  return value === "robot" || value === "camera";
}

/**
 * n rises with every drive and stop a window sends. The phone drops a drive that
 * arrives after a newer stop or drive (the channel is unordered). Optional: an older
 * phone ignores it, and a phone gets none from an older web app.
 */
export type DriveCommand = { t: "drive"; l: number; r: number; n?: number };
/**
 * soft: the operator only let go of the controls, or the tab lost focus. It ends their own
 * drive, not Auto. An older phone ignores the word and stops, as before.
 */
export type StopCommand = { t: "stop"; n?: number; soft?: true };
export type AutoAction = "start" | "pause" | "resume";
/**
 * id: one per press, sent again until the phone answers with it. n: numbered together with
 * drive and stop, so a start that arrives after a newer stop is dropped.
 */
export type AutoCommand =
  | { t: "auto"; action: "start"; id: string; n: number; speed: number; seconds: number }
  /** Points on the map as [latitude, longitude], 1 to 20. */
  | { t: "auto"; action: "start"; id: string; n: number; speed: number; route: [number, number][] }
  | { t: "auto"; action: "pause" | "resume"; id: string; n: number };
export type EyeUse = "off" | "watch" | "brake";
/** How the phone uses what its camera sees, and how high the camera sits. */
export type EyeCommand = { t: "eye"; use?: EyeUse; heightCm?: number };
/** Still here. The phone pauses Auto after 2 s without a word. */
export type WatchCommand = { t: "watch" };
export type CamCommand = { t: "cam"; facing: CameraFacing };
export type QualityCommand = { t: "quality"; level: QualityLevel };
export type MicCommand = { t: "mic"; on: boolean };
/** The back camera's flash as a lamp. */
export type TorchCommand = { t: "torch"; on: boolean };
export type PingCommand = { t: "ping"; ts: number };
/** Connect the phone to this Bluetooth device, picked from its nearby list. */
export type BoardCommand = { t: "board"; id: string };
/** Keep the board, but list what else is near for a while, so the operator can switch. */
export type BoardSearchCommand = { t: "board_search" };
/** Let go of the board and forget it, so another robot can take it. */
export type BoardReleaseCommand = { t: "board_release" };

export type OperatorCommand =
  | DriveCommand
  | StopCommand
  | AutoCommand
  | WatchCommand
  | EyeCommand
  | CamCommand
  | QualityCommand
  | MicCommand
  | TorchCommand
  | PingCommand
  | BoardCommand
  | BoardSearchCommand
  | BoardReleaseCommand;

export type GpsFix = {
  lat: number;
  lon: number;
  alt: number;
  acc: number;
  speed: number;
  bearing: number;
  sats: number;
  fix: boolean;
};

export type MotionSample = {
  heading: number;
  pitch: number;
  roll: number;
  bump: boolean;
  flipped: boolean;
};

export type PhoneSample = {
  battery: number;
  charging: boolean;
  batteryTempC: number;
  thermal: ThermalStatus;
};

export type NetSample = {
  type: NetworkType;
  signalDbm: number;
  level: number;
  operator: string;
};

export type EnvSample = { lux: number; pressureHpa: number };

export type BoardSample = {
  ble: BleState;
  rssi: number;
  profile: BleProfile;
  motorMv: number;
  /** The connected board's name, if it advertises one. */
  name?: string;
  /** The connected board's Bluetooth address. Older phones leave it out. */
  id?: string;
  /** The operator released the board; the phone waits for a pick instead of joining one. */
  manual?: boolean;
  /** Devices in range while no board is connected or while searching, strongest first. */
  nearby: NearbyBoard[];
};

export type MediaSample = {
  cam: CameraFacing;
  quality: QualityLevel;
  mic: boolean;
  /** The lamp. Left out by a phone without a flash (or an older app): no light switch then. */
  torch?: boolean;
  rttMs: number;
  bitrateKbps: number;
  fps: number;
  width: number;
  height: number;
  lossPct: number;
};

/** What the phone's camera sees on the ground, in free metres. No metres: nothing fresh. */
export type ViewSample = {
  /** The model's name. */
  eye: string;
  use: EyeUse;
  heightCm: number;
  /** One look, and the time between two. */
  costMs: number;
  everyMs: number;
  left?: number;
  center?: number;
  right?: number;
};

export type AutoMode = "manual" | "auto" | "paused";

/** Who drives. The phone decides; mission control asks and shows. */
export type AutoSample = {
  mode: AutoMode;
  /** Rises with every change: the channel does not keep the order. */
  rev: number;
  /** Why it is in this mode, or why the last request was refused. See autoReason. */
  reason?: string;
  /** The last request the phone answered. */
  id?: string;
  canResume: boolean;
  secondsLeft: number;
  /** The app can drive a route. Left out by an app that only drives straight. */
  routes?: boolean;
  /** Points in the route, the one he drives to (from 1), and the metres left. */
  points?: number;
  point?: number;
  metersLeft?: number;
  /** "north", "turn", or "gps" while he is busy with that on a route. */
  phase?: string;
  /** He knows where north is: a route starts towards its first point at once. */
  north?: boolean;
};

export type AutoMessage = { t: "auto"; auto: AutoSample };

export type TelemetryMessage = {
  t: "telemetry";
  ts: number;
  gps?: GpsFix;
  motion?: MotionSample;
  phone?: PhoneSample;
  net?: NetSample;
  env?: EnvSample;
  board?: BoardSample;
  media?: MediaSample;
  /** Left out by an older app, and in camera mode. */
  auto?: AutoSample;
  /** Left out by an app without a model, and in camera mode. */
  view?: ViewSample;
  uptimeS?: number;
};

export type PongMessage = { t: "pong"; ts: number };
export type EventMessage = { t: "event"; kind: EventKind };
export type RobotMessage = TelemetryMessage | AutoMessage | PongMessage | EventMessage;

export function robotChannelTopic(robotId: string): string {
  return `robot:${robotId}`;
}

export function clampDrive(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-100, Math.min(100, Math.round(value)));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function bool(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  if (typeof value !== "string") return null;
  return (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

function sessionOf(value: unknown): string | null {
  return typeof value === "string" && UUID.test(value) ? value : null;
}

export function parsePowerCommand(value: unknown): PowerCommand | null {
  if (!isRecord(value)) return null;
  const type = oneOf(value.type, ["wake", "standby", "off"] as const);
  return type ? { type } : null;
}

/**
 * Reads a Realtime presence state. Online: some entry has role "robot".
 * Standby: every robot entry says power "standby", so a second, awake phone session still counts.
 */
export function readRobotPresence(state: unknown): RobotPresence {
  if (!isRecord(state)) return { online: false, standby: false };
  const robots: Record<string, unknown>[] = [];
  for (const metas of Object.values(state)) {
    if (!Array.isArray(metas)) continue;
    for (const meta of metas) {
      if (isRecord(meta) && meta.role === "robot") robots.push(meta);
    }
  }
  if (robots.length === 0) return { online: false, standby: false };
  return { online: true, standby: robots.every((meta) => meta.power === "standby") };
}

export function parseSignal(value: unknown): SignalMessage | null {
  if (!isRecord(value)) return null;
  const session = sessionOf(value.session);
  if (!session) return null;
  if (value.type === "offer" || value.type === "answer") {
    const sdp = text(value.sdp);
    if (!sdp) return null;
    if (value.type === "answer") return { type: "answer", session, sdp };
    return value.takeover === true
      ? { type: "offer", session, sdp, takeover: true }
      : { type: "offer", session, sdp };
  }
  if (value.type === "bye") {
    const reason = oneOf(value.reason, ["busy", "replaced"] as const);
    return reason ? { type: "bye", session, reason } : { type: "bye", session };
  }
  if (value.type === "candidate") {
    const from = oneOf(value.from, ["operator", "robot"] as const);
    const candidate = text(value.candidate);
    if (!from || candidate === null) return null;
    const sdpMid = value.sdpMid === null ? null : text(value.sdpMid);
    const line = value.sdpMLineIndex === null ? null : num(value.sdpMLineIndex);
    if (value.sdpMid !== null && sdpMid === null) return null;
    if (value.sdpMLineIndex !== null && line === null) return null;
    return {
      type: "candidate",
      session,
      from,
      candidate,
      sdpMid,
      sdpMLineIndex: line,
    };
  }
  return null;
}

function routeOf(value: unknown): [number, number][] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > 20) return null;
  const route: [number, number][] = [];
  for (const item of value) {
    if (!Array.isArray(item) || item.length !== 2) return null;
    const lat = num(item[0]);
    const lon = num(item[1]);
    if (lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    route.push([lat, lon]);
  }
  return route;
}

export function parseOperatorCommand(value: unknown): OperatorCommand | null {
  if (!isRecord(value)) return null;
  if (value.t === "stop") return value.soft === true ? { t: "stop", soft: true } : { t: "stop" };
  if (value.t === "watch") return { t: "watch" };
  if (value.t === "eye") {
    const use = oneOf(value.use, EYE_USES);
    if (value.use !== undefined && !use) return null;
    const heightCm = num(value.heightCm);
    const command: EyeCommand = { t: "eye" };
    if (use) command.use = use;
    if (heightCm !== null) command.heightCm = heightCm;
    return use || heightCm !== null ? command : null;
  }
  if (value.t === "auto") {
    const action = oneOf(value.action, ["start", "pause", "resume"] as const);
    const id = text(value.id);
    const n = num(value.n);
    if (!action || !id || n === null) return null;
    if (action !== "start") return { t: "auto", action, id, n };
    const speed = num(value.speed);
    if (speed === null || speed < 1) return null;
    if ("route" in value) {
      // A route that cannot be read must not turn into driving straight.
      const route = routeOf(value.route);
      return route ? { t: "auto", action, id, n, speed: clampDrive(speed), route } : null;
    }
    const seconds = num(value.seconds);
    if (seconds === null || seconds < 1) return null;
    return { t: "auto", action, id, n, speed: clampDrive(speed), seconds };
  }
  if (value.t === "drive") {
    const l = num(value.l);
    const r = num(value.r);
    if (l === null || r === null) return null;
    return { t: "drive", l: clampDrive(l), r: clampDrive(r) };
  }
  if (value.t === "cam") {
    const facing = oneOf(value.facing, ["front", "back"] as const);
    return facing ? { t: "cam", facing } : null;
  }
  if (value.t === "quality") {
    const level = oneOf(value.level, ["thumb", "full"] as const);
    return level ? { t: "quality", level } : null;
  }
  if (value.t === "mic") {
    const on = bool(value.on);
    return on === null ? null : { t: "mic", on };
  }
  if (value.t === "torch") {
    const on = bool(value.on);
    return on === null ? null : { t: "torch", on };
  }
  if (value.t === "ping") {
    const ts = num(value.ts);
    return ts === null ? null : { t: "ping", ts };
  }
  if (value.t === "board") {
    const id = typeof value.id === "string" ? value.id.toUpperCase() : null;
    return id && BLE_ADDRESS.test(id) ? { t: "board", id } : null;
  }
  if (value.t === "board_search") return { t: "board_search" };
  if (value.t === "board_release") return { t: "board_release" };
  return null;
}

function gpsOf(value: unknown): GpsFix | undefined {
  if (!isRecord(value)) return undefined;
  const lat = num(value.lat);
  const lon = num(value.lon);
  const alt = num(value.alt);
  const acc = num(value.acc);
  const speed = num(value.speed);
  const bearing = num(value.bearing);
  const sats = num(value.sats);
  const fix = bool(value.fix);
  if (
    lat === null ||
    lon === null ||
    alt === null ||
    acc === null ||
    speed === null ||
    bearing === null ||
    sats === null ||
    fix === null
  ) {
    return undefined;
  }
  return { lat, lon, alt, acc, speed, bearing, sats, fix };
}

function motionOf(value: unknown): MotionSample | undefined {
  if (!isRecord(value)) return undefined;
  const heading = num(value.heading);
  const pitch = num(value.pitch);
  const roll = num(value.roll);
  const bump = bool(value.bump);
  const flipped = bool(value.flipped);
  if (heading === null || pitch === null || roll === null || bump === null || flipped === null) {
    return undefined;
  }
  return { heading, pitch, roll, bump, flipped };
}

function phoneOf(value: unknown): PhoneSample | undefined {
  if (!isRecord(value)) return undefined;
  const battery = num(value.battery);
  const charging = bool(value.charging);
  const batteryTempC = num(value.batteryTempC);
  const thermal = oneOf(value.thermal, ["none", "light", "moderate", "severe"] as const);
  if (battery === null || charging === null || batteryTempC === null || !thermal) return undefined;
  return { battery, charging, batteryTempC, thermal };
}

function netOf(value: unknown): NetSample | undefined {
  if (!isRecord(value)) return undefined;
  const type = oneOf(value.type, ["LTE", "5G", "WIFI", "NONE"] as const);
  const signalDbm = num(value.signalDbm);
  const level = num(value.level);
  const operator = text(value.operator);
  if (!type || signalDbm === null || level === null || operator === null) return undefined;
  return { type, signalDbm, level, operator };
}

function envOf(value: unknown): EnvSample | undefined {
  if (!isRecord(value)) return undefined;
  const lux = num(value.lux);
  const pressureHpa = num(value.pressureHpa);
  if (lux === null || pressureHpa === null) return undefined;
  return { lux, pressureHpa };
}

function boardOf(value: unknown): BoardSample | undefined {
  if (!isRecord(value)) return undefined;
  const ble = oneOf(value.ble, ["connected", "scanning", "off"] as const);
  const rssi = num(value.rssi);
  // An unknown profile from a newer app still shows the board.
  const profile = oneOf(value.profile, ["hm10", "nus", "uart"] as const) ?? "uart";
  const motorMv = num(value.motorMv);
  if (!ble || rssi === null || motorMv === null) return undefined;
  const name = typeof value.name === "string" && value.name.trim() ? value.name.slice(0, 40) : undefined;
  const nearby = Array.isArray(value.nearby)
    ? value.nearby.flatMap((item): NearbyBoard[] => {
        if (!isRecord(item) || typeof item.id !== "string" || !BLE_ADDRESS.test(item.id)) return [];
        const itemRssi = num(item.rssi);
        if (itemRssi === null) return [];
        const itemName = typeof item.name === "string" && item.name.trim() ? item.name.slice(0, 40) : null;
        return [{ id: item.id, name: itemName, rssi: itemRssi, known: item.known === true }];
      }).slice(0, 20)
    : [];
  const sample: BoardSample = { ble, rssi, profile, motorMv, nearby };
  if (name) sample.name = name;
  if (ble === "connected" && typeof value.id === "string" && BLE_ADDRESS.test(value.id)) sample.id = value.id;
  if (value.manual === true) sample.manual = true;
  return sample;
}

/** A Bluetooth address as Android reports it. */
export const BLE_ADDRESS = /^[0-9A-F]{2}(:[0-9A-F]{2}){5}$/;

function mediaOf(value: unknown): MediaSample | undefined {
  if (!isRecord(value)) return undefined;
  const cam = oneOf(value.cam, ["front", "back"] as const);
  const quality = oneOf(value.quality, ["thumb", "full"] as const);
  const mic = bool(value.mic);
  const rttMs = num(value.rttMs);
  const bitrateKbps = num(value.bitrateKbps);
  const fps = num(value.fps);
  const width = num(value.width);
  const height = num(value.height);
  const lossPct = num(value.lossPct);
  if (
    !cam ||
    !quality ||
    mic === null ||
    rttMs === null ||
    bitrateKbps === null ||
    fps === null ||
    width === null ||
    height === null ||
    lossPct === null
  ) {
    return undefined;
  }
  const sample: MediaSample = { cam, quality, mic, rttMs, bitrateKbps, fps, width, height, lossPct };
  const torch = bool(value.torch);
  if (torch !== null) sample.torch = torch;
  return sample;
}

const EYE_USES = ["off", "watch", "brake"] as const;

function viewOf(value: unknown): ViewSample | undefined {
  if (!isRecord(value)) return undefined;
  const use = oneOf(value.use, EYE_USES);
  const eye = text(value.eye);
  if (!use || !eye) return undefined;
  const view: ViewSample = {
    eye,
    use,
    heightCm: num(value.heightCm) ?? 0,
    costMs: num(value.costMs) ?? 0,
    everyMs: num(value.everyMs) ?? 0,
  };
  for (const lane of ["left", "center", "right"] as const) {
    const meters = num(value[lane]);
    if (meters !== null) view[lane] = Math.max(0, meters);
  }
  return view;
}

function autoOf(value: unknown): AutoSample | undefined {
  if (!isRecord(value)) return undefined;
  const mode = oneOf(value.mode, ["manual", "auto", "paused"] as const);
  const rev = num(value.rev);
  if (!mode || rev === null) return undefined;
  const sample: AutoSample = {
    mode,
    rev,
    canResume: value.canResume === true,
    secondsLeft: Math.max(0, num(value.secondsLeft) ?? 0),
  };
  const reason = text(value.reason);
  const id = text(value.id);
  if (reason) sample.reason = reason;
  if (id) sample.id = id;
  if (value.routes === true) sample.routes = true;
  const points = num(value.points) ?? 0;
  if (points > 0) {
    sample.points = points;
    sample.point = num(value.point) ?? 1;
    sample.metersLeft = Math.max(0, num(value.metersLeft) ?? 0);
  }
  const phase = text(value.phase);
  if (phase) sample.phase = phase;
  if (value.north === true) sample.north = true;
  return sample;
}

export function parseRobotMessage(value: unknown): RobotMessage | null {
  if (!isRecord(value)) return null;
  if (value.t === "pong") {
    const ts = num(value.ts);
    return ts === null ? null : { t: "pong", ts };
  }
  if (value.t === "event") {
    const kind = oneOf(value.kind, [
      "bump",
      "flipped",
      "ble_lost",
      "ble_ok",
      "ble_unusable",
      "low_battery",
    ] as const);
    return kind ? { t: "event", kind } : null;
  }
  if (value.t === "auto") {
    const auto = autoOf(value.auto);
    return auto ? { t: "auto", auto } : null;
  }
  if (value.t !== "telemetry") return null;
  const ts = num(value.ts);
  if (ts === null) return null;
  const message: TelemetryMessage = { t: "telemetry", ts };
  const gps = gpsOf(value.gps);
  const motion = motionOf(value.motion);
  const phone = phoneOf(value.phone);
  const net = netOf(value.net);
  const env = envOf(value.env);
  const board = boardOf(value.board);
  const media = mediaOf(value.media);
  const uptimeS = num(value.uptimeS);
  if (gps) message.gps = gps;
  if (motion) message.motion = motion;
  if (phone) message.phone = phone;
  if (net) message.net = net;
  if (env) message.env = env;
  if (board) message.board = board;
  if (media) message.media = media;
  const auto = autoOf(value.auto);
  if (auto) message.auto = auto;
  const view = viewOf(value.view);
  if (view) message.view = view;
  if (uptimeS !== null && value.uptimeS !== undefined) message.uptimeS = uptimeS;
  return message;
}

export function eventCopy(kind: EventKind): string {
  switch (kind) {
    case "bump":
      return "That was a bump.";
    case "flipped":
      return "I think I'm upside down.";
    case "ble_lost":
      return "The motor board went quiet.";
    case "ble_ok":
      return "The motor board is back.";
    case "ble_unusable":
      return "That Bluetooth device has no serial port Kevin can talk to.";
    case "low_battery":
      return "Battery is getting low.";
  }
}
