"use client";

import { useRef, useState } from "react";
import type { Stick } from "@/lib/drive";

export function Joystick({ onChange }: { onChange: (stick: Stick | null) => void }) {
  const pad = useRef<HTMLDivElement>(null);
  const active = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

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

  return (
    <div
      ref={pad}
      role="slider"
      aria-label="Drive joystick"
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={Math.round(knob.y * 100)}
      className="relative h-36 w-36 touch-none rounded-full border-2 border-ink bg-cream"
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
    >
      <span
        className="absolute h-12 w-12 rounded-full border-2 border-ink bg-sun"
        style={{
          left: "50%",
          top: "50%",
          transform: `translate(calc(-50% + ${knob.x * 46}px), calc(-50% + ${-knob.y * 46}px))`,
        }}
      />
    </div>
  );
}
