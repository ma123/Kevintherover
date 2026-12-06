"use client";

import { useEffect, useRef } from "react";
import { commandFromInput, stickFromPad, type DriveCommandValue, type Stick } from "@/lib/drive";
import { DRIVE_HZ } from "@/lib/protocol";

type DriveHandlers = {
  onDrive: (value: DriveCommandValue) => void;
  onStop: () => void;
  onStopAll: () => void;
  limitPct: number;
  stick: Stick | null;
  /** The robot on stage. When it changes, drive waits until every control is let go. */
  target: string | null;
};

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

/** A focused control that Space activates. Its default action is kept. */
function isActivatable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.closest("button, a[href], summary, [role='button'], [role='tab'], [role='switch']") !== null;
}

const KEY_FIELD = {
  w: "forward",
  arrowup: "forward",
  s: "back",
  arrowdown: "back",
  a: "left",
  arrowleft: "left",
  d: "right",
  arrowright: "right",
} as const;

/**
 * 20 Hz drive loop. Blur, a hidden tab, Space, and a lost gamepad all stop the robot.
 * Space always stops the robot on stage; on a focused button it also presses the button,
 * so keyboard users can still use every control. Esc always stops everything.
 */
export function useDriveInput(handlers: DriveHandlers): void {
  const latest = useRef(handlers);
  latest.current = handlers;

  useEffect(() => {
    const keys = {
      forward: false,
      back: false,
      left: false,
      right: false,
      boost: false,
    };
    let suppressed = false;
    let moving = false;
    let padLost = false;
    let target = latest.current.target;
    // After a switch, a key or stick still held must not launch the new robot.
    let armed = true;

    function stopNow() {
      if (!moving) return;
      moving = false;
      latest.current.onStop();
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        keys.forward = false;
        keys.back = false;
        keys.left = false;
        keys.right = false;
        moving = false;
        latest.current.onStopAll();
        return;
      }
      if (isTyping(event.target)) return;
      // Cmd/Ctrl/Alt + a key is a shortcut (Cmd+S, Ctrl+D), not driving. On macOS the
      // key's keyup never arrives while Cmd is held, so it would stay "pressed" and the
      // robot would keep driving after the shortcut.
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      const spaceOnControl = key === " " && isActivatable(event.target);
      if (!spaceOnControl && (key === " " || key.startsWith("arrow") || key in { w: 1, a: 1, s: 1, d: 1 })) {
        event.preventDefault();
      }
      if (key === " ") {
        keys.forward = false;
        keys.back = false;
        keys.left = false;
        keys.right = false;
        moving = false;
        latest.current.onStop();
        return;
      }
      if (key === "shift") keys.boost = true;
      const field = KEY_FIELD[key as keyof typeof KEY_FIELD];
      if (field) keys[field] = true;
    }

    function onKeyUp(event: KeyboardEvent) {
      const key = event.key.toLowerCase();
      if (key === "meta") {
        // macOS drops the keyup of any key released while Cmd was down. Let go of all.
        keys.forward = false;
        keys.back = false;
        keys.left = false;
        keys.right = false;
        keys.boost = false;
        return;
      }
      if (key === "shift") keys.boost = false;
      const field = KEY_FIELD[key as keyof typeof KEY_FIELD];
      if (field) keys[field] = false;
    }

    function suppress() {
      suppressed = true;
      keys.forward = false;
      keys.back = false;
      keys.left = false;
      keys.right = false;
      keys.boost = false;
      stopNow();
    }

    function resume() {
      suppressed = false;
    }

    function onVisibility() {
      if (document.hidden) suppress();
      else resume();
    }

    const timer = window.setInterval(() => {
      if (padLost) {
        padLost = false;
        stopNow();
        return;
      }
      const pads = navigator.getGamepads?.() ?? [];
      let stick = latest.current.stick;
      let buttonStop = false;
      for (const pad of pads) {
        if (!pad) continue;
        const read = stickFromPad(pad);
        if (read.stop) buttonStop = true;
        if (read.stick) stick = read.stick;
      }
      if (buttonStop || suppressed || document.hidden) {
        stopNow();
        return;
      }
      if (latest.current.target !== target) {
        target = latest.current.target;
        // The old robot already got a stop from the fleet; nothing more to send it.
        moving = false;
        armed = false;
      }
      const command = commandFromInput({
        ...keys,
        stick,
        limitPct: latest.current.limitPct,
        suppressed: false,
      });
      if (command === "stop") {
        armed = true;
        stopNow();
        return;
      }
      if (!armed) return;
      moving = true;
      latest.current.onDrive(command);
    }, 1000 / DRIVE_HZ);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", suppress);
    window.addEventListener("focus", resume);
    document.addEventListener("visibilitychange", onVisibility);
    function onPadLost() {
      padLost = true;
    }

    window.addEventListener("gamepaddisconnected", onPadLost);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", suppress);
      window.removeEventListener("focus", resume);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("gamepaddisconnected", onPadLost);
    };
  }, []);
}
