import { ImageResponse } from "next/og";

export const alt = "Kevin the Rover, an old phone crossing 3.9 km of fields to the next village";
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
          position: "relative",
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
            <div>An old phone on wheels.</div>
            <div>3.9 km of Slovak fields.</div>
            <div>The next village.</div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            position: "absolute",
            right: 90,
            top: 120,
            width: 340,
            height: 400,
          }}
        >
          <div style={{ position: "absolute", left: 132, top: 14, width: 150, height: 228, borderRadius: 32, background: "#2E5E3E" }} />
          <div style={{ position: "absolute", left: 30, top: 254, width: 310, height: 50, borderRadius: 12, background: "#2E5E3E" }} />
          <div
            style={{
              position: "absolute",
              left: 120,
              top: 0,
              width: 150,
              height: 228,
              borderRadius: 32,
              background: "#141414",
              display: "flex",
              padding: 16,
            }}
          >
            <div
              style={{
                width: "100%",
                height: "100%",
                borderRadius: 18,
                background: "#9FE3C9",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div style={{ display: "flex", gap: 34 }}>
                <div style={{ width: 13, height: 22, borderRadius: 7, background: "#141414" }} />
                <div style={{ width: 13, height: 22, borderRadius: 7, background: "#141414" }} />
              </div>
              <div
                style={{
                  marginTop: 14,
                  width: 62,
                  height: 26,
                  borderBottom: "9px solid #141414",
                  borderLeft: "9px solid transparent",
                  borderRight: "9px solid transparent",
                  borderRadius: "0 0 40px 40px",
                }}
              />
            </div>
          </div>
          <div style={{ position: "absolute", left: 16, top: 240, width: 310, height: 50, borderRadius: 12, background: "#C8743A", border: "6px solid #141414" }} />
          <div style={{ position: "absolute", left: 50, top: 260, width: 90, height: 90, borderRadius: 45, background: "#141414", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 30, height: 30, borderRadius: 15, background: "#F4EFE4" }} />
          </div>
          <div style={{ position: "absolute", left: 220, top: 260, width: 90, height: 90, borderRadius: 45, background: "#141414", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 30, height: 30, borderRadius: 15, background: "#F4EFE4" }} />
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
