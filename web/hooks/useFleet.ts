"use client";

import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DriveCommandValue } from "@/lib/drive";
import type { Database } from "@/lib/database";
import type { IceServer } from "@/lib/ice";
import type { CameraFacing, PowerCommand, RobotMode } from "@/lib/protocol";
import type { LogProgress } from "@/lib/log-transfer";
import { fetchIceServers } from "@/lib/rtc/ice-client";
import { FleetManager } from "@/lib/rtc/FleetManager";
import type { AutoRequest } from "@/lib/rtc/RobotConnection";
import type { EyeUse } from "@/lib/protocol";
import type { LogDownload } from "@/lib/rtc/log-download";
import { openRobotChannel } from "@/lib/rtc/signaling";
import type { ConnectionSnapshot } from "@/lib/rtc/snapshot";
import { createClient } from "@/lib/supabase/client";

const ICE_TTL_MS = 10 * 60 * 1000;

async function loadIce(supabase: SupabaseClient<Database>, cache: { at: number; servers: IceServer[] } | null) {
  if (cache && Date.now() - cache.at < ICE_TTL_MS) return cache;
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Sign in again. The session went missing.");
  return { at: Date.now(), servers: await fetchIceServers(token) };
}

export function useFleet(robotIds: string[]) {
  const [snapshots, setSnapshots] = useState<ReadonlyMap<string, ConnectionSnapshot>>(new Map());
  const [banner, setBanner] = useState<string | null>(null);
  const managerRef = useRef<FleetManager | null>(null);
  const idsKey = robotIds.join(",");
  const idsRef = useRef(idsKey);
  idsRef.current = idsKey;

  useEffect(() => {
    const supabase = createClient();
    let cache: { at: number; servers: IceServer[] } | null = null;
    // One request at a time, shared by every robot and by the fetch below.
    let pending: Promise<IceServer[]> | null = null;
    const iceServers = () => {
      pending ??= loadIce(supabase, cache)
        .then((next) => {
          cache = next;
          return next.servers;
        })
        .finally(() => {
          pending = null;
        });
      return pending;
    };
    const manager = new FleetManager({
      signaling: (robotId) => openRobotChannel(supabase, robotId, { role: "operator" }),
      iceServers,
      onError: (message, error) => {
        console.error(message, error);
        setBanner(message);
      },
    });
    managerRef.current = manager;
    manager.setRoster(idsRef.current ? idsRef.current.split(",") : []);
    // Ask for the TURN login now, while the robot may still be asleep. Fetched when it
    // wakes, it held the first call back by about 1.3 s.
    if (idsRef.current) void iceServers().catch(() => undefined);
    const unsubscribe = manager.subscribe(setSnapshots);
    // Hang up on reload or close, so the robot is free at once instead of telling
    // the reloaded page it is busy with the old one.
    const onPageHide = (event: PageTransitionEvent) => {
      if (!event.persisted) manager.close(true);
    };
    window.addEventListener("pagehide", onPageHide);
    // Nobody sees where he goes: a Kevin driving himself waits until the operator is back.
    const onVisibility = () => {
      if (document.hidden) manager.pauseUnwatched();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibility);
      unsubscribe();
      manager.close();
      managerRef.current = null;
    };
  }, []);

  useEffect(() => {
    managerRef.current?.setRoster(idsKey ? idsKey.split(",") : []);
  }, [idsKey]);

  return {
    snapshots,
    banner,
    select(id: string | null) {
      managerRef.current?.select(id);
    },
    drive(value: DriveCommandValue) {
      managerRef.current?.drive(value.l, value.r);
    },
    stopSelected() {
      managerRef.current?.stopSelected();
    },
    releaseSelected() {
      managerRef.current?.releaseSelected();
    },
    auto(request: AutoRequest) {
      managerRef.current?.auto(request);
    },
    setEyes(change: { use?: EyeUse; heightCm?: number }) {
      managerRef.current?.setEyes(change);
    },
    stopAll() {
      managerRef.current?.stopAll();
    },
    power(id: string, command: PowerCommand) {
      managerRef.current?.power(id, command);
    },
    mode(id: string, mode: RobotMode) {
      managerRef.current?.mode(id, mode);
    },
    connectBoard(robotId: string, deviceId: string): boolean {
      return managerRef.current?.connectBoard(robotId, deviceId) ?? false;
    },
    searchBoards(robotId: string): boolean {
      return managerRef.current?.searchBoards(robotId) ?? false;
    },
    releaseBoard(robotId: string): boolean {
      return managerRef.current?.releaseBoard(robotId) ?? false;
    },
    downloadLogs(id: string, hours: number | null, onProgress: (progress: LogProgress) => void): LogDownload | null {
      return managerRef.current?.downloadLogs(id, hours, onProgress) ?? null;
    },
    takeOver(id: string) {
      managerRef.current?.takeOver(id);
    },
    setHear(on: boolean) {
      managerRef.current?.setHear(on);
    },
    setTorch(on: boolean) {
      managerRef.current?.setTorch(on);
    },
    setFacing(facing: CameraFacing) {
      managerRef.current?.setFacing(facing);
    },
    async attachMic(track: MediaStreamTrack | null) {
      await managerRef.current?.attachMic(track);
    },
    setPtt(on: boolean) {
      managerRef.current?.setPtt(on);
    },
  };
}
