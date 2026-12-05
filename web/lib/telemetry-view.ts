import type { TelemetryMessage } from "./protocol.ts";

/** How a reading should look: fine, worth a glance, or act now. */
export type Tone = "ok" | "warn" | "bad";

export type Reading = { label: string; value: string; tone: Tone };

export type ReadingGroup = { title: string; rows: Reading[] };

const DASH = "—";

/** 3S motor pack: about 3.5 V per cell is low, 3.3 V is time to stop. */
export const MOTOR_WARN_MV = 10_500;
export const MOTOR_BAD_MV = 9_900;

export function motorTone(mv: number): Tone {
  if (mv <= 0) return "ok";
  if (mv < MOTOR_BAD_MV) return "bad";
  if (mv < MOTOR_WARN_MV) return "warn";
  return "ok";
}

export function phoneBatteryTone(pct: number, charging: boolean): Tone {
  if (charging) return "ok";
  if (pct <= 10) return "bad";
  if (pct <= 20) return "warn";
  return "ok";
}

export function rttTone(ms: number): Tone {
  if (ms > 600) return "bad";
  if (ms > 250) return "warn";
  return "ok";
}

export function lossTone(pct: number): Tone {
  if (pct >= 15) return "bad";
  if (pct >= 5) return "warn";
  return "ok";
}

export function thermalTone(thermal: string): Tone {
  if (thermal === "severe") return "bad";
  if (thermal === "moderate") return "warn";
  return "ok";
}

/** m/s from the phone's GPS to km/h with one decimal. */
export function kmh(metersPerSecond: number): string {
  const value = Number.isFinite(metersPerSecond) ? Math.max(0, metersPerSecond) * 3.6 : 0;
  return value.toFixed(1);
}

const POINTS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

/** 0–360° to the nearest of eight compass points. */
export function compassPoint(degrees: number): string {
  if (!Number.isFinite(degrees)) return "";
  const normal = ((degrees % 360) + 360) % 360;
  return POINTS[Math.round(normal / 45) % 8] ?? "N";
}

/** Seconds to "45 s", "12 min", or "1 h 02 min". */
export function formatUptime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return DASH;
  const s = Math.floor(seconds);
  if (s < 60) return `${s} s`;
  const minutes = Math.floor(s / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours} h ${String(minutes % 60).padStart(2, "0")} min`;
}

export function volts(millivolts: number): string {
  return `${(millivolts / 1000).toFixed(1)} V`;
}

/** The round trip the operator feels: our ping if we have one, else the call's own figure. */
export function roundTrip(telemetry: TelemetryMessage | null, pingMs: number | null): number | null {
  if (pingMs !== null) return pingMs;
  return telemetry?.media?.rttMs ?? null;
}

/** The telemetry panel, grouped. A missing sensor reads as a dash, never as zero. */
export function telemetryGroups(
  telemetry: TelemetryMessage | null,
  pingMs: number | null,
): ReadingGroup[] {
  const gps = telemetry?.gps;
  const motion = telemetry?.motion;
  const phone = telemetry?.phone;
  const net = telemetry?.net;
  const board = telemetry?.board;
  const media = telemetry?.media;
  const rtt = roundTrip(telemetry ?? null, pingMs);
  const ok = (label: string, value: string): Reading => ({ label, value, tone: "ok" });

  return [
    {
      title: "Power",
      rows: [
        phone
          ? {
              label: "Phone battery",
              value: `${Math.round(phone.battery)}%${phone.charging ? " · charging" : ""}`,
              tone: phoneBatteryTone(phone.battery, phone.charging),
            }
          : ok("Phone battery", DASH),
        board && board.motorMv > 0
          ? { label: "Motor pack", value: volts(board.motorMv), tone: motorTone(board.motorMv) }
          : ok("Motor pack", DASH),
        phone
          ? {
              label: "Phone temp",
              value: `${phone.batteryTempC.toFixed(0)} °C`,
              tone: thermalTone(phone.thermal),
            }
          : ok("Phone temp", DASH),
        board
          ? {
              label: "Motor board",
              value:
                board.ble === "connected"
                  ? board.name ?? "Connected"
                  : board.ble === "scanning"
                    ? "Searching"
                    : "Off",
              tone: board.ble === "connected" ? "ok" : "bad",
            }
          : ok("Motor board", DASH),
      ],
    },
    {
      title: "Link",
      rows: [
        rtt !== null ? { label: "Round trip", value: `${rtt} ms`, tone: rttTone(rtt) } : ok("Round trip", DASH),
        net
          ? {
              label: "Signal",
              value: net.type === "NONE" ? "None" : `${net.type} ${net.signalDbm} dBm`,
              tone: net.type === "NONE" ? "bad" : net.level <= 1 ? "warn" : "ok",
            }
          : ok("Signal", DASH),
        media
          ? ok("Video", `${media.height}p · ${media.fps} fps`)
          : ok("Video", DASH),
        media ? { label: "Packet loss", value: `${media.lossPct}%`, tone: lossTone(media.lossPct) } : ok("Packet loss", DASH),
      ],
    },
    {
      title: "Motion",
      rows: [
        ok("Speed", gps ? `${kmh(gps.speed)} km/h` : DASH),
        ok("Heading", motion ? `${Math.round(motion.heading)}° ${compassPoint(motion.heading)}` : DASH),
        motion
          ? {
              label: "Tilt",
              value: `${Math.round(motion.pitch)}° / ${Math.round(motion.roll)}°`,
              tone: motion.flipped ? "bad" : Math.abs(motion.roll) > 25 || Math.abs(motion.pitch) > 25 ? "warn" : "ok",
            }
          : ok("Tilt", DASH),
        gps
          ? {
              label: "GPS",
              value: gps.fix ? `±${Math.round(gps.acc)} m · ${gps.sats} sats` : "No fix",
              tone: gps.fix ? "ok" : "warn",
            }
          : ok("GPS", DASH),
      ],
    },
  ];
}

/** The rarely needed readings, for the fold-out line under the panel. */
export function extraReadings(telemetry: TelemetryMessage | null): Reading[] {
  const env = telemetry?.env;
  const gps = telemetry?.gps;
  const net = telemetry?.net;
  const media = telemetry?.media;
  return [
    { label: "Position", value: gps?.fix ? `${gps.lat.toFixed(5)}, ${gps.lon.toFixed(5)}` : DASH, tone: "ok" },
    { label: "Altitude", value: gps?.fix ? `${Math.round(gps.alt)} m` : DASH, tone: "ok" },
    { label: "Carrier", value: net?.operator || DASH, tone: "ok" },
    { label: "Bitrate", value: media ? `${media.bitrateKbps} kbps` : DASH, tone: "ok" },
    { label: "Light", value: env ? `${Math.round(env.lux)} lux` : DASH, tone: "ok" },
    { label: "Pressure", value: env ? `${env.pressureHpa.toFixed(0)} hPa` : DASH, tone: "ok" },
    { label: "Uptime", value: telemetry?.uptimeS !== undefined ? formatUptime(telemetry.uptimeS) : DASH, tone: "ok" },
  ];
}

/** Length of a GPS trail in metres, using the same flat-earth distance as the simulator. */
export function trailMeters(
  trail: readonly (readonly [number, number])[],
  distance: (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => number,
): number {
  let total = 0;
  for (let i = 1; i < trail.length; i += 1) {
    const a = trail[i - 1];
    const b = trail[i];
    if (!a || !b) continue;
    total += distance({ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] });
  }
  return total;
}

/** Speed limit kept between visits: whole number, 10–100, in steps of 5. */
export function clampSpeedLimit(value: unknown, fallback = 50): number {
  const n = typeof value === "string" ? Number(value) : typeof value === "number" ? value : Number.NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(10, Math.round(n / 5) * 5));
}
