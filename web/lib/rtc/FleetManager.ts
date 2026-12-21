import type { CameraFacing, PowerCommand, RobotMode } from "@/lib/protocol";
import type { IceServer } from "@/lib/ice";
import type { EyeUse } from "@/lib/protocol";
import type { LogProgress } from "@/lib/log-transfer";
import type { LogDownload } from "@/lib/rtc/log-download";
import { RobotConnection, type AutoRequest } from "@/lib/rtc/RobotConnection";
import type { SignalingPort } from "@/lib/rtc/port";
import type { ConnectionSnapshot } from "@/lib/rtc/snapshot";

type FleetOptions = {
  signaling: (robotId: string) => SignalingPort;
  iceServers: () => Promise<IceServer[]>;
  onError: (message: string, error: unknown) => void;
};

/** Every online robot gets a call. Drive, talk, and the full picture go to the selected one. */
export class FleetManager {
  private readonly connections = new Map<string, RobotConnection>();
  private readonly snapshots = new Map<string, ConnectionSnapshot>();
  private readonly listeners = new Set<(snapshots: ReadonlyMap<string, ConnectionSnapshot>) => void>();
  private readonly unsubs = new Map<string, () => void>();
  private selected: string | null = null;
  private facing: CameraFacing = "back";
  private mic: MediaStreamTrack | null = null;
  private ptt = false;
  private closed = false;

  constructor(private readonly opts: FleetOptions) {}

  setRoster(ids: string[]): void {
    const want = new Set(ids);
    for (const id of this.connections.keys()) {
      if (!want.has(id)) this.remove(id);
    }
    for (const id of ids) {
      if (!this.connections.has(id)) this.add(id);
    }
  }

  select(id: string | null): void {
    const previous = this.selected;
    // The robot leaving the stage stops now, not when its 500 ms watchdog runs out.
    if (previous && previous !== id) this.connections.get(previous)?.stop();
    this.selected = id;
    for (const [robotId, connection] of this.connections) {
      const chosen = robotId === id;
      connection.setDesiredQuality(chosen ? "full" : "thumb");
      if (!chosen) {
        // The operator's mic is one shared track: only the robot on stage may carry it,
        // or talking to one robot plays on every robot picked before. And the robots
        // off stage stop listening.
        void connection.attachMic(null);
        connection.setRobotMic(false);
      }
      connection.setPtt(chosen && this.ptt);
      if (chosen) {
        connection.setRobotMic(false);
        connection.setCamera(this.facing);
        void connection.attachMic(this.mic);
      }
    }
    this.emit();
  }

  drive(left: number, right: number): void {
    if (!this.selected) return;
    this.connections.get(this.selected)?.drive(left, right);
  }

  /** The operator let go of the controls. A robot driving itself goes on. */
  releaseSelected(): void {
    if (!this.selected) return;
    this.connections.get(this.selected)?.release();
  }

  /** Only the robot on stage: whoever starts Auto has to see where it goes. */
  auto(request: AutoRequest): void {
    if (!this.selected) return;
    this.connections.get(this.selected)?.auto(request);
  }

  setEyes(change: { use?: EyeUse; heightCm?: number }): void {
    if (this.selected) this.connections.get(this.selected)?.setEyes(change);
  }

  /** The page is hidden: every robot driving himself pauses until somebody looks again. */
  pauseUnwatched(): void {
    for (const connection of this.connections.values()) connection.pauseUnwatched();
  }

  stopSelected(): void {
    if (!this.selected) return;
    this.connections.get(this.selected)?.stop();
  }

  power(id: string, command: PowerCommand): void {
    const connection = this.connections.get(id);
    if (!connection) return;
    // Wheels stop before the call goes away.
    if (command.type !== "wake") connection.stop();
    connection.power(command);
  }

  mode(id: string, mode: RobotMode): void {
    this.connections.get(id)?.mode(mode);
  }

  connectBoard(robotId: string, deviceId: string): boolean {
    return this.connections.get(robotId)?.connectBoard(deviceId) ?? false;
  }

  searchBoards(robotId: string): boolean {
    return this.connections.get(robotId)?.searchBoards() ?? false;
  }

  releaseBoard(robotId: string): boolean {
    return this.connections.get(robotId)?.releaseBoard() ?? false;
  }

  downloadLogs(id: string, hours: number | null, onProgress: (progress: LogProgress) => void): LogDownload | null {
    return this.connections.get(id)?.downloadLogs(hours, onProgress) ?? null;
  }

  takeOver(id: string): void {
    this.connections.get(id)?.takeOver();
  }

  stopAll(): void {
    for (const connection of this.connections.values()) connection.stop();
  }

  setHear(on: boolean): void {
    if (this.selected) this.connections.get(this.selected)?.setRobotMic(on);
  }

  /** The lamp belongs to one robot: only the one on stage is switched. */
  setTorch(on: boolean): void {
    if (this.selected) this.connections.get(this.selected)?.setTorch(on);
  }

  setFacing(facing: CameraFacing): void {
    this.facing = facing;
    if (this.selected) this.connections.get(this.selected)?.setCamera(facing);
  }

  async attachMic(track: MediaStreamTrack | null): Promise<void> {
    this.mic = track;
    if (track) track.enabled = this.ptt;
    if (this.selected) await this.connections.get(this.selected)?.attachMic(track);
  }

  setPtt(on: boolean): void {
    this.ptt = on;
    if (this.mic) this.mic.enabled = on;
    if (this.selected) this.connections.get(this.selected)?.setPtt(on);
  }

  subscribe(listener: (snapshots: ReadonlyMap<string, ConnectionSnapshot>) => void): () => void {
    this.listeners.add(listener);
    listener(new Map(this.snapshots));
    return () => {
      this.listeners.delete(listener);
    };
  }

  close(unloading = false): void {
    this.closed = true;
    for (const connection of this.connections.values()) connection.close(unloading);
    for (const unsubscribe of this.unsubs.values()) unsubscribe();
    this.connections.clear();
    this.unsubs.clear();
    if (this.mic) {
      this.mic.stop();
      this.mic = null;
    }
  }

  private add(robotId: string): void {
    const connection = new RobotConnection(
      robotId,
      this.opts.signaling(robotId),
      this.opts.iceServers,
      this.opts.onError,
    );
    this.connections.set(robotId, connection);
    this.unsubs.set(
      robotId,
      connection.subscribe((snapshot) => {
        this.snapshots.set(robotId, snapshot);
        this.emit();
      }),
    );
    connection.start();
    if (this.selected === robotId) connection.setDesiredQuality("full");
    if (this.closed) connection.close();
  }

  private remove(robotId: string): void {
    this.unsubs.get(robotId)?.();
    this.unsubs.delete(robotId);
    this.connections.get(robotId)?.close();
    this.connections.delete(robotId);
    this.snapshots.delete(robotId);
    if (this.selected === robotId) this.selected = null;
    this.emit();
  }

  private emit(): void {
    const copy = new Map(this.snapshots);
    for (const listener of this.listeners) listener(copy);
  }
}
