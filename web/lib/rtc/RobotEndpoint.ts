import {
  DATA_CHANNEL,
  parseOperatorCommand,
  type OperatorCommand,
  type QualityLevel,
  type RobotMessage,
  type SignalMessage,
} from "@/lib/protocol";
import type { IceServer } from "@/lib/ice";
import { LOGS_CHANNEL } from "@/lib/log-transfer";
import { CandidateBuffer } from "@/lib/rtc/candidates";
import type { SignalingPort } from "@/lib/rtc/port";
import { readOutboundVideo, type OutboundVideoStats } from "@/lib/rtc/media-stats";
import { applyCaptureQuality } from "@/lib/rtc/quality";

type EndpointOptions = {
  signaling: SignalingPort;
  iceServers: () => Promise<IceServer[]>;
  localTracks: () => Promise<MediaStreamTrack[]>;
  onCommand: (command: OperatorCommand) => void;
  onAudio: (stream: MediaStream | null) => void;
  onLink: (link: "waiting" | "live") => void;
  onError: (message: string, error: unknown) => void;
};

/**
 * Robot-side call. A newer offer from the operator replaces the current one.
 * Candidates that arrive before the offer, or before the offer is applied, are queued.
 */
export class RobotEndpoint {
  private pc: RTCPeerConnection | null = null;
  private channel: RTCDataChannel | null = null;
  private session: string | null = null;
  private localStream: MediaStream | null = null;
  private readonly candidates = new CandidateBuffer<RTCIceCandidateInit>();
  private readonly early = new Map<string, RTCIceCandidateInit[]>();
  private joined = false;
  private closed = false;
  private quality: QualityLevel = "thumb";
  private readonly outbox: SignalMessage[] = [];
  private previousBytes = 0;
  private previousMs = 0;

  constructor(private readonly opts: EndpointOptions) {}

  start(): void {
    this.opts.signaling.start({
      onSignal: (message) => {
        void this.onSignal(message);
      },
      onRobotPresence: () => undefined,
      onStatus: (status) => {
        if (status === "joined") {
          this.joined = true;
          const queued = this.outbox.splice(0);
          for (const message of queued) this.opts.signaling.send(message);
          return;
        }
        if (status === "error") {
          this.opts.onError("The signal channel dropped. I'll keep trying.", new Error("signal"));
        }
      },
    });
  }

  async readVideoStats(): Promise<OutboundVideoStats> {
    const empty: OutboundVideoStats = {
      bitrateKbps: 0,
      fps: 0,
      width: 0,
      height: 0,
      lossPct: 0,
      rttMs: 0,
    };
    if (!this.pc) return empty;
    const rows: {
      type?: string;
      kind?: string;
      bytesSent?: number;
      framesPerSecond?: number;
      frameWidth?: number;
      frameHeight?: number;
      roundTripTime?: number;
      fractionLost?: number;
    }[] = [];
    const report = await this.pc.getStats();
    report.forEach((stat) => {
      const row = stat as {
        type?: string;
        kind?: string;
        bytesSent?: number;
        framesPerSecond?: number;
        frameWidth?: number;
        frameHeight?: number;
        roundTripTime?: number;
        fractionLost?: number;
      };
      rows.push(row);
    });
    const now = Date.now();
    const read = readOutboundVideo(rows, this.previousBytes, this.previousMs, now);
    this.previousBytes = read.bytes;
    this.previousMs = now;
    return read.stats;
  }

  send(message: RobotMessage): void {
    if (!this.channel || this.channel.readyState !== "open") return;
    try {
      this.channel.send(JSON.stringify(message));
    } catch (error) {
      this.opts.onError("I couldn't send telemetry.", error);
    }
  }

  async replaceVideo(track: MediaStreamTrack): Promise<void> {
    const previous = this.localStream?.getVideoTracks()[0];
    if (this.localStream && previous) {
      this.localStream.removeTrack(previous);
      previous.stop();
      this.localStream.addTrack(track);
    } else {
      this.localStream = new MediaStream([track]);
    }
    const sender = this.pc?.getSenders().find((item) => item.track?.kind === "video");
    if (sender) await sender.replaceTrack(track);
    else this.pc?.addTrack(track, this.localStream);
    await this.applyQuality(this.quality);
  }

  setMicEnabled(on: boolean): void {
    this.localStream?.getAudioTracks().forEach((track) => {
      track.enabled = on;
    });
  }

  close(): void {
    this.closed = true;
    if (this.session) this.sendSignal({ type: "bye", session: this.session });
    this.hangup();
    this.opts.signaling.close();
    this.opts.onAudio(null);
    this.opts.onLink("waiting");
  }

  private async onSignal(message: SignalMessage): Promise<void> {
    if (this.closed) return;
    try {
      if (message.type === "offer") {
        await this.acceptOffer(message.session, message.sdp);
        return;
      }
      if (message.type === "candidate" && message.from === "operator" && message.candidate) {
        this.takeCandidate(message.session, {
          candidate: message.candidate,
          sdpMid: message.sdpMid,
          sdpMLineIndex: message.sdpMLineIndex,
        });
        return;
      }
      if (message.type === "bye" && message.session === this.session) {
        this.hangup();
        this.opts.onCommand({ t: "stop" });
        this.opts.onLink("waiting");
      }
    } catch (error) {
      this.opts.onError("I couldn't answer the call.", error);
    }
  }

  private async acceptOffer(session: string, sdp: string): Promise<void> {
    this.hangup();
    this.candidates.reset();
    this.session = session;
    const iceServers = await this.opts.iceServers();
    if (this.closed || this.session !== session) return;

    const pc = new RTCPeerConnection({ iceServers });
    this.pc = pc;
    pc.onicecandidate = (event) => {
      if (!event.candidate || this.session !== session) return;
      this.sendSignal({
        type: "candidate",
        session,
        from: "robot",
        candidate: event.candidate.candidate,
        sdpMid: event.candidate.sdpMid,
        sdpMLineIndex: event.candidate.sdpMLineIndex,
      });
    };
    pc.ontrack = (event) => {
      if (event.track.kind !== "audio") return;
      this.opts.onAudio(event.streams[0] ?? new MediaStream([event.track]));
    };
    pc.ondatachannel = (event) => {
      if (event.channel.label === LOGS_CHANNEL) {
        answerWithSampleLogs(event.channel);
        return;
      }
      if (event.channel.label !== DATA_CHANNEL.label) return;
      this.channel = event.channel;
      event.channel.onmessage = (incoming) => this.onData(incoming.data);
      event.channel.onopen = () => this.opts.onLink("live");
      event.channel.onclose = () => {
        this.opts.onCommand({ t: "stop" });
        this.opts.onLink("waiting");
      };
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        this.opts.onCommand({ t: "stop" });
        this.opts.onLink("waiting");
      }
    };

    await pc.setRemoteDescription({ type: "offer", sdp });
    let tracks: MediaStreamTrack[] = [];
    try {
      tracks = await this.opts.localTracks();
    } catch (error) {
      this.opts.onError("I couldn't open the camera. I'll still take commands.", error);
    }
    if (this.session !== session) {
      tracks.forEach((track) => track.stop());
      return;
    }
    this.localStream = new MediaStream(tracks);
    for (const track of tracks) pc.addTrack(track, this.localStream);

    const queued = [...(this.early.get(session) ?? []), ...this.candidates.flush()];
    this.early.delete(session);
    for (const candidate of queued) await pc.addIceCandidate(candidate);

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    this.sendSignal({ type: "answer", session, sdp: answer.sdp ?? "" });
    await this.applyQuality(this.quality);
  }

  private takeCandidate(session: string, init: RTCIceCandidateInit): void {
    if (session !== this.session || !this.pc) {
      const list = this.early.get(session) ?? [];
      list.push(init);
      this.early.set(session, list);
      return;
    }
    const ready = this.candidates.push(init);
    if (ready) void this.pc.addIceCandidate(ready).catch((error: unknown) => {
      this.opts.onError("A network candidate didn't fit.", error);
    });
  }

  private onData(data: unknown): void {
    let parsed: unknown = null;
    try {
      parsed = typeof data === "string" ? (JSON.parse(data) as unknown) : null;
    } catch {
      return;
    }
    const command = parseOperatorCommand(parsed);
    if (!command) return;
    if (command.t === "quality") {
      this.quality = command.level;
      void this.applyQuality(command.level);
    }
    if (command.t === "mic") this.setMicEnabled(command.on);
    this.opts.onCommand(command);
  }

  private async applyQuality(level: QualityLevel): Promise<void> {
    const track = this.localStream?.getVideoTracks()[0];
    if (!track) return;
    const sender = this.pc?.getSenders().find((item) => item.track?.kind === "video") ?? null;
    try {
      await applyCaptureQuality(track, sender, level);
    } catch (error) {
      this.opts.onError("I couldn't change the picture size.", error);
    }
  }

  private hangup(): void {
    this.channel?.close();
    this.channel = null;
    this.pc?.close();
    this.pc = null;
    this.session = null;
    this.localStream?.getTracks().forEach((track) => track.stop());
    this.localStream = null;
    this.candidates.reset();
    this.opts.onAudio(null);
  }

  private sendSignal(message: SignalMessage): void {
    if (!this.joined) {
      this.outbox.push(message);
      return;
    }
    this.opts.signaling.send(message);
  }
}

/** The simulator keeps no logs: it sends an empty zip, so the download can be tried. */
function answerWithSampleLogs(channel: RTCDataChannel): void {
  channel.onmessage = () => {
    // The end record of a zip with no files.
    const zip = new Uint8Array(22);
    zip.set([0x50, 0x4b, 0x05, 0x06]);
    channel.send(JSON.stringify({ t: "logs_wait", reason: "packing" }));
    channel.send(JSON.stringify({ t: "logs", name: "kevin-logs-simulator.zip", size: zip.byteLength }));
    channel.send(zip);
    channel.send(JSON.stringify({ t: "logs_end" }));
  };
}
