/**
 * Downloading the phone's logs over the call. Mission control opens a reliable data
 * channel of its own, asks once, and gets one zip in pieces. See docs/protocol.md.
 */
export const LOGS_CHANNEL = "logs";

/** An older app never answers; this one says "packing" at once. */
export const LOGS_ANSWER_MS = 10_000;
/** Longest silence once the phone has answered. Packing a full log folder takes a while. */
export const LOGS_QUIET_MS = 90_000;

/** More than the phone keeps (200 MB): anything above is not a log file. */
const MAX_BYTES = 300 * 1024 * 1024;

export type LogProgress =
  | { step: "packing" }
  /** The phone holds the download back while the wheels turn. */
  | { step: "paused"; received: number; size: number }
  | { step: "receiving"; received: number; size: number };

export type LogFile = { name: string; bytes: Uint8Array<ArrayBuffer>[]; size: number };

export function logRequest(hours: number | null): string {
  return JSON.stringify(hours === null ? { t: "logs" } : { t: "logs", hours });
}

/** The name comes from the phone: keep only characters that are safe in a file name. */
export function safeLogName(name: unknown): string {
  const clean = typeof name === "string" ? name.replace(/[^A-Za-z0-9._-]/g, "").replace(/^\.+/, "").slice(0, 80) : "";
  return clean.endsWith(".zip") && clean.length > 4 ? clean : "kevin-logs.zip";
}

const ERRORS: Record<string, string> = {
  empty: "The phone has no logs for that time.",
  failed: "The phone couldn't pack its logs. Try again.",
};

type Result = { progress: LogProgress } | { done: LogFile } | { error: string } | null;

/** Puts the pieces together. Feed it every message of the channel, in order. */
export class LogReceiver {
  private name = "";
  private size = -1;
  private received = 0;
  private chunks: Uint8Array<ArrayBuffer>[] = [];

  accept(data: unknown): Result {
    if (data instanceof ArrayBuffer) return this.chunk(data);
    if (typeof data !== "string") return null;
    let message: unknown;
    try {
      message = JSON.parse(data);
    } catch {
      return null;
    }
    if (typeof message !== "object" || message === null) return null;
    const { t, name, size, reason } = message as Record<string, unknown>;
    if (t === "logs_wait") {
      return this.size < 0
        ? { progress: { step: "packing" } }
        : { progress: { step: "paused", received: this.received, size: this.size } };
    }
    if (t === "logs_error") {
      return { error: ERRORS[typeof reason === "string" ? reason : ""] ?? "The phone couldn't send its logs." };
    }
    if (t === "logs") {
      if (this.size >= 0 || typeof size !== "number" || !Number.isInteger(size) || size < 0 || size > MAX_BYTES) {
        return { error: "The phone sent something I couldn't read." };
      }
      this.name = safeLogName(name);
      this.size = size;
      return { progress: { step: "receiving", received: 0, size } };
    }
    if (t === "logs_end") {
      if (this.size < 0 || this.received !== this.size) return { error: "The logs arrived incomplete. Try again." };
      return { done: { name: this.name, bytes: this.chunks, size: this.size } };
    }
    return null;
  }

  private chunk(data: ArrayBuffer): Result {
    if (this.size < 0 || this.received + data.byteLength > this.size) {
      return { error: "The phone sent something I couldn't read." };
    }
    this.chunks.push(new Uint8Array(data));
    this.received += data.byteLength;
    return { progress: { step: "receiving", received: this.received, size: this.size } };
  }
}

export function progressText(progress: LogProgress): string {
  if (progress.step === "packing") return "The phone is packing its logs…";
  const share = progress.size > 0 ? Math.floor((progress.received / progress.size) * 100) : 0;
  if (progress.step === "paused") return `Waiting while Kevin drives · ${share}%`;
  return `Downloading · ${share}% of ${megabytes(progress.size)}`;
}

export function megabytes(bytes: number): string {
  const mb = bytes / 1_048_576;
  return mb < 0.1 ? "less than 0.1 MB" : `${mb.toFixed(1)} MB`;
}
