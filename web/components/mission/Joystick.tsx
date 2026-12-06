"use client";

import { useEffect, useRef, useState } from "react";
import type { Stick } from "@/lib/drive";

/**
 * On-screen stick for touch screens. Keyboard and gamepad drive the same robot,
 * so it is hidden from assistive tech and from mouse-only screens (see .touch-only).
 */
export function Joystick({
  onChange,
  disabled = false,
}: {
  onChange: (stick: Stick | null) => void;
  disabled?: boolean;
}) {
  const pad = useRef<HTMLDivElement>(null);
  const active = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // The stick hides when the link drops, and a hidden stick never gets its pointerup.
  // Without this reset the last position would survive, and the robot would drive off
  // on its own the moment the link came back.
  useEffect(() => {
    if (!disabled) return;
    active.current = null;
    setKnob({ x: 0, y: 0 });
    onChangeRef.current(null);
  }, [disabled]);

  // Same for leaving mission control with a thumb still on the stick.
  useEffect(() => () => onChangeRef.current(null), []);

  function place(event: React.PointerEvent<HTMLDivElement>) {
    const rect = pad.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const stick = {
      x: Math.max(-1, Math.min(1, dx)),
      y: Math.max(-1, Math.min(1, -dy)),
    };
    setKnob(stick);
    onChange(stick);
  }

  function release(event: React.PointerEvent<HTMLDivElement>) {
    if (active.current !== event.pointerId) return;
    active.current = null;
    setKnob({ x: 0, y: 0 });
    onChange(null);
  }

  if (disabled) return null;

  return (
    <div
      ref={pad}
      aria-hidden="true"
      className="relative h-32 w-32 touch-none select-none rounded-full border-2 border-ink bg-cream/85"
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        active.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        place(event);
      }}
      onPointerMove={(event) => {
        if (active.current !== event.pointerId) return;
        place(event);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <span
        className="absolute h-12 w-12 rounded-full border-2 border-ink bg-sun"
        style={{
          left: "50%",
          top: "50%",
          transform: `translate(calc(-50% + ${knob.x * 40}px), calc(-50% + ${-knob.y * 40}px))`,
        }}
      />
    </div>
  );
}
