import { ImageResponse } from "next/og";

export const alt = "Kevin the Rover, an old phone that drives from one point to the next";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#F4EFE4",
          color: "#141414",
        }}
      >
        <div style={{ width: 28, height: "100%", background: "#2E5E3E" }} />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "64px 72px",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 28,
              letterSpacing: 4,
              textTransform: "uppercase",
              color: "#2E5E3E",
            }}
          >
            Hi. I&apos;m an old phone.
          </div>
          <div style={{ display: "flex", fontSize: 84, lineHeight: 1, fontWeight: 700 }}>
            Kevin the Rover
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 36, lineHeight: 1.35 }}>
            <div>From one point to the next.</div>
            <div>A camera made from an old phone.</div>
            <div>A simple robot platform.</div>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
