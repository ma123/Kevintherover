import { nextBackoffMs } from "@/lib/drive";
import type { IceServer } from "@/lib/ice";
import type { LogProgress } from "@/lib/log-transfer";
import {
  DATA_CHANNEL,
  DRIVE_HZ,
  STOP_REPEATS,
  parseRobotMessage,
  type AutoSample,
  type EyeUse,
  type CameraFacing,
  type OperatorCommand,
  type PowerCommand,
  type RobotMode,
  type QualityLevel,
  type RobotPresence,
  type SignalMessage,
} from "@/lib/protocol";
import { CandidateBuffer } from "@/lib/rtc/candidates";
import { downloadLogs, type LogDownload } from "@/lib/rtc/log-download";
import type { SignalingPort } from "@/lib/rtc/port";
import { emptySnapshot, type ConnectionSnapshot } from "@/lib/rtc/snapshot";

/** How long the browser waits for the phone's answer before it tries the call again. */
const ANSWER_TIMEOUT_MS = 15_000;
/** A robot busy with another window is asked again this often, in case that window left. */
const BUSY_RETRY_MS = 15_000;

/** A request for Auto is repeated this often, and given up after this many times. */
const AUTO_REPEAT_MS = 250;
const AUTO_TRIES = 12;
/** "Still here" while Kevin drives himself; he pauses after 2 s without it. */
const WATCH_MS = 500;

export type AutoRequest =
  | { action: "start"; speed: number; seconds: number }
  | { action: "start"; speed: number; route: [number, number][] }
  | { action: "pause" | "resume" };

type Listener = (snapshot: ConnectionSnapshot) => void;

/**
 * One operator-side call. The operator is always the offerer.
 * Remote ICE candidates wait until the answer is applied.
 */
export class RobotConnection {
  private snapshot: ConnectionSnapshot;
  private readonly listeners = new Set<Listener>();
  private readonly candidates = new CandidateBuffer<RTCIceCandidateInit>();
  private readonly outbox: SignalMessage[] = [];
  private token = 0;
  private closed = false;
  private online = false;
  private joined = false;
  private session: string | null = null;
  /**
   * The call just torn down. On a takeover the phone closes it over WebRTC at once, and
   * its "replaced" bye comes later through Supabase, after this page already counts the
   * call as dropped and is about to call back.
   */
  private endedSession: string | null = null;
  private pc: RTCPeerConnection | null = null;
  private channel: RTCDataChannel | null = null;
  private logs: LogDownload | null = null;
  private audioSender: RTCRtpSender | null = null;
  private remote = new MediaStream();
  private pipStream = new MediaStream();
  private pipSlot: RTCRtpTransceiver | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private stopTimer: ReturnType<typeof setInterval> | null = null;
  /** Number of the last drive or stop sent, so the phone can drop one that arrives late. */
  private sequence = 0;
  private autoTimer: ReturnType<typeof setInterval> | null = null;
  private autoId: string | null = null;
  private watchTimer: ReturnType<typeof setInterval> | null = null;
  private disconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private answerTimer: ReturnType<typeof setTimeout> | null = null;
  private failCount = 0;
  private announced = false;
  private desired: QualityLevel = "thumb";
  private micOn = false;
  private torchOn = false;
  private facing: CameraFacing = "back";
  private micTrack: MediaStreamTrack | null = null;
  private ptt = false;
  private pendingPing: number | null = null;
  private takeover = false;

  constructor(
    robotId: string,
    private readonly signaling: SignalingPort,
    private readonly iceServers: () => Promise<IceServer[]>,
    private readonly onError: (message: string, error: unknown) => void,
  ) {
    this.snapshot = emptySnapshot(robotId);
  }

  start(): void {
    this.signaling.start({
      onSignal: (message) => {
        void this.onSignal(message);
      },
      onRobotPresence: (presence) => this.onPresence(presence),
      onStatus: (status) => {
        if (status === "joined") {
          this.trace("joined the signal channel");
          this.joined = true;
          this.flushOutbox();
          if (this.online) void this.openPeer();
          return;
        }
        if (status === "error") {
          this.onError("The signal channel dropped. I'll keep trying.", new Error("signal"));
        }
      },
    });
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  setDesiredQuality(level: QualityLevel): void {
    this.desired = level;
    this.sendCommand({ t: "quality", level });
  }

  /** Ask the phone to connect to a Bluetooth device from its nearby list. */
  connectBoard(id: string): boolean {
    if (this.snapshot.link !== "live") return false;
    this.trace(`board pick ${id}`);
    this.sendCommand({ t: "board", id });
    return true;
  }

  /** Keep the board, but list what else the phone hears for a while. */
  searchBoards(): boolean {
    if (this.snapshot.link !== "live") return false;
    this.trace("board search");
    this.sendCommand({ t: "board_search" });
    return true;
  }

  /** Let go of the motor board so another robot can take it. Wheels stop first. */
  releaseBoard(): boolean {
    if (this.snapshot.link !== "live") return false;
    this.trace("board release");
    this.stop();
    this.sendCommand({ t: "board_release" });
    return true;
  }

  setEyes(change: { use?: EyeUse; heightCm?: number }): void {
    if (this.snapshot.link !== "live") return;
    // Telemetry shows what the phone took over; a lost one is simply pressed again.
    this.sendCommand({ t: "eye", ...change });
  }

  /** The phone's logs of the last hours (null: all). Null when no call is live. */
  downloadLogs(hours: number | null, onProgress: (progress: LogProgress) => void): LogDownload | null {
    if (this.snapshot.link !== "live" || !this.pc) return null;
    this.trace("log download");
    // One at a time, as on the phone.
    this.logs?.cancel("Another download started.");
    this.logs = downloadLogs(this.pc, hours, onProgress);
    return this.logs;
  }

  setRobotMic(on: boolean): void {
    this.micOn = on;
    this.sendCommand({ t: "mic", on });
  }

  setTorch(on: boolean): void {
    this.torchOn = on;
    this.sendCommand({ t: "torch", on });
  }

  setCamera(facing: CameraFacing): void {
    this.facing = facing;
    this.sendCommand({ t: "cam", facing });
  }

  drive(left: number, right: number): void {
    // The operator drives again: a stop still repeating would cut the new drive.
    this.clearStopRepeats();
    // Taking the controls also takes back a request for Auto still on its way.
    this.endAutoAsk(null);
    this.sendCommand({ t: "drive", l: left, r: right, n: this.nextSequence() });
  }

  /** Sends stop now and again on the next drive ticks, in case a packet is lost. */
  stop(): void {
    this.endAutoAsk(null);
    this.repeatStop(false);
  }

  /** The operator let go of the controls. Ends their drive; Auto goes on. */
  release(): void {
    // A real stop still on its way must not turn into a soft one.
    if (this.stopTimer) return;
    this.repeatStop(true);
  }

  private repeatStop(soft: boolean): void {
    this.clearStopRepeats();
    const send = () =>
      this.sendCommand(
        soft ? { t: "stop", n: this.nextSequence(), soft: true } : { t: "stop", n: this.nextSequence() },
      );
    send();
    let left = STOP_REPEATS - 1;
    if (left <= 0) return;
    this.stopTimer = setInterval(() => {
      send();
      left -= 1;
      if (left <= 0) this.clearStopRepeats();
    }, 1000 / DRIVE_HZ);
  }

  /**
   * Asks for Auto, a pause, or going on. The channel can lose it, so it is repeated with
   * the same id until the phone answers. Every repeat has a new number: a stop pressed
   * meanwhile is always newer than what was sent before it, and ends the repeating.
   */
  auto(request: AutoRequest): void {
    if (this.snapshot.link !== "live") return;
    this.endAutoAsk("waiting");
    this.clearStopRepeats();
    const id = crypto.randomUUID();
    this.autoId = id;
    this.trace(`auto ${request.action}`);
    let tries = 0;
    const send = () => {
      if (tries >= AUTO_TRIES) {
        this.endAutoAsk("failed");
        // It may still have arrived, with only the answers lost. Nobody knows: stop.
        if (request.action !== "pause") this.repeatStop(false);
        return;
      }
      tries += 1;
      const n = this.nextSequence();
      this.sendCommand(
        { t: "auto", ...request, id, n },
      );
    };
    this.autoTimer = setInterval(send, AUTO_REPEAT_MS);
    send();
  }

  /** Pauses Auto when the page is hidden. The phone also pauses on its own once "watch" stops. */
  pauseUnwatched(): void {
    // Also while a start is still being asked: it may arrive after the page went away.
    if (this.snapshot.auto?.mode !== "auto" && !this.autoId) return;
    this.trace("page hidden, pausing Auto");
    this.auto({ action: "pause" });
  }

  /** "Still here" goes out only while somebody can see the page. */
  private sendWatch(): void {
    if (typeof document !== "undefined" && document.hidden) return;
    this.sendCommand({ t: "watch" });
  }

  private endAutoAsk(result: ConnectionSnapshot["autoAsk"]): void {
    if (this.autoTimer) clearInterval(this.autoTimer);
    this.autoTimer = null;
    this.autoId = null;
    if (this.snapshot.autoAsk !== result) this.publish({ autoAsk: result });
  }

  private onAuto(sample: AutoSample): void {
    // The channel does not keep the order: an older state must not come back.
    const known = this.snapshot.auto;
    if (known && sample.rev < known.rev) return;
    if (this.autoId && sample.id === this.autoId) this.endAutoAsk(null);
    this.publish({ auto: sample });
    if (sample.mode === "auto") {
      // Only while the page is visible: a hidden page means nobody sees where he goes, and
      // without "watch" the phone pauses him after 2 s even if the pause below is lost.
      this.sendWatch();
      this.watchTimer ??= setInterval(() => this.sendWatch(), WATCH_MS);
    } else {
      this.stopWatch();
    }
  }

  private stopWatch(): void {
    if (this.watchTimer) clearInterval(this.watchTimer);
    this.watchTimer = null;
  }

  async attachMic(track: MediaStreamTrack | null): Promise<void> {
    this.micTrack = track;
    if (track) track.enabled = this.ptt;
    try {
      await this.audioSender?.replaceTrack(track);
    } catch (error) {
      this.onError("I couldn't attach the microphone.", error);
    }
  }

  setPtt(on: boolean): void {
    this.ptt = on;
    if (this.micTrack) this.micTrack.enabled = on;
  }

  /** Wake, standby, or off. Goes over the channel, so it reaches a robot with no call. */
  power(command: PowerCommand): void {
    if (this.closed) return;
    this.trace(`power ${command.type}`);
    this.signaling.sendPower(command);
  }

  /** Robot or camera. Goes over the channel, so it reaches a robot with no call. */
  mode(mode: RobotMode): void {
    if (this.closed) return;
    this.trace(`mode ${mode}`);
    // Wheels stop before driving goes away.
    if (mode === "camera") this.stop();
    this.signaling.sendMode(mode);
  }

  /** Calls the robot even if another window is driving it; that window gets bumped. */
  takeOver(): void {
    if (this.closed || !this.online || !this.joined) return;
    this.trace("taking over from another window");
    this.clearReconnect();
    this.takeover = true;
    void this.openPeer();
  }

  /** unloading: the page is going away (pagehide), so the bye also goes over HTTP. */
  close(unloading = false): void {
    if (unloading && this.session && this.joined) {
      this.signaling.sendOnUnload?.({ type: "bye", session: this.session });
    }
    this.closed = true;
    this.teardownPeer(true);
    this.signaling.close();
    this.publish({ link: "offline", online: false, stream: null, pip: null });
  }

  private onPresence(presence: RobotPresence): void {
    // A robot on standby is in the channel but takes no call: treat it as not callable.
    const online = presence.online && !presence.standby;
    if (online !== this.online) this.trace(online ? "robot is awake in the channel" : "robot is not callable");
    this.online = online;
    this.publish({ online, standby: presence.online && presence.standby });
    if (!online) {
      this.failCount = 0;
      this.clearReconnect();
      this.teardownPeer(true);
      this.publish({ link: "offline", error: null });
      return;
    }
    if (this.joined && !this.pc && !this.reconnectTimer) void this.openPeer();
  }

  private async openPeer(): Promise<void> {
    if (this.closed || !this.online || !this.joined) return;
    this.teardownPeer(false);
    const token = this.token;
    const session = crypto.randomUUID();
    this.session = session;
    this.publish({
      link: this.failCount > 0 ? "reconnecting" : "connecting",
      error: null,
    });

    try {
      const iceServers = await this.iceServers();
      if (token !== this.token || this.closed) return;
      const pc = new RTCPeerConnection({ iceServers });
      this.pc = pc;
      // Two picture slots: the first is the big picture, the second the phone's other
      // camera. A phone that can't run both (or an older app) leaves the second empty.
      pc.addTransceiver("video", { direction: "recvonly" });
      this.pipSlot = pc.addTransceiver("video", { direction: "recvonly" });
      const audio = pc.addTransceiver("audio", { direction: "sendrecv" });
      this.audioSender = audio.sender;
      if (this.micTrack) {
        this.micTrack.enabled = this.ptt;
        await audio.sender.replaceTrack(this.micTrack);
      }

      const channel = pc.createDataChannel(DATA_CHANNEL.label, {
        ordered: DATA_CHANNEL.ordered,
        maxRetransmits: DATA_CHANNEL.maxRetransmits,
      });
      this.bindChannel(channel);

      pc.onicecandidate = (event) => {
        if (!event.candidate || token !== this.token) return;
        this.sendSignal({
          type: "candidate",
          session,
          from: "operator",
          candidate: event.candidate.candidate,
          sdpMid: event.candidate.sdpMid,
          sdpMLineIndex: event.candidate.sdpMLineIndex,
        });
      };
      pc.ontrack = (event) => {
        if (token !== this.token) return;
        if (event.transceiver === this.pipSlot) {
          const track = event.track;
          this.pipStream.addTrack(track);
          // Only show the small picture while frames arrive; the phone may drop it mid-call.
          track.onmute = () => {
            if (token === this.token) this.publish({ pip: null });
          };
          track.onunmute = () => {
            if (token === this.token) this.publish({ pip: this.pipStream });
          };
          if (!track.muted) this.publish({ pip: this.pipStream });
          return;
        }
        this.remote.addTrack(event.track);
        this.publish({ stream: this.remote });
      };
      pc.oniceconnectionstatechange = () => {
        if (token === this.token) this.trace(`ice ${pc.iceConnectionState}`);
      };
      pc.onconnectionstatechange = () => {
        if (token !== this.token) return;
        this.trace(`call ${pc.connectionState}`);
        if (pc.connectionState === "connected") this.markLive();
        if (pc.connectionState === "failed") this.failPeer("The call dropped. Reconnecting.");
        if (pc.connectionState === "disconnected") {
          this.disconnectTimer = setTimeout(() => {
            if (token === this.token && pc.connectionState === "disconnected") {
              this.failPeer("The call went quiet. Reconnecting.");
            }
          }, 3000);
        }
      };

      const offer = await pc.createOffer();
      if (token !== this.token) return;
      await pc.setLocalDescription(offer);
      this.sendSignal(
        this.takeover
          ? { type: "offer", session, sdp: offer.sdp ?? "", takeover: true }
          : { type: "offer", session, sdp: offer.sdp ?? "" },
      );
      this.trace("offer sent, waiting for the answer", {
        session,
        iceServers: iceServers.map((server) => server.urls),
      });
      // Without an answer the call would sit in "connecting" forever. Try again instead.
      this.answerTimer = setTimeout(() => {
        if (token !== this.token || this.pc?.remoteDescription) return;
        this.trace("no answer from the robot");
        this.failPeer("Kevin didn't answer the call. Trying again.");
      }, ANSWER_TIMEOUT_MS);
    } catch (error) {
      if (token !== this.token) return;
      this.onError("I couldn't start the call.", error);
      this.failPeer("I couldn't start the call.");
    }
  }

  private bindChannel(channel: RTCDataChannel): void {
    this.channel = channel;
    channel.onopen = () => this.markLive();
    channel.onmessage = (event) => this.onData(event.data);
    channel.onclose = () => {
      if (this.session && !this.closed) this.failPeer("The control channel closed.");
    };
  }

  private markLive(): void {
    this.takeover = false;
    if (this.snapshot.link !== "live") {
      this.failCount = 0;
      this.publish({ link: "live", error: null });
    }
    // The call can report "connected" before the control channel opens. Commands sent
    // then are dropped, so announce on the channel's open instead.
    if (this.announced || this.channel?.readyState !== "open") return;
    this.announced = true;
    this.sendCommand({ t: "quality", level: this.desired });
    this.sendCommand({ t: "mic", on: this.micOn });
    // The phone puts the lamp out at the end of every call; a reconnect lights it again.
    if (this.torchOn) this.sendCommand({ t: "torch", on: true });
    this.sendCommand({ t: "cam", facing: this.facing });
    this.startPing();
  }

  private async onSignal(message: SignalMessage): Promise<void> {
    if (this.closed) return;
    if (message.type === "bye" && message.reason && message.session === this.endedSession) {
      // Taken over (or refused) after the call already closed here: do not call back,
      // or this window takes Kevin straight back from the one that just took him.
      this.endedSession = null;
      this.markBusy(message.reason);
      return;
    }
    if (message.session !== this.session || !this.pc) return;
    try {
      if (message.type === "answer") {
        this.trace("answer received");
        await this.pc.setRemoteDescription({ type: "answer", sdp: message.sdp });
        for (const candidate of this.candidates.flush()) {
          await this.pc.addIceCandidate(candidate);
        }
        return;
      }
      if (message.type === "candidate" && message.from === "robot" && message.candidate) {
        const init: RTCIceCandidateInit = {
          candidate: message.candidate,
          sdpMid: message.sdpMid,
          sdpMLineIndex: message.sdpMLineIndex,
        };
        const ready = this.candidates.push(init);
        if (ready) await this.pc.addIceCandidate(ready);
        return;
      }
      if (message.type === "bye" && message.reason) {
        this.markBusy(message.reason);
        return;
      }
      if (message.type === "bye") this.failPeer("The robot left the call. Reconnecting.");
    } catch (error) {
      this.onError("The call got confused.", error);
      this.failPeer("The call got confused. Reconnecting.");
    }
  }

  private onData(data: unknown): void {
    let parsed: unknown = null;
    try {
      parsed = typeof data === "string" ? (JSON.parse(data) as unknown) : null;
    } catch {
      return;
    }
    const message = parseRobotMessage(parsed);
    if (!message) return;
    if (message.t === "telemetry") {
      this.publish({ telemetry: message });
      if (message.auto) this.onAuto(message.auto);
      return;
    }
    if (message.t === "auto") {
      this.onAuto(message.auto);
      return;
    }
    if (message.t === "event") {
      this.publish({ event: message });
      return;
    }
    if (message.ts === this.pendingPing) {
      this.publish({ pingMs: Math.max(0, Date.now() - message.ts) });
    }
  }

  /** Another window drives this robot. Don't fight it: wait, ask again later, or take over. */
  private markBusy(reason: "busy" | "replaced"): void {
    this.trace(reason === "busy" ? "robot is busy with another window" : "another window took over");
    this.teardownPeer(false);
    this.takeover = false;
    this.failCount = 0;
    this.publish({
      link: "busy",
      error:
        reason === "busy"
          ? "Kevin is being driven from another window."
          : "Another window took over Kevin.",
    });
    const token = this.token;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.token === token && this.online && !this.closed) void this.openPeer();
    }, BUSY_RETRY_MS);
  }

  private failPeer(message: string): void {
    if (this.closed) return;
    this.teardownPeer(true);
    const token = this.token;
    if (!this.online) {
      this.publish({ link: "offline", error: null });
      return;
    }
    this.failCount += 1;
    this.publish({ link: "reconnecting", error: message });
    this.reconnectTimer = setTimeout(() => {
      if (this.token === token && this.online && !this.closed) void this.openPeer();
    }, nextBackoffMs(this.failCount - 1));
  }

  private teardownPeer(sendBye: boolean): void {
    this.token += 1;
    this.clearReconnect();
    this.stopPing();
    this.clearStopRepeats();
    this.endAutoAsk(null);
    this.stopWatch();
    if (this.disconnectTimer) clearTimeout(this.disconnectTimer);
    this.disconnectTimer = null;
    if (this.answerTimer) clearTimeout(this.answerTimer);
    this.answerTimer = null;
    this.announced = false;
    if (sendBye && this.session) this.sendSignal({ type: "bye", session: this.session });
    if (this.session) this.endedSession = this.session;
    this.session = null;
    // Closing the call from this side does not fire the channel's own close event.
    this.logs?.cancel("The call dropped. Try again once Kevin is live.");
    this.logs = null;
    this.channel?.close();
    this.channel = null;
    this.pc?.close();
    this.pc = null;
    this.audioSender = null;
    this.remote = new MediaStream();
    this.pipStream = new MediaStream();
    this.pipSlot = null;
    this.candidates.reset();
    this.publish({ stream: null, pip: null, auto: null });
  }

  private sendCommand(command: OperatorCommand): void {
    if (!this.channel || this.channel.readyState !== "open") return;
    try {
      this.channel.send(JSON.stringify(command));
    } catch (error) {
      this.onError("I couldn't send that command.", error);
    }
  }

  private sendSignal(message: SignalMessage): void {
    if (!this.joined) {
      this.outbox.push(message);
      return;
    }
    this.signaling.send(message);
  }

  private flushOutbox(): void {
    const queued = this.outbox.splice(0);
    for (const message of queued) this.signaling.send(message);
  }

  private startPing(): void {
    this.stopPing();
    this.pingTimer = setInterval(() => {
      this.pendingPing = Date.now();
      this.sendCommand({ t: "ping", ts: this.pendingPing });
    }, 5000);
  }

  private stopPing(): void {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = null;
  }

  private nextSequence(): number {
    this.sequence += 1;
    return this.sequence;
  }

  private clearStopRepeats(): void {
    if (this.stopTimer) clearInterval(this.stopTimer);
    this.stopTimer = null;
  }

  private clearReconnect(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  /** Step-by-step call log in the browser console, prefixed so it is easy to filter. */
  private trace(step: string, detail?: unknown): void {
    const id = this.snapshot.robotId.slice(0, 8);
    if (detail === undefined) console.info(`[kevin ${id}] ${step}`);
    else console.info(`[kevin ${id}] ${step}`, detail);
  }

  private publish(patch: Partial<ConnectionSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener(this.snapshot);
  }
}
