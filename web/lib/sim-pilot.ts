import type { AutoSample, OperatorCommand } from "./protocol.ts";
import { ROUTE_ARRIVE_M, ROUTE_MAX_LEG_M, ROUTE_MAX_TOTAL_M, legMeters, routeMeters, type RoutePoint } from "./route.ts";
import { STOP_ROOM_M } from "./view.ts";
import { metersBetween, type SimPose } from "./sim-motion.ts";

const COUNTDOWN_MS = 2000;
const SILENT_MS = 2000;
const BLOCKED_MS = 20_000;
const MAX_SECONDS = 30;
const MAX_SPEED = 60;

type Task = { speed: number; leftMs: number; route: RoutePoint[]; next: number };
type SimWheels = { l: number; r: number };

/**
 * The simulator's small copy of the phone's Pilot.kt, so mission control can be tried
 * without a phone. A pretend robot always drives straight and knows exactly where it is
 * and where north is; the real difficulties are tested in RouteTest.kt.
 */
export class SimPilot {
  private sample: AutoSample = { mode: "manual", rev: 0, canResume: false, secondsLeft: 0, routes: true, north: true };
  private task: Task | null = null;
  private metersLeft = 0;
  private movesAt = 0;
  private lastTick = 0;
  private heardAt = 0;
  private blockedAt: number | null = null;

  get status(): AutoSample {
    return this.sample;
  }

  command(command: OperatorCommand, now: number, pose?: SimPose): void {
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
          const speed = Math.min(MAX_SPEED, command.speed);
          if ("route" in command) {
            const route = command.route.map(([lat, lon]) => ({ lat, lon }));
            if (!pose) return;
            const legs = legMeters(pose, route);
            if (legs.some((leg) => leg > ROUTE_MAX_LEG_M * 1.1) || routeMeters(pose, route) > ROUTE_MAX_TOTAL_M * 1.1) {
              this.set("manual", "far");
              return;
            }
            this.task = { speed, leftMs: Number.POSITIVE_INFINITY, route, next: 0 };
            this.metersLeft = routeMeters(pose, route);
          } else {
            this.task = { speed, leftMs: Math.min(MAX_SECONDS, command.seconds) * 1000, route: [], next: 0 };
          }
        }
        if (!this.task) return;
        this.movesAt = now + COUNTDOWN_MS;
        this.lastTick = now;
        this.set("auto");
      }
    }
  }

  /** Both wheels right now, or null when Auto does not drive. ahead: free metres, null without the brake. */
  tick(now: number, pose?: SimPose, ahead: number | null = null): SimWheels | null {
    const task = this.task;
    if (this.sample.mode !== "auto" || !task) return null;
    if (now - this.heardAt > SILENT_MS) {
      this.set("paused", "link");
      return null;
    }
    const dt = now - Math.max(this.lastTick, this.movesAt);
    this.lastTick = now;
    if (now < this.movesAt) return { l: 0, r: 0 };
    if (ahead !== null && ahead < STOP_ROOM_M) {
      this.blockedAt ??= now;
      if (now - this.blockedAt >= BLOCKED_MS) {
        this.blockedAt = null;
        this.set("paused", "blocked");
        return null;
      }
      if (this.sample.phase !== "blocked") this.set("auto", undefined, "blocked");
      return { l: 0, r: 0 };
    }
    this.blockedAt = null;
    if (this.sample.phase === "blocked") this.set("auto");
    if (task.route.length > 0) return pose ? this.follow(task, pose) : { l: 0, r: 0 };
    task.leftMs -= Math.max(0, dt);
    if (task.leftMs <= 0) {
      this.task = null;
      this.set("manual", "done");
      return null;
    }
    if (Math.ceil(task.leftMs / 1000) !== this.sample.secondsLeft) this.set("auto");
    return { l: task.speed, r: task.speed };
  }

  private follow(task: Task, pose: SimPose): SimWheels | null {
    while (task.next < task.route.length && metersBetween(pose, task.route[task.next]!) <= ROUTE_ARRIVE_M) task.next += 1;
    const target = task.route[task.next];
    if (!target) {
      this.task = null;
      this.set("manual", "arrived");
      return null;
    }
    this.metersLeft = routeMeters(pose, task.route.slice(task.next));
    const north = target.lat - pose.lat;
    const east = (target.lon - pose.lon) * Math.cos((pose.lat * Math.PI) / 180);
    const turn = ((((Math.atan2(east, north) * 180) / Math.PI - pose.headingDeg) % 360) + 540) % 360 - 180;
    const turning = Math.abs(turn) > 25;
    const phase = turning ? "turn" : undefined;
    if (Math.ceil(this.metersLeft) !== this.sample.metersLeft || phase !== this.sample.phase) this.set("auto", undefined, phase);
    if (turning) return turn > 0 ? { l: 20, r: 0 } : { l: 0, r: 20 };
    const steer = Math.max(-task.speed, Math.min(task.speed, Math.round(turn * 0.3)));
    return { l: Math.min(100, task.speed + steer), r: Math.min(100, task.speed - steer) };
  }

  private set(mode: AutoSample["mode"], reason?: string, phase?: string): void {
    const task = this.task;
    const route = task !== null && task.route.length > 0;
    const next: AutoSample = {
      mode,
      rev: this.sample.rev + 1,
      canResume: mode !== "auto" && task !== null,
      secondsLeft: route ? 0 : Math.ceil((task?.leftMs ?? 0) / 1000),
      routes: true,
      north: true,
    };
    if (route) {
      next.points = task.route.length;
      next.point = task.next + 1;
      next.metersLeft = Math.ceil(this.metersLeft);
    }
    if (phase) next.phase = phase;
    if (reason) next.reason = reason;
    if (this.sample.id) next.id = this.sample.id;
    this.sample = next;
  }
}
