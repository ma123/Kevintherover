import type { TelemetryMessage } from "@/lib/protocol";

function line(label: string, value: string) {
  return (
    <div key={label} className="flex items-baseline justify-between gap-3 border-b border-ink/15 py-1">
      <dt className="text-sm">{label}</dt>
      <dd className="text-right font-display text-sm font-semibold">{value}</dd>
    </div>
  );
}

function volts(millivolts: number): string {
  return `${(millivolts / 1000).toFixed(1)} V`;
}

export function TelemetryPanel({
  telemetry,
  pingMs,
}: {
  telemetry: TelemetryMessage | null;
  pingMs: number | null;
}) {
  const gps = telemetry?.gps;
  const motion = telemetry?.motion;
  const phone = telemetry?.phone;
  const net = telemetry?.net;
  const env = telemetry?.env;
  const board = telemetry?.board;
  const media = telemetry?.media;
  const rows: [string, string][] = [
    ["Fix", gps ? (gps.fix ? "Yes" : "No") : "—"],
    ["Position", gps ? `${gps.lat.toFixed(5)}, ${gps.lon.toFixed(5)}` : "—"],
    ["Speed", gps ? `${gps.speed.toFixed(1)} m/s` : "—"],
    ["Heading", motion ? `${Math.round(motion.heading)}°` : "—"],
    ["Tilt", motion ? `${Math.round(motion.pitch)}° / ${Math.round(motion.roll)}°` : "—"],
    ["Phone", phone ? `${Math.round(phone.battery)}%${phone.charging ? " charging" : ""}` : "—"],
    ["Phone temp", phone ? `${phone.batteryTempC.toFixed(0)}°C · ${phone.thermal}` : "—"],
    ["Network", net ? `${net.type} · ${net.signalDbm} dBm · ${net.level}/4` : "—"],
    ["Carrier", net?.operator || "—"],
    ["Light", env ? `${Math.round(env.lux)} lux` : "—"],
    ["Pressure", env ? `${env.pressureHpa.toFixed(0)} hPa` : "—"],
    ["BLE", board ? `${board.ble} · ${board.profile}` : "—"],
    ["Motor pack", board ? volts(board.motorMv) : "—"],
    ["Picture", media ? `${media.quality} · ${media.width}×${media.height} · ${media.fps} fps` : "—"],
    ["Link", media ? `${media.bitrateKbps} kbps · ${media.lossPct}% loss` : "—"],
    ["RTT", pingMs !== null ? `${pingMs} ms` : media ? `${media.rttMs} ms` : "—"],
    ["Uptime", telemetry?.uptimeS !== undefined ? `${telemetry.uptimeS}s` : "—"],
  ];

  return (
    <section className="border-2 border-ink bg-cream p-4">
      <h2 className="font-display text-xl font-semibold">Telemetry</h2>
      <dl className="mt-2">{rows.map(([label, value]) => line(label, value))}</dl>
    </section>
  );
}
