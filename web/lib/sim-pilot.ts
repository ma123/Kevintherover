import type { AutoSample, OperatorCommand } from "./protocol.ts";

const COUNTDOWN_MS = 2000;
const SILENT_MS = 2000;
const MAX_SECONDS = 30;
const MAX_SPEED = 60;

/**
 * The simulator's small copy of the phone's Pilot.kt, so mission control can be tried
 * without a phone. A pretend robot always drives straight, so there is no steering here.
 */
export class SimPilot {
  private sample: AutoSample = { mode: "manual", rev: 0, canResume: false, secondsLeft: 0 };
  private task: { speed: number; leftMs: number } | null = null;
  private movesAt = 0;
  private lastTick = 0;
  private heardAt = 0;

  get status(): AutoSample {
    return this.sample;
  }

  command(command: OperatorCommand, now: number): void {
    this.heardAt = now;
    if (command.t === "drive" && (command.l !== 0 || command.r !== 0) && this.sample.mode !== "manual") {
      this.set("manual", "taken_over");
    } else if (command.t === "stop" && !command.soft) {
      const had = this.task !== null;
      this.task = null;
      if (had || this.sample.mode !== "manual") this.set("manual", "stopped");
    } else if (command.t === "auto" && command.id !== this.sample.id) {
      this.sample = { ...this.sample, id: command.id, rev: this.sample.rev + 1 };
      if (command.action === "pause") {
        if (this.sample.mode === "auto") this.set("paused", "asked");
      } else if (this.sample.mode !== "auto") {
        if (command.action === "start") {
          this.task = {
            speed: Math.min(MAX_SPEED, command.speed),
            leftMs: Math.min(MAX_SECONDS, command.seconds) * 1000,
          };
        }
        if (!this.task) return;
        this.movesAt = now + COUNTDOWN_MS;
        this.lastTick = now;
        this.set("auto");
      }
    }
  }

  /** The speed of both wheels right now, or null when Auto does not drive. */
  tick(now: number): number | null {
    if (this.sample.mode !== "auto" || !this.task) return null;
    if (now - this.heardAt > SILENT_MS) {
      this.set("paused", "link");
      return null;
    }
    const dt = now - Math.max(this.lastTick, this.movesAt);
    this.lastTick = now;
    if (now < this.movesAt) return 0;
    this.task.leftMs -= Math.max(0, dt);
    if (this.task.leftMs <= 0) {
      this.task = null;
      this.set("manual", "done");
      return null;
    }
    if (Math.ceil(this.task.leftMs / 1000) !== this.sample.secondsLeft) this.set("auto");
    return this.task.speed;
  }

  private set(mode: AutoSample["mode"], reason?: string): void {
    const next: AutoSample = {
      mode,
      rev: this.sample.rev + 1,
      canResume: mode !== "auto" && this.task !== null,
      secondsLeft: Math.ceil((this.task?.leftMs ?? 0) / 1000),
    };
    if (reason) next.reason = reason;
    if (this.sample.id) next.id = this.sample.id;
    this.sample = next;
  }
}
