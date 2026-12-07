"use client";

import { useEffect, useRef } from "react";

export function RobotVideo({
  stream,
  muted,
  className,
  style,
}: {
  stream: MediaStream | null;
  muted: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (element.srcObject !== stream) element.srcObject = stream;
    element.muted = muted;
    if (stream) void element.play().catch(() => undefined);
  }, [stream, muted]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className={className}
      style={style}
    />
  );
}
