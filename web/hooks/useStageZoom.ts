"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { panBy, ZOOM_RESET, ZOOM_STEP, zoomAt, type ZoomView } from "@/lib/zoom";

function typing(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)
  );
}

/**
 * Zoom and pan for the stage picture: mouse wheel, two-finger pinch, drag to pan when
 * zoomed, double-click or double-tap to reset, and the + / - / 0 keys.
 * `layer` goes on the element that receives the gestures (the video, not the overlays).
 * The view resets whenever `resetKey` changes (another robot, another camera).
 */
export function useStageZoom(resetKey: string, enabled: boolean) {
  const [view, setView] = useState<ZoomView>(ZOOM_RESET);
  const layer = useRef<HTMLDivElement | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number } | null>(null);
  const lastTap = useRef(0);

  useEffect(() => {
    setView(ZOOM_RESET);
    pointers.current.clear();
    pinch.current = null;
  }, [resetKey, enabled]);

  /** Pointer position from the layer's centre, as fractions of its size. */
  const fractionOf = useCallback((clientX: number, clientY: number): [number, number] => {
    const rect = layer.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return [0, 0];
    return [(clientX - rect.left) / rect.width - 0.5, (clientY - rect.top) / rect.height - 0.5];
  }, []);

  const zoomIn = useCallback(() => setView((v) => zoomAt(v, v.z * ZOOM_STEP)), []);
  const zoomOut = useCallback(() => setView((v) => zoomAt(v, v.z / ZOOM_STEP)), []);
  const reset = useCallback(() => setView(ZOOM_RESET), []);

  // Wheel needs a non-passive listener, or the page scrolls along with the zoom.
  useEffect(() => {
    const element = layer.current;
    if (!element || !enabled) return;
    function onWheel(event: WheelEvent) {
      event.preventDefault();
      const [fx, fy] = fractionOf(event.clientX, event.clientY);
      const factor = Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.05 : 0.0015));
      setView((v) => zoomAt(v, v.z * factor, fx, fy));
    }
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [enabled, fractionOf]);

  useEffect(() => {
    if (!enabled) return;
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || typing(event.target)) return;
      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        zoomIn();
      } else if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        zoomOut();
      } else if (event.key === "0") {
        event.preventDefault();
        reset();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, zoomIn, zoomOut, reset]);

  function spread(): number {
    const [a, b] = [...pointers.current.values()];
    if (!a || !b) return 0;
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  const handlers = {
    onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
      if (!enabled) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.current.size === 2) pinch.current = { distance: spread() };
      if (event.pointerType !== "mouse" && pointers.current.size === 1) {
        const now = Date.now();
        if (now - lastTap.current < 300) reset();
        lastTap.current = now;
      }
    },
    onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
      const previous = pointers.current.get(event.pointerId);
      if (!previous) return;
      const rect = layer.current?.getBoundingClientRect();
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.current.size >= 2 && pinch.current) {
        const distance = spread();
        if (pinch.current.distance > 0 && distance > 0) {
          const [a, b] = [...pointers.current.values()];
          const [fx, fy] = fractionOf((a!.x + b!.x) / 2, (a!.y + b!.y) / 2);
          const ratio = distance / pinch.current.distance;
          setView((v) => zoomAt(v, v.z * ratio, fx, fy));
        }
        pinch.current = { distance };
        return;
      }
      if (!rect || rect.width === 0 || rect.height === 0) return;
      const dx = (event.clientX - previous.x) / rect.width;
      const dy = (event.clientY - previous.y) / rect.height;
      setView((v) => (v.z === 1 ? v : panBy(v, dx, dy)));
    },
    onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
      pointers.current.delete(event.pointerId);
      if (pointers.current.size < 2) pinch.current = null;
    },
    onPointerCancel(event: React.PointerEvent<HTMLDivElement>) {
      pointers.current.delete(event.pointerId);
      if (pointers.current.size < 2) pinch.current = null;
    },
    onDoubleClick() {
      if (enabled) reset();
    },
  };

  return { view, layer, handlers, zoomIn, zoomOut, reset };
}
