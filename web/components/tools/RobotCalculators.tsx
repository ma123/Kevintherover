"use client";

import { useState, type ReactNode } from "react";
import { CROSSING_KM } from "@/lib/tools/calc";
import {
  cells,
  chassisTypes,
  commonRatios,
  encoder,
  gearRatios,
  latencyBudget,
  links,
  materials,
  monthNames,
  obstacles,
  pack,
  printWeight,
  regulator,
  slopeDeg,
  slopeTorque,
  solar,
  terrainById,
  terrains,
  tipOver,
  turnRadius,
  type CellId,
  type ChassisId,
  type LinkId,
  type MaterialId,
  type TerrainId,
} from "@/lib/tools/physics";
import { Drawing, fmt, Note, NumberField, Presets, SelectField, SliderField, Stat, ToolLayout } from "./fields";

/*
 * The second set of builder tools. Each one draws what the numbers mean, live,
 * in the site palette, so a change in a field shows up as a change in a picture.
 */

const ink = "var(--color-ink)";
const cream = "var(--color-cream)";
const sun = "var(--color-sun)";
const mint = "var(--color-mint)";
const field = "var(--color-field)";
const leaf = "var(--color-leaf)";
const rust = "var(--color-rust)";

const terrainOptions = terrains.map((item) => ({ value: item.id, label: item.name }));

const terrainFill: Record<TerrainId, string> = {
  floor: "#d9cdb4",
  carpet: "#b98f6a",
  gravel: "#a6a09a",
  "dry-grass": leaf,
  "wet-grass": field,
  mud: "#6b4a2f",
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** A CSS percentage, rounded so the server and the browser print the same string. */
const pct = (share: number) => `${(clamp(share, 0, 1) * 100).toFixed(2)}%`;

function Label({ x, y, children, anchor = "middle", size = 13, weight = 600, fill = ink }: {
  x: number;
  y: number;
  children: ReactNode;
  anchor?: "start" | "middle" | "end";
  size?: number;
  weight?: number;
  fill?: string;
}) {
  return (
    <text x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight={weight} fill={fill}>
      {children}
    </text>
  );
}

function ArrowHead({ id, color }: { id: string; color: string }) {
  return (
    <marker id={id} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0,0 L10,5 L0,10 z" fill={color} />
    </marker>
  );
}

/* ------------------------------------------------------------- turn radius */

export function TurnRadius() {
  const [chassis, setChassis] = useState<ChassisId>("skid-floor");
  const [trackMm, setTrack] = useState(120);
  const [topSpeedCms, setTop] = useState(40);
  const [leftPct, setLeft] = useState(100);
  const [rightPct, setRight] = useState(40);
  const factor = chassisTypes.find((item) => item.id === chassis)?.factor ?? 1;
  const result = turnRadius({ trackMm, topSpeedCms, leftPct, rightPct, slipFactor: factor });
  const set = (l: number, r: number) => () => {
    setLeft(l);
    setRight(r);
  };

  // Drawing: robot at the bottom middle, heading up. Scale so the turn fits.
  const trackCm = trackMm / 10;
  const radius = Number.isFinite(result.radiusCm) ? result.radiusCm : 1e6;
  const scale = clamp(110 / Math.max(radius, trackCm * 0.8, 1), 0.6, 6);
  const x0 = 200;
  const y0 = 205;
  const half = (trackCm * scale) / 2;
  const bodyLen = Math.max(half * 1.5, 14);
  const turning = result.kind === "arc" || result.kind === "spin";
  const left = result.degPerSecond > 0;
  const rs = radius * scale;
  const cx = left ? x0 - rs : x0 + rs;
  const dir = result.speedCms >= 0 ? 1 : -1;
  const path = (() => {
    if (result.kind === "stopped") return "";
    if (result.kind === "straight" || rs > 2000) return `M${x0},${y0} L${x0},${y0 - dir * 170}`;
    if (result.kind === "spin") return "";
    const points: string[] = [];
    for (let i = 0; i <= 40; i += 1) {
      const phi = ((i / 40) * Math.min(Math.PI * 1.5, 260 / Math.max(rs, 1))) * dir;
      const x = left ? cx + rs * Math.cos(phi) : cx - rs * Math.cos(phi);
      const y = y0 - rs * Math.sin(phi);
      points.push(`${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return points.join(" ");
  })();
  const wheelArrow = (pct: number) => clamp((pct / 100) * 40, -40, 40);

  return (
    <ToolLayout
      inputs={
        <>
          <Presets
            items={[
              { label: "Gentle right", apply: set(100, 60) },
              { label: "Pivot on one wheel", apply: set(80, 0) },
              { label: "Spin left", apply: set(-60, 60) },
              { label: "Straight", apply: set(70, 70) },
            ]}
            label="Try"
          />
          <SelectField label="Chassis" value={chassis} onChange={setChassis} options={chassisTypes.map((item) => ({ value: item.id, label: item.name }))} hint="Four wheels skid sideways in a turn, so they act wider than they are." />
          <NumberField label="Track (left wheel centre to right wheel centre)" unit="mm" value={trackMm} onChange={setTrack} min={20} />
          <NumberField label="Top speed of one side" unit="cm/s" value={topSpeedCms} onChange={setTop} min={1} hint="A TT motor with 65 mm wheels does about 40 cm/s on a floor." />
          <SliderField label="Left wheels" value={leftPct} onChange={setLeft} min={-100} max={100} step={5} unit="%" />
          <SliderField label="Right wheels" value={rightPct} onChange={setRight} min={-100} max={100} step={5} unit="%" />
        </>
      }
      results={
        <>
          <Drawing label="Top view of the robot and the path its centre follows">
            <svg viewBox="0 0 400 240" className="h-auto w-full" role="img" aria-label="Path of the turning robot">
              <defs>
                <ArrowHead id="turn-path" color={field} />
                <ArrowHead id="turn-wheel-f" color={field} />
                <ArrowHead id="turn-wheel-b" color={rust} />
              </defs>
              <rect width="400" height="240" fill={cream} />
              {[...Array(9)].map((_, i) => (
                <line key={i} x1={i * 50} y1={0} x2={i * 50} y2={240} stroke={ink} strokeOpacity={0.07} />
              ))}
              {turning && result.kind === "arc" && rs < 2000 ? (
                <>
                  <circle cx={cx} cy={y0} r={rs} fill="none" stroke={ink} strokeOpacity={0.25} strokeDasharray="4 5" />
                  <circle cx={cx} cy={y0} r={4} fill={rust} />
                  <Label x={clamp(cx, 40, 360)} y={y0 + 22} size={11}>
                    turns around here
                  </Label>
                </>
              ) : null}
              {path ? <path d={path} fill="none" stroke={field} strokeWidth={4} markerEnd="url(#turn-path)" /> : null}
              {result.kind === "spin" ? (
                <path
                  d={`M${x0 + bodyLen + 14},${y0} A${bodyLen + 14},${bodyLen + 14} 0 1 ${left ? 0 : 1} ${x0},${y0 - bodyLen - 14}`}
                  fill="none"
                  stroke={field}
                  strokeWidth={4}
                  markerEnd="url(#turn-path)"
                />
              ) : null}
              <g>
                <rect x={x0 - half} y={y0 - bodyLen / 2} width={half * 2} height={bodyLen} fill={sun} stroke={ink} strokeWidth={2} rx={3} />
                <polygon points={`${x0 - 5},${y0 - bodyLen / 2 + 8} ${x0 + 5},${y0 - bodyLen / 2 + 8} ${x0},${y0 - bodyLen / 2 + 2}`} fill={ink} />
                {[-1, 1].map((side) => {
                  const pct = side < 0 ? leftPct : rightPct;
                  const len = wheelArrow(pct);
                  const wx = x0 + side * (half + 5);
                  return (
                    <g key={side}>
                      <rect x={wx - 4} y={y0 - 10} width={8} height={20} fill={ink} rx={2} />
                      {Math.abs(len) > 2 ? (
                        <line
                          x1={wx + side * 12}
                          y1={y0}
                          x2={wx + side * 12}
                          y2={y0 - len}
                          stroke={len > 0 ? field : rust}
                          strokeWidth={3}
                          markerEnd={`url(#${len > 0 ? "turn-wheel-f" : "turn-wheel-b"})`}
                        />
                      ) : null}
                    </g>
                  );
                })}
              </g>
              <Label x={12} y={22} anchor="start" size={11} weight={500}>
                Grid: {fmt(50 / scale, 0)} cm
              </Label>
            </svg>
          </Drawing>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat
              label="Turn radius"
              value={
                result.kind === "spin"
                  ? "on the spot"
                  : result.kind === "arc"
                    ? `${fmt(result.radiusCm, 0)} cm`
                    : "–"
              }
              sub={result.kind === "straight" ? "driving straight" : result.kind === "stopped" ? "standing still" : left ? "to the left" : "to the right"}
            />
            <Stat
              label="Full circle in"
              value={Number.isFinite(result.fullTurnSeconds) ? `${fmt(result.fullTurnSeconds, 1)} s` : "–"}
              sub={`${fmt(Math.abs(result.degPerSecond), 0)}° per second`}
            />
          </div>
          <p className="text-sm">Centre moves at {fmt(Math.abs(result.speedCms), 0)} cm/s{result.speedCms < 0 ? ", backwards" : ""}.</p>
          {chassis !== "caster" && result.kind === "spin" ? (
            <Note tone="warn">A skid-steer spin scrubs all four tyres sideways. It needs the most current of any move, so try it before the field.</Note>
          ) : null}
          {Math.abs(result.degPerSecond) > 180 ? (
            <Note tone="warn">Faster than half a turn per second. Through a late video picture, that overshoots. Use short nudges.</Note>
          ) : null}
        </>
      }
    />
  );
}

/* ------------------------------------------------------------ slope torque */

const motorPresets = [
  { label: "TT 1:48", stall: 0.8 },
  { label: "N20 1:100", stall: 1.6 },
  { label: "JGA25 1:34", stall: 4 },
  { label: "37 mm 1:30", stall: 10 },
];

const verdictText = {
  easy: { tone: "ok" as const, text: "Easy. The motors barely notice the hill." },
  working: { tone: "ok" as const, text: "Working, but fine. Expect it to slow down a little." },
  struggling: { tone: "warn" as const, text: "Struggling. Over half of stall: slow, hot, and hard on the battery." },
  stuck: { tone: "warn" as const, text: "Stuck. The motors cannot push that hard. More motors, smaller wheels, or a lower gear." },
  slipping: { tone: "warn" as const, text: "The wheels spin before the motors run out. Grip, not torque, is the limit here." },
};

export function SlopeClimb() {
  const [massKg, setMass] = useState(0.8);
  const [slopePercent, setSlope] = useState(15);
  const [wheelDiameterMm, setWheel] = useState(65);
  const [motors, setMotors] = useState(4);
  const [terrain, setTerrain] = useState<TerrainId>("dry-grass");
  const [stallKgCm, setStall] = useState(0.8);
  const result = slopeTorque({ massKg, slopePercent, wheelDiameterMm, motors, terrain, stallKgCm });
  const verdict = verdictText[result.verdict];

  const angle = clamp(result.angleDeg, 0, 50);
  const a = (angle * Math.PI) / 180;
  const baseX = 40;
  const baseY = 210;
  const run = 320;
  const topY = baseY - run * Math.tan(a);
  const along = 150;
  const px = baseX + along * Math.cos(a);
  const py = baseY - along * Math.sin(a);
  const bad = result.verdict === "stuck" || result.verdict === "slipping";

  return (
    <ToolLayout
      inputs={
        <>
          <Presets items={motorPresets.map((item) => ({ label: item.label, apply: () => setStall(item.stall) }))} label="Motor" />
          <SliderField label="Slope" value={slopePercent} onChange={setSlope} min={0} max={100} format={(v) => `${v} % (${fmt(slopeDeg(v), 0)}°)`} hint="A steep field ditch bank is 30–50 %. A wheelchair ramp is 8 %." />
          <SelectField label="Surface" value={terrain} onChange={setTerrain} options={terrainOptions} />
          <NumberField label="Robot mass with phone and pack" unit="kg" value={massKg} onChange={setMass} min={0.05} step={0.05} />
          <NumberField label="Wheel diameter" unit="mm" value={wheelDiameterMm} onChange={setWheel} min={10} />
          <NumberField label="Driven motors" value={motors} onChange={setMotors} min={1} max={8} step={1} />
          <NumberField label="Stall torque per gearmotor" unit="kg·cm" value={stallKgCm} onChange={setStall} min={0} step={0.1} hint="From the listing, at the voltage you really use." />
        </>
      }
      results={
        <>
          <Drawing label="Robot on the slope with the forces it fights">
            <svg viewBox="0 0 400 240" className="h-auto w-full" role="img" aria-label={`Robot on a ${fmt(result.angleDeg, 0)} degree slope`}>
              <defs>
                <ArrowHead id="slope-down" color={rust} />
                <ArrowHead id="slope-push" color={field} />
              </defs>
              <rect width="400" height="240" fill={cream} />
              <polygon points={`${baseX},${baseY} ${baseX + run},${topY} ${baseX + run},${baseY}`} fill={terrainFill[terrain]} stroke={ink} strokeWidth={2} />
              <line x1={0} y1={baseY} x2={400} y2={baseY} stroke={ink} strokeWidth={2} />
              <path d={`M${baseX + 50},${baseY} A50,50 0 0 0 ${baseX + 50 * Math.cos(a)},${baseY - 50 * Math.sin(a)}`} fill="none" stroke={ink} strokeWidth={1.5} />
              <Label x={baseX + 64} y={baseY - 8} anchor="start" size={12}>
                {fmt(result.angleDeg, 0)}°
              </Label>
              <g transform={`translate(${px},${py}) rotate(${-angle})`}>
                <rect x={-34} y={-34} width={68} height={22} fill={sun} stroke={ink} strokeWidth={2} rx={3} />
                <rect x={-6} y={-62} width={12} height={28} fill={ink} rx={2} />
                <circle cx={-22} cy={-9} r={9} fill={ink} />
                <circle cx={22} cy={-9} r={9} fill={ink} />
                <line x1={40} y1={-22} x2={40 + clamp(result.stallShare, 0, 1.2) * 70 + 8} y2={-22} stroke={bad ? rust : field} strokeWidth={4} markerEnd="url(#slope-push)" />
              </g>
              <line x1={px - 10 * Math.sin(a)} y1={py - 24} x2={px - 10 * Math.sin(a)} y2={py + 26} stroke={rust} strokeWidth={3} markerEnd="url(#slope-down)" />
              <Label x={px - 18} y={py + 40} anchor="end" size={11}>
                weight {fmt(massKg * 9.81, 1)} N
              </Label>
              <Label x={392} y={22} anchor="end" size={12}>
                {terrainById(terrain).name}
              </Label>
              <Label x={392} y={40} anchor="end" size={11} weight={500}>
                motor effort {fmt(Math.min(result.stallShare, 9.99) * 100, 0)} % of stall
              </Label>
            </svg>
          </Drawing>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Torque per motor" value={`${fmt(result.torquePerMotorKgCm, 2)} kg·cm`} sub={`${fmt(result.stallShare * 100, 0)} % of stall`} />
            <Stat label="Push needed" value={`${fmt(result.forceN, 1)} N`} sub="hill plus rolling resistance" />
          </div>
          <SlopeLimits motors={result.maxSlopeMotorsPct} grip={result.maxSlopeGripPct} now={slopePercent} />
          <Note tone={verdict.tone}>{verdict.text}</Note>
        </>
      }
    />
  );
}

function SlopeLimits({ motors, grip, now }: { motors: number; grip: number; now: number }) {
  const max = Math.max(motors, grip, now, 10) * 1.1;
  const rows = [
    { label: "Motors (at half stall)", value: motors },
    { label: "Grip before the wheels spin", value: grip },
  ];
  return (
    <div>
      <p className="text-sm font-semibold">Steepest slope it can take</p>
      <ul className="mt-2 space-y-2">
        {rows.map((row) => (
          <li key={row.label} className="text-sm">
            <div className="flex justify-between gap-2">
              <span>{row.label}</span>
              <span className="tabular-nums">{fmt(row.value, 0)} %</span>
            </div>
            <div className="relative mt-1 h-2 bg-cream/20">
              <div className="h-2 bg-sun" style={{ width: pct(row.value / max) }} />
              <div className="absolute -top-1 h-4 w-0.5 bg-cream" style={{ left: pct(now / max) }} aria-hidden="true" />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-cream/80">The thin line is the slope you set.</p>
    </div>
  );
}

/* --------------------------------------------------------------- gear ratio */

const bareMotors = [
  { label: "TT / 130 motor, 6 V", rpm: 9600, mnm: 3 },
  { label: "N20, 6 V", rpm: 30000, mnm: 2.6 },
  { label: "370 motor, 12 V", rpm: 9000, mnm: 30 },
];

export function GearRatio() {
  const [motorFreeRpm, setRpm] = useState(9600);
  const [motorStallMnm, setStall] = useState(3);
  const [effPct, setEff] = useState(60);
  const [wheelDiameterMm, setWheel] = useState(65);
  const [massKg, setMass] = useState(0.8);
  const [motors, setMotors] = useState(4);
  const [terrain, setTerrain] = useState<TerrainId>("dry-grass");
  const [slopePercent, setSlope] = useState(10);
  const angle = Math.atan(slopePercent / 100);
  const loadShare = Math.sin(angle) + terrainById(terrain).rolling * Math.cos(angle);
  const input = { motorFreeRpm, motorStallMnm, efficiency: effPct / 100, wheelDiameterMm, massKg, motors, loadShare };
  const { points, best } = gearRatios(input);
  const [picked, setPicked] = useState<number | null>(null);
  const chosen = points.find((point) => point.ratio === picked) ?? best ?? points[points.length - 1]!;
  const fastest = Math.max(...points.map((point) => point.freeKmh), 0.001);

  // Motor line: rpm against torque share. Each ratio sits somewhere on it.
  const W = 400;
  const H = 220;
  const x = (share: number) => 50 + clamp(share, 0, 1) * 320;
  const y = (rpmShare: number) => 30 + (1 - clamp(rpmShare, 0, 1)) * 150;

  return (
    <ToolLayout
      inputs={
        <>
          <Presets
            items={bareMotors.map((item) => ({
              label: item.label,
              apply: () => {
                setRpm(item.rpm);
                setStall(item.mnm);
              },
            }))}
            label="Bare motor"
          />
          <NumberField label="Motor speed with no gearbox, no load" unit="rpm" value={motorFreeRpm} onChange={setRpm} min={100} />
          <NumberField label="Motor stall torque with no gearbox" unit="mN·m" value={motorStallMnm} onChange={setStall} min={0.1} step={0.1} hint="Datasheets give it in mN·m or g·cm. 1 mN·m ≈ 10.2 g·cm." />
          <SliderField label="Gearbox efficiency" value={effPct} onChange={setEff} min={30} max={95} unit="%" hint="Plastic toy gearboxes 50–65 %, metal spur 70–85 %." />
          <NumberField label="Wheel diameter" unit="mm" value={wheelDiameterMm} onChange={setWheel} min={10} />
          <NumberField label="Robot mass" unit="kg" value={massKg} onChange={setMass} min={0.05} step={0.05} />
          <NumberField label="Driven motors" value={motors} onChange={setMotors} min={1} max={8} step={1} />
          <SelectField label="Surface" value={terrain} onChange={setTerrain} options={terrainOptions} />
          <SliderField label="Hardest slope on the route" value={slopePercent} onChange={setSlope} min={0} max={60} unit="%" />
        </>
      }
      results={
        <>
          <Drawing label="Motor speed against load, with each gear ratio's working point">
            <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Motor curve with gear ratio working points">
              <rect width={W} height={H} fill={cream} />
              <rect x={x(0)} y={y(1)} width={x(0.5) - x(0)} height={y(0) - y(1)} fill={mint} opacity={0.6} />
              <Label x={x(0.25)} y={y(1) + 16} size={11}>
                healthy zone
              </Label>
              <rect x={x(0.5)} y={y(1)} width={x(1) - x(0.5)} height={y(0) - y(1)} fill={rust} opacity={0.18} />
              <Label x={x(0.75)} y={y(1) + 16} size={11}>
                hot and slow
              </Label>
              <line x1={x(0)} y1={y(1)} x2={x(1)} y2={y(0)} stroke={ink} strokeWidth={3} />
              <line x1={x(0)} y1={y(0)} x2={x(1) + 10} y2={y(0)} stroke={ink} strokeWidth={1.5} />
              <line x1={x(0)} y1={y(0)} x2={x(0)} y2={y(1) - 10} stroke={ink} strokeWidth={1.5} />
              <Label x={x(1)} y={y(0) + 18} anchor="end" size={11} weight={500}>
                load on the motor → stall
              </Label>
              <Label x={x(0) - 6} y={y(1) + 4} anchor="end" size={11} weight={500}>
                rpm
              </Label>
              {points.map((point) => {
                const share = Math.min(point.stallShare, 1);
                const isChosen = point.ratio === chosen.ratio;
                return (
                  <g key={point.ratio} onClick={() => setPicked(point.ratio)} className="cursor-pointer">
                    <circle cx={x(share)} cy={y(1 - share)} r={isChosen ? 9 : 6} fill={isChosen ? sun : point.stallShare > 0.5 ? rust : field} stroke={ink} strokeWidth={2} />
                    {isChosen ? (
                      <Label x={x(share) + 12} y={y(1 - share) - 10} anchor="start" size={12}>
                        1:{point.ratio}
                      </Label>
                    ) : null}
                  </g>
                );
              })}
            </svg>
          </Drawing>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label={best ? "Best ratio" : "Nothing fits"} value={best ? `1:${best.ratio}` : "–"} sub={best ? `${fmt(best.kmh, 2)} km/h on the hard part` : "every ratio is over half of stall"} />
            <Stat label={`At 1:${chosen.ratio}`} value={chosen.kmh > 0 ? `${fmt(chosen.kmh, 2)} km/h` : "stalls"} sub={`${fmt(chosen.freeKmh, 2)} km/h flat out, motor at ${fmt(Math.min(chosen.stallShare, 9.99) * 100, 0)} % of stall`} />
          </div>
          <div>
            <p className="text-sm font-semibold">Common gearbox ratios, tap one</p>
            <ul className="mt-2 space-y-1.5">
              {points.map((point) => (
                <li key={point.ratio}>
                  <button
                    type="button"
                    onClick={() => setPicked(point.ratio)}
                    className={`w-full px-2 py-1 text-left text-sm ${point.ratio === chosen.ratio ? "bg-cream/15 outline outline-2 outline-sun" : ""}`}
                    aria-pressed={point.ratio === chosen.ratio}
                  >
                    <div className="flex justify-between gap-2">
                      <span>1:{point.ratio}</span>
                      <span className="tabular-nums">{point.kmh > 0 ? `${fmt(point.kmh, 2)} km/h` : "stalls"}</span>
                    </div>
                    <div className="mt-1 h-2 bg-cream/20">
                      <div className={`h-2 ${point.stallShare > 0.5 ? "bg-rust" : "bg-sun"}`} style={{ width: pct(point.kmh / fastest) }} />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-cream/80">Ratios tried: {commonRatios.map((r) => `1:${r}`).join(", ")}.</p>
        </>
      }
    />
  );
}

/* ------------------------------------------------------------------- tipping */

type TipDirection = "side" | "forward" | "backward";

export function TipOver() {
  const [bodyMassG, setBodyMass] = useState(450);
  const [bodyCogMm, setBodyCog] = useState(40);
  const [phoneMassG, setPhoneMass] = useState(180);
  const [phoneCogMm, setPhoneCog] = useState(110);
  const [trackMm, setTrack] = useState(130);
  const [wheelbaseMm, setBase] = useState(110);
  const [forwardOffsetMm, setOffset] = useState(0);
  const [direction, setDirection] = useState<TipDirection>("side");
  const [testDeg, setTestDeg] = useState(20);
  const result = tipOver({ bodyMassG, bodyCogMm, phoneMassG, phoneCogMm, trackMm, wheelbaseMm, forwardOffsetMm });
  const limit = direction === "side" ? result.sideDeg : direction === "forward" ? result.forwardDeg : result.backwardDeg;
  const tips = testDeg >= limit;

  // Drawing in robot coordinates: x from the downhill contact, h up from the ground.
  const span = direction === "side" ? trackMm : wheelbaseMm;
  const reach = direction === "side" ? span / 2 : direction === "forward" ? wheelbaseMm / 2 - forwardOffsetMm : wheelbaseMm / 2 + forwardOffsetMm;
  const tallest = Math.max(phoneCogMm + 75, bodyCogMm * 2, span);
  const s = clamp(150 / tallest, 0.3, 3);
  const t = (clamp(testDeg, 0, 80) * Math.PI) / 180;
  const L = { x: 130, y: 205 };
  const u = { x: Math.cos(t), y: -Math.sin(t) };
  const n = { x: -Math.sin(t), y: -Math.cos(t) };
  const at = (x: number, h: number) => ({ x: L.x + (x * u.x + h * n.x) * s, y: L.y + (x * u.y + h * n.y) * s });
  const poly = (pts: [number, number][]) => pts.map(([x, h]) => { const p = at(x, h); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(" ");
  const wheelR = 18;
  const bodyTop = Math.max(bodyCogMm * 2 - 10, wheelR + 10);
  // A portrait phone: 70 mm wide seen from the front, 10 mm from the side, 150 mm tall.
  const phoneW = Math.min(direction === "side" ? 70 : 10, span);
  const phoneBottom = Math.max(phoneCogMm - 75, bodyTop);
  const phoneTop = phoneBottom + 150;
  const cog = at(reach, result.cogMm);
  const groundAtCog = L.y + (cog.x - L.x) * -Math.tan(t);

  return (
    <ToolLayout
      inputs={
        <>
          <Presets
            items={[
              { label: "Kevin", apply: () => { setBodyMass(450); setBodyCog(40); setPhoneMass(180); setPhoneCog(110); setTrack(130); setBase(110); setOffset(0); } },
              { label: "Tall phone mast", apply: () => { setPhoneCog(220); } },
              { label: "Wide and low", apply: () => { setTrack(200); setPhoneCog(70); setBodyCog(30); } },
            ]}
          />
          <SelectField
            label="Tipping"
            value={direction}
            onChange={setDirection}
            options={[
              { value: "side", label: "Sideways (across a slope)" },
              { value: "forward", label: "Forwards (driving downhill)" },
              { value: "backward", label: "Backwards (climbing)" },
            ]}
          />
          <SliderField label="Test slope" value={testDeg} onChange={setTestDeg} min={0} max={70} format={(v) => `${v}° (${fmt(Math.tan((v * Math.PI) / 180) * 100, 0)} %)`} />
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField label="Body + pack + motors" unit="g" value={bodyMassG} onChange={setBodyMass} min={0} />
            <NumberField label="Their centre height" unit="mm" value={bodyCogMm} onChange={setBodyCog} min={0} />
            <NumberField label="Phone" unit="g" value={phoneMassG} onChange={setPhoneMass} min={0} />
            <NumberField label="Phone centre height" unit="mm" value={phoneCogMm} onChange={setPhoneCog} min={0} />
            <NumberField label="Track (left–right)" unit="mm" value={trackMm} onChange={setTrack} min={10} />
            <NumberField label="Wheelbase (front–back)" unit="mm" value={wheelbaseMm} onChange={setBase} min={10} />
          </div>
          <NumberField label="Weight forward of the middle" unit="mm" value={forwardOffsetMm} onChange={setOffset} hint="Negative if the pack sits at the back." />
        </>
      }
      results={
        <>
          <Drawing label="The robot on the test slope, with a plumb line from its centre of mass">
            <svg viewBox="0 0 400 240" className="h-auto w-full" role="img" aria-label={tips ? "The robot tips over" : "The robot stays on its wheels"}>
              <rect width="400" height="240" fill={cream} />
              <polygon points={`${L.x - 200 * u.x},${L.y - 200 * u.y} ${L.x + 500 * u.x},${L.y + 500 * u.y} 400,240 0,240`} fill={leaf} opacity={0.8} />
              <polygon points={poly([[-6, wheelR * 0.6], [span + 6, wheelR * 0.6], [span + 6, bodyTop], [-6, bodyTop]])} fill={sun} stroke={ink} strokeWidth={2} />
              {phoneBottom > bodyTop ? (
                <polygon points={poly([[span / 2 - 3, bodyTop], [span / 2 + 3, bodyTop], [span / 2 + 3, phoneBottom], [span / 2 - 3, phoneBottom]])} fill={ink} />
              ) : null}
              <polygon points={poly([[span / 2 - phoneW / 2, phoneBottom], [span / 2 + phoneW / 2, phoneBottom], [span / 2 + phoneW / 2, phoneTop], [span / 2 - phoneW / 2, phoneTop]])} fill={ink} stroke={ink} strokeWidth={2} />
              {[0, span].map((x) => {
                const c = at(x, wheelR);
                return <circle key={x} cx={c.x} cy={c.y} r={wheelR * s} fill={ink} />;
              })}
              <circle cx={L.x} cy={L.y} r={5} fill={rust} />
              <line x1={cog.x} y1={cog.y} x2={cog.x} y2={Math.max(groundAtCog, cog.y + 10)} stroke={tips ? rust : field} strokeWidth={2.5} strokeDasharray="5 4" />
              <circle cx={cog.x} cy={cog.y} r={8} fill={tips ? rust : mint} stroke={ink} strokeWidth={2} />
              <path d={`M${cog.x - 4},${cog.y - 4} L${cog.x + 4},${cog.y + 4} M${cog.x + 4},${cog.y - 4} L${cog.x - 4},${cog.y + 4}`} stroke={ink} strokeWidth={1.5} />
              <Label x={392} y={24} anchor="end" size={13}>
                {tips ? "Over it goes." : "Still on its wheels."}
              </Label>
              <Label x={392} y={42} anchor="end" size={11} weight={500}>
                tips at {fmt(limit, 0)}°
              </Label>
            </svg>
          </Drawing>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Sideways" value={`${fmt(result.sideDeg, 0)}°`} />
            <Stat label="Forwards" value={`${fmt(result.forwardDeg, 0)}°`} />
            <Stat label="Backwards" value={`${fmt(result.backwardDeg, 0)}°`} />
          </div>
          <p className="text-sm">
            Centre of mass {fmt(result.cogMm, 0)} mm up, {fmt(result.massG, 0)} g in total. Static angles: a bump or a hard stop tips it sooner.
          </p>
          {result.minDeg < 30 ? (
            <Note tone="warn">Under 30° in the weakest direction. A ditch bank will find it. Lower the phone or widen the track.</Note>
          ) : (
            <Note tone="ok">Over 30° everywhere. Leave a third of it as margin for bumps.</Note>
          )}
        </>
      }
    />
  );
}

/* ---------------------------------------------------------------- obstacles */

export function ObstacleClearance() {
  const [wheelDiameterMm, setWheel] = useState(65);
  const [clearanceMm, setClearance] = useState(15);
  const [wheelbaseMm, setBase] = useState(110);
  const [drive, setDrive] = useState<"4wd" | "2wd-caster">("4wd");
  const [casterMm, setCaster] = useState(20);
  const [terrain, setTerrain] = useState<TerrainId>("dry-grass");
  const [testMm, setTest] = useState(20);
  const result = obstacles({ wheelDiameterMm, clearanceMm, wheelbaseMm, drive, casterMm, terrain });
  const ok = testMm <= result.stepMm;

  const s = clamp(170 / Math.max(wheelbaseMm + wheelDiameterMm, 80), 0.4, 3);
  const ground = 200;
  const rearX = 70;
  const frontX = rearX + wheelbaseMm * s;
  const r = (wheelDiameterMm / 2) * s;
  const frontR = drive === "2wd-caster" ? (casterMm / 2) * s : r;
  const stepX = frontX + frontR + 6;
  const stepH = testMm * s;
  const bellyY = ground - clearanceMm * s;
  const bodyH = 26 * s + 10;
  const limitText = { wheels: "the wheels", caster: "the caster", belly: "the belly" }[result.limit];

  return (
    <ToolLayout
      inputs={
        <>
          <SliderField label="Test obstacle height" value={testMm} onChange={setTest} min={0} max={120} unit="mm" hint="A door threshold is 10–20 mm, a kerb 100–150 mm, a tractor rut 50–100 mm." />
          <SelectField label="Drive" value={drive} onChange={setDrive} options={[{ value: "4wd", label: "4 driven wheels" }, { value: "2wd-caster", label: "2 driven wheels + front caster" }]} />
          {drive === "2wd-caster" ? <NumberField label="Caster wheel diameter" unit="mm" value={casterMm} onChange={setCaster} min={5} /> : null}
          <SelectField label="Surface" value={terrain} onChange={setTerrain} options={terrainOptions} />
          <NumberField label="Wheel diameter" unit="mm" value={wheelDiameterMm} onChange={setWheel} min={10} />
          <NumberField label="Ground clearance (lowest point of the body)" unit="mm" value={clearanceMm} onChange={setClearance} min={0} />
          <NumberField label="Wheelbase" unit="mm" value={wheelbaseMm} onChange={setBase} min={10} />
        </>
      }
      results={
        <>
          <Drawing label="Side view of the robot in front of the test obstacle">
            <svg viewBox="0 0 400 240" className="h-auto w-full" role="img" aria-label={ok ? "It gets over" : "It gets stuck"}>
              <rect width="400" height="240" fill={cream} />
              <rect x={0} y={ground} width={400} height={40} fill={terrainFill[terrain]} />
              <rect x={stepX} y={ground - stepH} width={400 - stepX} height={stepH + 40} fill={ok ? mint : rust} stroke={ink} strokeWidth={2} />
              <rect x={rearX - r * 0.6} y={bellyY - bodyH} width={frontX - rearX + r * 1.2} height={bodyH} fill={sun} stroke={ink} strokeWidth={2} rx={3} />
              <line x1={rearX - r * 0.6} y1={bellyY} x2={frontX + r * 0.6} y2={bellyY} stroke={rust} strokeWidth={2} strokeDasharray="5 4" />
              <rect x={(rearX + frontX) / 2 - 4} y={bellyY - bodyH - 40} width={8} height={40} fill={ink} rx={2} />
              <circle cx={rearX} cy={ground - r} r={r} fill={ink} />
              <circle cx={frontX} cy={ground - frontR} r={frontR} fill={ink} />
              <line x1={stepX + 30} y1={ground - stepH} x2={stepX + 30} y2={ground} stroke={ink} strokeWidth={1.5} />
              <Label x={stepX + 38} y={ground - stepH / 2 + 4} anchor="start" size={12}>
                {testMm} mm
              </Label>
              <Label x={392} y={24} anchor="end" size={13}>
                {ok ? "Over it." : "Stuck."}
              </Label>
              <Label x={12} y={ground + 26} anchor="start" size={11} fill={cream}>
                belly {clearanceMm} mm up
              </Label>
            </svg>
          </Drawing>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Highest step" value={`${fmt(result.stepMm, 0)} mm`} sub={`limited by ${limitText}`} />
            <Stat label="Crest angle" value={`${fmt(result.breakoverDeg, 0)}°`} sub="before the belly scrapes" />
            <Stat label="Widest gap" value={`${fmt(result.gapMm, 0)} mm`} sub="a crack or rut to roll over" />
          </div>
          {result.limit === "belly" ? <Note tone="warn">The body hangs lower than the wheels can climb. Raise it, and the step grows with it.</Note> : null}
          {result.limit === "caster" ? <Note tone="warn">The little caster stops first. A bigger caster or a skid plate fixes it.</Note> : null}
          <p className="text-xs text-cream/80">Rules of thumb, not a simulation. Drive at the obstacle square-on and slowly.</p>
        </>
      }
    />
  );
}

/* ------------------------------------------------------------------ encoder */

const encoderPresets = [
  { label: "N20 + magnetic encoder", ppr: 7, edges: 4, ratio: 100 },
  { label: "JGA25-370 encoder", ppr: 11, edges: 2, ratio: 34 },
  { label: "TT + 20-slot disc on the wheel", ppr: 20, edges: 1, ratio: 1 },
];

export function EncoderOdometry() {
  const [pulsesPerRev, setPpr] = useState(11);
  const [edges, setEdges] = useState(2);
  const [gearRatio, setRatio] = useState(34);
  const [wheelDiameterMm, setWheel] = useState(65);
  const [diameterErrorPct, setDiamErr] = useState(2);
  const [slipPct, setSlip] = useState(5);
  const [distanceKm, setDistance] = useState(CROSSING_KM);
  const [speedKmh, setSpeed] = useState(1.5);
  const result = encoder({ pulsesPerRev, edges, gearRatio, wheelDiameterMm, diameterErrorPct, slipPct, distanceKm, speedKmh });
  const ticks = Math.min(result.ticksPerWheelRev, 120);
  const errorShare = clamp(result.errorM / Math.max(distanceKm * 1000, 1), 0, 0.5);

  return (
    <ToolLayout
      inputs={
        <>
          <Presets
            items={encoderPresets.map((item) => ({
              label: item.label,
              apply: () => {
                setPpr(item.ppr);
                setEdges(item.edges);
                setRatio(item.ratio);
              },
            }))}
            label="Encoder"
          />
          <NumberField label="Pulses per motor turn (one channel)" value={pulsesPerRev} onChange={setPpr} min={0} step={1} hint="Before the gearbox. For a slot disc on the wheel, the number of slots and a ratio of 1." />
          <SelectField
            label="Edges you count"
            value={String(edges)}
            onChange={(v) => setEdges(Number(v))}
            options={[
              { value: "1", label: "1: rising edge, one channel" },
              { value: "2", label: "2: both edges, one channel" },
              { value: "4", label: "4: full quadrature, both channels" },
            ]}
          />
          <NumberField label="Gear ratio (the 48 in 1:48)" value={gearRatio} onChange={setRatio} min={1} />
          <NumberField label="Wheel diameter" unit="mm" value={wheelDiameterMm} onChange={setWheel} min={1} />
          <SliderField label="Diameter uncertainty" value={diameterErrorPct} onChange={setDiamErr} min={0} max={10} step={0.5} unit="%" hint="Soft tyres squash. Measure 10 turns on the floor to get under 1 %." />
          <SliderField label="Slip on the surface" value={slipPct} onChange={setSlip} min={0} max={30} unit="%" hint="Floor 1–2 %, grass 5–10 %, mud 20 % or more." />
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField label="Distance" unit="km" value={distanceKm} onChange={setDistance} min={0} step={0.1} />
            <NumberField label="Speed" unit="km/h" value={speedKmh} onChange={setSpeed} min={0} step={0.1} />
          </div>
        </>
      }
      results={
        <>
          <Drawing label="One wheel turn, with a mark for every encoder tick">
            <svg viewBox="0 0 400 220" className="h-auto w-full" role="img" aria-label={`${result.ticksPerWheelRev} ticks per wheel turn`}>
              <rect width="400" height="220" fill={cream} />
              <circle cx={100} cy={100} r={70} fill={ink} />
              <circle cx={100} cy={100} r={44} fill={sun} stroke={ink} strokeWidth={2} />
              <circle cx={100} cy={100} r={8} fill={ink} />
              {[...Array(ticks)].map((_, i) => {
                const a = (i / ticks) * Math.PI * 2;
                return <line key={i} x1={100 + Math.cos(a) * 52} y1={100 + Math.sin(a) * 52} x2={100 + Math.cos(a) * 66} y2={100 + Math.sin(a) * 66} stroke={mint} strokeWidth={ticks > 60 ? 1 : 2} />;
              })}
              <Label x={100} y={196} size={12}>
                {result.ticksPerWheelRev > 120 ? `120 of ${fmt(result.ticksPerWheelRev, 0)} ticks shown` : `${fmt(result.ticksPerWheelRev, 0)} ticks per turn`}
              </Label>
              <Label x={200} y={50} anchor="start" size={12}>
                After {fmt(distanceKm, 1)} km:
              </Label>
              <rect x={200} y={64} width={180} height={18} fill="white" stroke={ink} strokeWidth={2} />
              <rect x={200 + 180 * (1 - errorShare)} y={64} width={180 * errorShare} height={18} fill={rust} />
              <line x1={380} y1={58} x2={380} y2={88} stroke={ink} strokeWidth={2} />
              <Label x={200} y={104} anchor="start" size={11} weight={500}>
                the robot thinks it is somewhere
              </Label>
              <Label x={200} y={120} anchor="start" size={11} weight={500}>
                in the last {fmt(result.errorM, 0)} m
              </Label>
              <Label x={200} y={160} anchor="start" size={12}>
                {Number.isFinite(result.mmPerTick) ? `${fmt(result.mmPerTick, 2)} mm per tick` : "no ticks"}
              </Label>
            </svg>
          </Drawing>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Resolution" value={Number.isFinite(result.mmPerTick) ? `${fmt(result.mmPerTick, 2)} mm` : "–"} sub={`${fmt(result.ticksPerMetre, 0)} ticks per metre`} />
            <Stat label="Drift at the end" value={`± ${fmt(result.errorM, 0)} m`} sub="from diameter and slip alone" />
          </div>
          <p className="text-sm">At {fmt(speedKmh, 1)} km/h each wheel sends {fmt(result.ticksPerSecond, 0)} ticks a second.</p>
          {result.ticksPerSecond > 20000 ? (
            <Note tone="warn">Over 20,000 interrupts a second per wheel. An Arduino Nano will miss some. Count fewer edges.</Note>
          ) : null}
          {result.mmPerTick > 10 ? <Note tone="warn">Over 1 cm per tick. Good enough for distance, too coarse for turning on the spot.</Note> : null}
          <Note tone="info">Wheels can only say how far they turned. For a 3.9 km route you still need the phone&apos;s GPS to know where you are.</Note>
        </>
      }
    />
  );
}

/* ------------------------------------------------------------------ latency */

const legColor = { picture: sun, you: mint, command: leaf } as const;

export function LatencyBudget() {
  const [cameraMs, setCamera] = useState(33);
  const [encodeMs, setEncode] = useState(30);
  const [link, setLink] = useState<LinkId>("lte");
  const [decodeMs, setDecode] = useState(50);
  const [reactionMs, setReaction] = useState(250);
  const [bluetoothMs, setBluetooth] = useState(30);
  const [boardMs, setBoard] = useState(10);
  const [speedKmh, setSpeed] = useState(1.5);
  const result = latencyBudget({ cameraMs, encodeMs, link, decodeMs, reactionMs, bluetoothMs, boardMs, speedKmh });
  const scale = 360 / Math.max(result.totalMs, 1);
  const starts = result.segments.map((_, index) =>
    result.segments.slice(0, index).reduce((sum, item) => sum + item.ms * scale, 20),
  );

  return (
    <ToolLayout
      inputs={
        <>
          <SelectField label="Network" value={link} onChange={setLink} options={links.map((item) => ({ value: item.id, label: item.name }))} hint="Includes the jitter buffer the video player keeps to smooth the picture." />
          <SliderField label="Camera frame" value={cameraMs} onChange={setCamera} min={0} max={100} unit="ms" hint="One frame at 30 fps is 33 ms." />
          <SliderField label="Encode on the phone" value={encodeMs} onChange={setEncode} min={0} max={200} unit="ms" />
          <SliderField label="Decode and screen" value={decodeMs} onChange={setDecode} min={0} max={200} unit="ms" />
          <SliderField label="Your reaction" value={reactionMs} onChange={setReaction} min={100} max={600} step={10} unit="ms" hint="250 ms when you are watching for it. Much longer when you are not." />
          <SliderField label="Phone to board (Bluetooth LE)" value={bluetoothMs} onChange={setBluetooth} min={0} max={150} unit="ms" />
          <SliderField label="Arduino loop and driver" value={boardMs} onChange={setBoard} min={0} max={100} unit="ms" />
          <NumberField label="Driving speed" unit="km/h" value={speedKmh} onChange={setSpeed} min={0} step={0.1} />
        </>
      }
      results={
        <>
          <Drawing label="Every stage between something happening and the wheels stopping">
            <svg viewBox="0 0 400 165" className="h-auto w-full" role="img" aria-label={`${result.totalMs} milliseconds in total`}>
              <rect width="400" height="165" fill={cream} />
              {result.segments.map((segment, index) => {
                const w = segment.ms * scale;
                const x = starts[index]!;
                return (
                  <g key={segment.id}>
                    <rect x={x} y={60} width={Math.max(w, 0.5)} height={50} fill={legColor[segment.leg]} stroke={ink} strokeWidth={1.5} />
                    {w > 34 ? (
                      <Label x={x + w / 2} y={90} size={11}>
                        {fmt(segment.ms, 0)}
                      </Label>
                    ) : null}
                  </g>
                );
              })}
              <Label x={20} y={40} anchor="start" size={12}>
                Something happens
              </Label>
              <Label x={380} y={40} anchor="end" size={12}>
                Wheels stop
              </Label>
              {[
                { leg: "picture" as const, label: "picture reaches you" },
                { leg: "you" as const, label: "you react" },
                { leg: "command" as const, label: "stop reaches the wheels" },
              ].map((item, i) => (
                <g key={item.leg}>
                  <rect x={[20, 135, 215][i]} y={138} width={12} height={12} fill={legColor[item.leg]} stroke={ink} />
                  <Label x={[36, 151, 231][i]} y={148} anchor="start" size={10} weight={500}>
                    {item.label}
                  </Label>
                </g>
              ))}
            </svg>
          </Drawing>
          <ul className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
            {result.segments.map((segment) => (
              <li key={segment.id} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <span className="inline-block h-3 w-3 border border-ink" style={{ background: legColor[segment.leg] }} aria-hidden="true" />
                  {segment.label}
                </span>
                <span className="tabular-nums">{fmt(segment.ms, 0)} ms</span>
              </li>
            ))}
          </ul>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Whole loop" value={`${fmt(result.totalMs, 0)} ms`} sub={`picture is ${fmt(result.pictureMs, 0)} ms old when you see it`} />
            <Stat label="Driven blind" value={`${fmt(result.blindCm, 0)} cm`} sub={`at ${fmt(speedKmh, 1)} km/h`} />
          </div>
          {result.totalMs > 800 ? (
            <Note tone="warn">Close to a second. Drive in short pulses, and let the robot stop itself when the link drops.</Note>
          ) : (
            <Note tone="ok">Fine for walking pace. The robot moves less than its own length before your stop lands.</Note>
          )}
        </>
      }
    />
  );
}

/* ---------------------------------------------------------------- regulator */

const packages = [
  { value: "90", label: "Arduino Nano's own (AMS1117, SOT-223)" },
  { value: "65", label: "7805 in TO-220, no heatsink" },
  { value: "25", label: "7805 in TO-220, small heatsink" },
];

export function RegulatorHeat() {
  const [vinV, setVin] = useState(8.4);
  const [voutV, setVout] = useState(5);
  const [currentMa, setCurrent] = useState(150);
  const [thetaJa, setTheta] = useState("90");
  const [ambientC, setAmbient] = useState(30);
  const [buckPct, setBuck] = useState(85);
  const result = regulator({ vinV, voutV, currentMa, thetaJa: Number(thetaJa), ambientC, buckEfficiency: buckPct / 100 });
  const temp = clamp(result.junctionC, -20, 160);
  const fillH = ((temp + 20) / 180) * 150;
  const usefulW = (voutV * currentMa) / 1000;
  const maxW = Math.max(usefulW + result.linearHeatW, usefulW + result.buckHeatW, 0.01);
  const bar = (useful: number, heat: number, y: number, label: string) => (
    <g>
      <Label x={130} y={y - 6} anchor="start" size={11}>
        {label}
      </Label>
      <rect x={130} y={y} width={(useful / maxW) * 250} height={18} fill={sun} stroke={ink} strokeWidth={1.5} />
      <rect x={130 + (useful / maxW) * 250} y={y} width={(heat / maxW) * 250} height={18} fill={rust} stroke={ink} strokeWidth={1.5} />
    </g>
  );

  return (
    <ToolLayout
      inputs={
        <>
          <Presets
            items={[
              { label: "Nano on 2S Li-ion", apply: () => { setVin(8.4); setVout(5); setCurrent(150); setTheta("90"); } },
              { label: "Nano on 3S", apply: () => { setVin(12.6); setVout(5); setCurrent(150); setTheta("90"); } },
              { label: "Servo rail from 3S", apply: () => { setVin(12.6); setVout(5); setCurrent(800); setTheta("25"); } },
            ]}
          />
          <NumberField label="Battery voltage (full)" unit="V" value={vinV} onChange={setVin} min={0} step={0.1} />
          <NumberField label="Output voltage" unit="V" value={voutV} onChange={setVout} min={0} step={0.1} />
          <SliderField label="Current on the output" value={currentMa} onChange={setCurrent} min={10} max={1500} step={10} unit="mA" hint="Nano + HM-10 ≈ 60 mA. Add sensors, LEDs, and servos." />
          <SelectField label="Linear regulator" value={thetaJa} onChange={setTheta} options={packages} />
          <SliderField label="Air around it" value={ambientC} onChange={setAmbient} min={-10} max={60} unit="°C" hint="A closed printed body in the sun gets to 45 °C easily." />
          <SliderField label="Step-down module efficiency" value={buckPct} onChange={setBuck} min={60} max={95} unit="%" />
        </>
      }
      results={
        <>
          <Drawing label="Regulator temperature and where the battery's power goes">
            <svg viewBox="0 0 400 210" className="h-auto w-full" role="img" aria-label={`The linear regulator reaches about ${fmt(result.junctionC, 0)} degrees`}>
              <rect width="400" height="210" fill={cream} />
              <rect x={40} y={20} width={30} height={150} rx={15} fill="white" stroke={ink} strokeWidth={2} />
              <rect x={46} y={170 - fillH} width={18} height={fillH} rx={9} fill={result.linearOk ? field : rust} />
              <circle cx={55} cy={182} r={18} fill={result.linearOk ? field : rust} stroke={ink} strokeWidth={2} />
              <line x1={30} y1={170 - (120 / 180) * 150} x2={80} y2={170 - (120 / 180) * 150} stroke={rust} strokeWidth={2} strokeDasharray="4 3" />
              <Label x={84} y={170 - (120 / 180) * 150 + 4} anchor="start" size={10}>
                100 °C
              </Label>
              <Label x={84} y={170 - fillH + 4} anchor="start" size={12}>
                {fmt(result.junctionC, 0)} °C
              </Label>
              {bar(usefulW, result.linearHeatW, 60, `Linear: ${fmt(result.linearInputMa, 0)} mA from the pack`)}
              {bar(usefulW, result.buckHeatW, 120, `Step-down: ${fmt(result.buckInputMa, 0)} mA from the pack`)}
              <rect x={130} y={168} width={12} height={12} fill={sun} stroke={ink} />
              <Label x={146} y={178} anchor="start" size={10} weight={500}>
                used
              </Label>
              <rect x={190} y={168} width={12} height={12} fill={rust} stroke={ink} />
              <Label x={206} y={178} anchor="start" size={10} weight={500}>
                heat
              </Label>
            </svg>
          </Drawing>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Linear regulator heat" value={`${fmt(result.linearHeatW, 2)} W`} sub={`${fmt(result.linearEfficiency * 100, 0)} % efficient`} />
            <Stat label="Step-down heat" value={`${fmt(result.buckHeatW, 2)} W`} sub={`saves ${fmt(result.linearInputMa - result.buckInputMa, 0)} mA from the pack`} />
          </div>
          {!result.headroomOk ? <Note tone="warn">Less than 1.2 V above the output. A linear regulator drops out here; the output sags.</Note> : null}
          {result.linearOk ? (
            <Note tone="ok">The linear regulator copes. A step-down still gives the pack the difference back.</Note>
          ) : (
            <Note tone="warn">Too hot for a linear regulator. It will shut down mid-drive. Use a step-down module.</Note>
          )}
        </>
      }
    />
  );
}

/* --------------------------------------------------------------------- pack */

export function BatteryPack() {
  const [cell, setCell] = useState<CellId>("18650");
  const [series, setSeries] = useState(2);
  const [parallel, setParallel] = useState(1);
  const [runningA, setRunning] = useState(1.1);
  const [stallA, setStall] = useState(6);
  const [brownoutV, setBrownout] = useState(6);
  const result = pack({ cell, series, parallel, runningA, stallA, brownoutV });

  const cw = clamp(300 / result.series, 34, 64);
  const ch = clamp(80 / result.parallel, 18, 34);
  const ox = 200 - (cw * result.series) / 2;
  const vmin = Math.min(result.emptyStallV, brownoutV, result.emptyV) * 0.9;
  const vmax = result.fullV * 1.05;
  const vx = (v: number) => 30 + ((v - vmin) / Math.max(vmax - vmin, 0.1)) * 340;

  return (
    <ToolLayout
      inputs={
        <>
          <SelectField label="Cell" value={cell} onChange={setCell} options={cells.map((item) => ({ value: item.id, label: item.name }))} />
          <SliderField label="In series (adds volts)" value={series} onChange={setSeries} min={1} max={8} unit="S" />
          <SliderField label="In parallel (adds capacity and current)" value={parallel} onChange={setParallel} min={1} max={4} unit="P" />
          <NumberField label="Running current, everything on the pack" unit="A" value={runningA} onChange={setRunning} min={0} step={0.1} />
          <NumberField label="All motors stalled at once" unit="A" value={stallA} onChange={setStall} min={0} step={0.1} hint="Stall current × motors. A TT motor stalls at about 1.5 A at 6 V." />
          <NumberField label="Lowest voltage the driver or board accepts" unit="V" value={brownoutV} onChange={setBrownout} min={0} step={0.1} hint="A Nano on VIN wants about 6.5 V; an L298N loses 2 V on top." />
        </>
      }
      results={
        <>
          <Drawing label="The cells and the voltage they give">
            <svg viewBox="0 0 400 220" className="h-auto w-full" role="img" aria-label={`${result.series}S${result.parallel}P pack, ${fmt(result.nominalV, 1)} volts`}>
              <rect width="400" height="220" fill={cream} />
              {[...Array(result.parallel)].map((_, row) =>
                [...Array(result.series)].map((__, col) => {
                  const x = ox + col * cw;
                  const y = 20 + row * (ch + 6);
                  return (
                    <g key={`${row}-${col}`}>
                      <rect x={x + 3} y={y} width={cw - 10} height={ch} fill={cell === "18650" || cell === "lipo" ? mint : sun} stroke={ink} strokeWidth={2} rx={3} />
                      <rect x={x + cw - 7} y={y + ch / 2 - 4} width={4} height={8} fill={ink} />
                      <Label x={x + cw / 2 - 2} y={y + ch / 2 + 4} size={10} weight={700}>
                        {result.cell.nominalV}V
                      </Label>
                    </g>
                  );
                }),
              )}
              <Label x={200} y={20 + result.parallel * (ch + 6) + 16} size={12}>
                {result.series}S{result.parallel}P · {result.cellCount} cells · {fmt(result.mah, 0)} mAh · {fmt(result.wh, 1)} Wh
              </Label>
              <rect x={vx(result.emptyV)} y={150} width={vx(result.fullV) - vx(result.emptyV)} height={16} fill={field} opacity={0.35} />
              <line x1={30} y1={158} x2={370} y2={158} stroke={ink} strokeWidth={1.5} />
              <line x1={vx(brownoutV)} y1={138} x2={vx(brownoutV)} y2={178} stroke={rust} strokeWidth={3} />
              <Label x={vx(brownoutV)} y={192} size={10}>
                board resets {fmt(brownoutV, 1)} V
              </Label>
              {[
                { v: result.runningV, label: "driving", color: field },
                { v: result.stallV, label: "stall", color: sun },
                { v: result.emptyStallV, label: "stall, nearly empty", color: rust },
              ].map((mark, i) => (
                <g key={mark.label}>
                  <circle cx={vx(mark.v)} cy={158} r={6} fill={mark.color} stroke={ink} strokeWidth={1.5} />
                  <Label x={vx(mark.v)} y={140 - i * 12} size={9} weight={500}>
                    {mark.label} {fmt(mark.v, 1)}
                  </Label>
                </g>
              ))}
            </svg>
          </Drawing>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Voltage" value={`${fmt(result.nominalV, 1)} V`} sub={`${fmt(result.fullV, 1)} full, ${fmt(result.emptyV, 1)} empty`} />
            <Stat label="Max continuous" value={`${fmt(result.maxA, 0)} A`} sub={`pack resistance ${fmt(result.resistanceOhm * 1000, 0)} mΩ`} />
          </div>
          {!result.runningOk ? <Note tone="warn">The cells cannot give the running current. Add cells in parallel or pick stronger ones.</Note> : null}
          {result.brownout ? (
            <Note tone="warn">A stall on a nearly empty pack drops below what the board accepts. Expect resets at the worst moment. Power the board separately, or add a series cell.</Note>
          ) : (
            <Note tone="ok">Even a stall on a tired pack stays above the reset line.</Note>
          )}
        </>
      }
    />
  );
}

/* ----------------------------------------------------------------- 3D print */

export function PrintWeight() {
  const [volumeCm3, setVolume] = useState(120);
  const [infillPct, setInfill] = useState(20);
  const [shellPct, setShell] = useState(30);
  const [material, setMaterial] = useState<MaterialId>("pla");
  const [eurPerKg, setEur] = useState(20);
  const [gramsPerHour, setRate] = useState(12);
  const result = printWeight({ volumeCm3, infillPct, shellPct, material, eurPerKg, gramsPerHour });

  const size = 160;
  const wall = clamp((shellPct / 100) * (size / 2) * 0.6, 3, size / 2 - 4);
  const spacing = infillPct > 0 ? clamp(8 / (infillPct / 100), 6, 200) : 999;
  const inner = size - wall * 2;
  const lines: number[] = [];
  for (let d = -inner; d < inner; d += spacing) lines.push(d);

  return (
    <ToolLayout
      inputs={
        <>
          <Presets
            items={[
              { label: "Kevin's body", apply: () => { setVolume(120); setInfill(20); setShell(30); } },
              { label: "Phone mount", apply: () => { setVolume(40); setInfill(30); setShell(40); } },
              { label: "Wheel hub", apply: () => { setVolume(15); setInfill(50); setShell(50); } },
            ]}
          />
          <NumberField label="Solid volume of the part" unit="cm³" value={volumeCm3} onChange={setVolume} min={0} hint="CAD or the slicer shows it. A 10 × 10 × 1 cm plate is 100 cm³." />
          <SliderField label="Infill" value={infillPct} onChange={setInfill} min={0} max={100} unit="%" />
          <SliderField label="Walls and skins" value={shellPct} onChange={setShell} min={5} max={80} unit="%" hint="Share of the volume that is solid perimeter. Thin parts are mostly shell." />
          <SelectField
            label="Material"
            value={material}
            onChange={(id) => {
              setMaterial(id);
              const next = materials.find((item) => item.id === id);
              if (next) setEur(next.eurPerKg);
            }}
            options={materials.map((item) => ({ value: item.id, label: item.name }))}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField label="Spool price" unit="€/kg" value={eurPerKg} onChange={setEur} min={0} />
            <NumberField label="Printer throughput" unit="g/h" value={gramsPerHour} onChange={setRate} min={1} hint="10–15 g/h for a stock bedslinger." />
          </div>
        </>
      }
      results={
        <>
          <Drawing label="Cross-section of the part: solid walls and the infill pattern">
            <svg viewBox="0 0 400 200" className="h-auto w-full" role="img" aria-label={`${fmt(result.filledShare * 100, 0)} percent of the volume is plastic`}>
              <rect width="400" height="200" fill={cream} />
              <defs>
                <clipPath id="print-inner">
                  <rect x={20 + wall} y={20 + wall} width={inner} height={inner} />
                </clipPath>
              </defs>
              <rect x={20} y={20} width={size} height={size} fill={sun} stroke={ink} strokeWidth={2} />
              <rect x={20 + wall} y={20 + wall} width={inner} height={inner} fill={cream} stroke={ink} strokeWidth={1} />
              <g clipPath="url(#print-inner)">
                {lines.map((d) => (
                  <g key={d}>
                    <line x1={20 + wall + d} y1={20 + wall} x2={20 + wall + d + inner} y2={20 + wall + inner} stroke={rust} strokeWidth={2} />
                    <line x1={20 + wall + d} y1={20 + wall + inner} x2={20 + wall + d + inner} y2={20 + wall} stroke={rust} strokeWidth={2} />
                  </g>
                ))}
              </g>
              <Label x={210} y={50} anchor="start" size={13}>
                {fmt(result.filledShare * 100, 0)} % plastic
              </Label>
              <Label x={210} y={72} anchor="start" size={11} weight={500}>
                {fmt(result.grams, 0)} g of {result.material.name}
              </Label>
              <Label x={210} y={90} anchor="start" size={11} weight={500}>
                {fmt(result.metres, 1)} m of 1.75 mm filament
              </Label>
              <rect x={210} y={120} width={170} height={14} fill="white" stroke={ink} strokeWidth={1.5} />
              <rect x={210} y={120} width={clamp(result.grams / 1000, 0, 1) * 170} height={14} fill={field} />
              <Label x={210} y={152} anchor="start" size={10} weight={500}>
                share of a 1 kg spool: {fmt((result.grams / 1000) * 100, 1)} %
              </Label>
            </svg>
          </Drawing>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Weight" value={`${fmt(result.grams, 0)} g`} />
            <Stat label="Cost" value={`€${fmt(result.eur, 2)}`} />
            <Stat label="Print time" value={`${fmt(result.hours, 1)} h`} />
          </div>
          <p className="text-sm">Every 100 g on the robot costs range and torque. Put the weight into the slope and battery calculators.</p>
          {infillPct > 50 ? <Note tone="info">Above 50 % infill adds weight faster than strength. More walls are usually the better trade.</Note> : null}
        </>
      }
    />
  );
}

/* -------------------------------------------------------------------- solar */

export function SolarCharge() {
  const [panelW, setPanel] = useState(6);
  const [month, setMonth] = useState(4);
  const [effPct, setEff] = useState(60);
  const [packV, setPackV] = useState(7.4);
  const [drivingA, setDrivingA] = useState(1.06);
  const [speedKmh, setSpeed] = useState(1.5);
  const [packWh, setPackWh] = useState(18);
  const base = { panelW, systemEfficiency: effPct / 100, packV, drivingA, speedKmh, packWh };
  const result = solar({ ...base, month });
  const byMonth = monthNames.map((_, m) => solar({ ...base, month: m }).kmPerDay);
  const top = Math.max(...byMonth, CROSSING_KM, 0.1) * 1.1;
  const bx = (m: number) => 30 + m * 30;
  const by = (km: number) => 170 - (km / top) * 140;

  return (
    <ToolLayout
      inputs={
        <>
          <div>
            <p className="text-sm font-semibold">Month</p>
            <div className="mt-1 grid grid-cols-6 gap-1">
              {monthNames.map((name, m) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setMonth(m)}
                  aria-pressed={month === m}
                  className={`border-2 border-ink px-1 py-1 text-sm font-semibold ${month === m ? "bg-ink text-cream" : "bg-cream hover:bg-sun"}`}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
          <SliderField label="Solar panel" value={panelW} onChange={setPanel} min={0} max={30} unit="W" hint="A 6 W panel is about 20 × 25 cm, phone-robot sized." />
          <SliderField label="System efficiency" value={effPct} onChange={setEff} min={20} max={90} unit="%" hint="Charger, angle, dust, clouds that are not in the average. 60 % is honest." />
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField label="Motor pack voltage" unit="V" value={packV} onChange={setPackV} min={0} step={0.1} />
            <NumberField label="Pack size" unit="Wh" value={packWh} onChange={setPackWh} min={0} />
            <NumberField label="Average current driving" unit="A" value={drivingA} onChange={setDrivingA} min={0} step={0.05} />
            <NumberField label="Average speed" unit="km/h" value={speedKmh} onChange={setSpeed} min={0} step={0.1} />
          </div>
        </>
      }
      results={
        <>
          <Drawing label="Kilometres a day the panel pays for, month by month in Slovakia">
            <svg viewBox="0 0 400 200" className="h-auto w-full" role="img" aria-label={`${fmt(result.kmPerDay, 1)} km a day in ${monthNames[month]}`}>
              <rect width="400" height="200" fill={cream} />
              <circle cx={370} cy={26} r={14} fill={sun} stroke={ink} strokeWidth={2} />
              {byMonth.map((km, m) => (
                <g key={m} onClick={() => setMonth(m)} className="cursor-pointer">
                  <rect x={bx(m)} y={by(km)} width={22} height={170 - by(km)} fill={m === month ? sun : leaf} stroke={ink} strokeWidth={m === month ? 2 : 1} />
                  <Label x={bx(m) + 11} y={186} size={9} weight={m === month ? 700 : 500}>
                    {monthNames[m]!.slice(0, 1)}
                  </Label>
                </g>
              ))}
              <line x1={24} y1={by(CROSSING_KM)} x2={390} y2={by(CROSSING_KM)} stroke={rust} strokeWidth={2} strokeDasharray="5 4" />
              <Label x={30} y={by(CROSSING_KM) - 6} anchor="start" size={10}>
                the whole crossing, {CROSSING_KM} km
              </Label>
              <line x1={24} y1={170} x2={390} y2={170} stroke={ink} strokeWidth={1.5} />
            </svg>
          </Drawing>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Energy a day" value={`${fmt(result.whPerDay, 1)} Wh`} sub={`${fmt(result.sunHours, 1)} sun hours in ${monthNames[month]}`} />
            <Stat label="Extra driving" value={`${fmt(result.kmPerDay, 1)} km`} sub={`a day, at ${fmt(result.whPerKm, 1)} Wh per km`} />
          </div>
          <p className="text-sm">
            Fills the {fmt(packWh, 0)} Wh pack in {Number.isFinite(result.daysToFill) ? `${fmt(result.daysToFill, 1)} days` : "never"} of {monthNames[month]} sun.
          </p>
          {result.crossingShare >= 1 ? (
            <Note tone="ok">On paper, one sunny day pays for the whole crossing. Charge while parked; driving and charging at once rarely works.</Note>
          ) : (
            <Note tone="info">A top-up for a lunch break, not a replacement for the pack. Sun hours are rough averages for western Slovakia.</Note>
          )}
        </>
      }
    />
  );
}
