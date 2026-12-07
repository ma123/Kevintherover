"use client";

import { useState } from "react";
import { mission } from "@/lib/mission";
import {
  arrivalEstimate,
  batteryRuntime,
  blindDistance,
  checkDrivers,
  CROSSING_KM,
  dataUsage,
  defaultParts,
  drivers,
  evaluateBuild,
  fuseFor,
  motorSpecs,
  packSpecs,
  partsTotal,
  phoneCheck,
  planFor,
  videoLevels,
  voltageDivider,
  wheelSpecs,
  wheelSpeed,
  wireFor,
  type Part,
  type PhoneInput,
} from "@/lib/tools/calc";
import {
  CheckField,
  CrossingBar,
  fmt,
  fmtMinutes,
  Note,
  NumberField,
  Presets,
  SelectField,
  Stat,
  ToolLayout,
} from "./fields";

/* ----------------------------------------------------------- battery runtime */

export function BatteryRuntime() {
  const [capacityMah, setCapacity] = useState(2500);
  const [motors, setMotors] = useState(4);
  const [currentPerMotorA, setCurrent] = useState(0.25);
  const [electronicsMa, setElectronics] = useState(60);
  const [usablePct, setUsable] = useState(80);
  const [speedKmh, setSpeed] = useState(1.5);
  const result = batteryRuntime({
    capacityMah,
    motors,
    currentPerMotorA,
    electronicsMa,
    usable: usablePct / 100,
    speedKmh,
  });
  const preset = (mah: number, count: number, amps: number, kmh: number) => () => {
    setCapacity(mah);
    setMotors(count);
    setCurrent(amps);
    setSpeed(kmh);
  };
  return (
    <ToolLayout
      inputs={
        <>
          <Presets
            items={[
              { label: "4 TT motors, 2× 18650", apply: preset(2500, 4, 0.25, 1.5) },
              { label: "2 TT motors, 4× AA", apply: preset(2000, 2, 0.25, 1.5) },
              { label: "4 big 12 V motors, 3S", apply: preset(2500, 4, 0.6, 2.5) },
            ]}
          />
          <NumberField label="Motor pack capacity" unit="mAh" value={capacityMah} onChange={setCapacity} min={0} />
          <NumberField label="Driven motors" value={motors} onChange={setMotors} min={1} max={16} step={1} />
          <NumberField
            label="Average current per motor while driving"
            unit="A"
            value={currentPerMotorA}
            onChange={setCurrent}
            min={0}
            step={0.05}
            hint="Not the stall current. A TT gearmotor rolling on a floor pulls roughly 0.2–0.3 A."
          />
          <NumberField
            label="Board and Bluetooth"
            unit="mA"
            value={electronicsMa}
            onChange={setElectronics}
            min={0}
            hint="A Nano and an HM-10 together are around 40–70 mA."
          />
          <NumberField
            label="Usable share of the capacity"
            unit="%"
            value={usablePct}
            onChange={setUsable}
            min={10}
            max={100}
            hint="Packs sag before they are empty. 80 % is a fair guess for a healthy one."
          />
          <NumberField label="Average speed" unit="km/h" value={speedKmh} onChange={setSpeed} min={0} step={0.1} />
        </>
      }
      results={
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Driving time" value={fmtMinutes(result.minutes)} sub={`at ${fmt(result.totalA, 2)} A in total`} />
            <Stat label="Range" value={`${fmt(result.rangeKm, 2)} km`} sub={`of ${CROSSING_KM} km to the next village`} />
          </div>
          <CrossingBar
            share={result.crossingShare}
            label={
              result.crossingShare >= 1
                ? `Enough for the crossing, with ${fmt((result.crossingShare - 1) * 100, 0)} % to spare.`
                : `${fmt(result.crossingShare * 100, 0)} % of the crossing on one pack.`
            }
          />
          {result.crossingShare < 1.3 ? (
            <Note tone="warn">
              Plan for stops, grass, and a pack that is older than it looks. Under 130 % of the route is too tight.
            </Note>
          ) : (
            <Note tone="ok">Comfortable on paper. Grass and mud still cost more than a floor.</Note>
          )}
        </>
      }
    />
  );
}

/* --------------------------------------------------------------- wheel speed */

export function WheelSpeed() {
  const [diameterMm, setDiameter] = useState(65);
  const [rpm, setRpm] = useState(200);
  const [loadPct, setLoad] = useState(70);
  const result = wheelSpeed({ diameterMm, rpm, loadFactor: loadPct / 100 });
  const compare = wheelSpecs.map((wheel) => ({
    wheel,
    kmh: wheelSpeed({ diameterMm: wheel.diameterMm, rpm, loadFactor: loadPct / 100 }).kmh,
  }));
  const fastest = Math.max(...compare.map((item) => item.kmh), 0.0001);
  return (
    <ToolLayout
      inputs={
        <>
          <Presets
            items={wheelSpecs.map((wheel) => ({ label: wheel.name, apply: () => setDiameter(wheel.diameterMm) }))}
            label="Wheel"
          />
          <NumberField label="Wheel diameter" unit="mm" value={diameterMm} onChange={setDiameter} min={1} />
          <NumberField
            label="Gearmotor speed, no load"
            unit="rpm"
            value={rpm}
            onChange={setRpm}
            min={0}
            hint="From the motor's listing, at the voltage you really feed it. A TT 1:48 is about 200 rpm at 6 V."
          />
          <NumberField
            label="Speed under load"
            unit="%"
            value={loadPct}
            onChange={setLoad}
            min={10}
            max={100}
            hint="A phone, a pack, and grass slow the motor. 60–75 % is typical."
          />
        </>
      }
      results={
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Speed" value={`${fmt(result.kmh, 2)} km/h`} sub={`${fmt(result.metresPerSecond * 100, 0)} cm per second`} />
            <Stat label="3.9 km takes" value={fmtMinutes(result.crossingMinutes)} sub="of pure driving, no stops" />
          </div>
          <p className="text-sm">Walking pace is about 5 km/h. Someone has to walk behind the robot anyway.</p>
          <div>
            <p className="text-sm font-semibold">Same motor, other wheels</p>
            <ul className="mt-2 space-y-2">
              {compare.map(({ wheel, kmh }) => (
                <li key={wheel.id} className="text-sm">
                  <div className="flex justify-between gap-2">
                    <span>
                      {wheel.name} ({wheel.diameterMm} mm)
                    </span>
                    <span className="tabular-nums">{fmt(kmh, 2)} km/h</span>
                  </div>
                  <div className="mt-1 h-2 bg-cream/20">
                    <div className="h-2 bg-sun" style={{ width: `${(kmh / fastest) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
          {diameterMm < 60 ? <Note tone="warn">Wheels this small are for floors, not fields.</Note> : null}
        </>
      }
    />
  );
}

/* ------------------------------------------------------------- video delay */

const networkPresets = [
  { label: "Home Wi-Fi", ms: 150 },
  { label: "LTE", ms: 400 },
  { label: "LTE through a relay", ms: 650 },
  { label: "Weak signal", ms: 1200 },
];

export function VideoDelay() {
  const [speedKmh, setSpeed] = useState(1.5);
  const [videoMs, setVideo] = useState(400);
  const [reactionMs, setReaction] = useState(250);
  const [controlMs, setControl] = useState(100);
  const result = blindDistance({ speedKmh, videoMs, reactionMs, controlMs });
  const parts = [
    { label: "Picture still late", m: result.unseenM, color: "bg-rust" },
    { label: "You react", m: result.reactionM, color: "bg-sun" },
    { label: "Stop travels back", m: result.commandM, color: "bg-mint" },
  ];
  return (
    <ToolLayout
      inputs={
        <>
          <Presets items={networkPresets.map((item) => ({ label: item.label, apply: () => setVideo(item.ms) }))} label="Network" />
          <NumberField label="Robot speed" unit="km/h" value={speedKmh} onChange={setSpeed} min={0} step={0.1} />
          <NumberField
            label="Video delay"
            unit="ms"
            value={videoMs}
            onChange={setVideo}
            min={0}
            hint="Time from the lens to your screen. Wave at the camera and count, or use the presets."
          />
          <NumberField label="Your reaction time" unit="ms" value={reactionMs} onChange={setReaction} min={0} />
          <NumberField
            label="Stop command to the wheels"
            unit="ms"
            value={controlMs}
            onChange={setControl}
            min={0}
            hint="Browser to phone to Bluetooth to the board. If the line is lost, the board's 400 ms watchdog stops the wheels anyway."
          />
        </>
      }
      results={
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Driven before it stops" value={`${fmt(result.totalM * 100, 0)} cm`} sub={`in ${fmt(result.totalMs / 1000, 2)} s`} />
            <Stat label="Before you even see it" value={`${fmt(result.unseenM * 100, 0)} cm`} sub="the picture is that far behind" />
          </div>
          <div>
            <div className="flex h-6 border-2 border-cream" aria-hidden="true">
              {parts.map((part) => (
                <div
                  key={part.label}
                  className={part.color}
                  style={{ width: `${result.totalM > 0 ? (part.m / result.totalM) * 100 : 0}%` }}
                />
              ))}
            </div>
            <ul className="mt-2 grid gap-1 text-sm">
              {parts.map((part) => (
                <li key={part.label} className="flex items-center gap-2">
                  <span className={`inline-block h-3 w-3 border border-cream ${part.color}`} aria-hidden="true" />
                  {part.label}: {fmt(part.m * 100, 0)} cm
                </li>
              ))}
            </ul>
          </div>
          <Note>Gearmotors coast a little after the stop as well. Leave more room than this, not less.</Note>
        </>
      }
    />
  );
}

/* --------------------------------------------------------------- divider */

const packVoltages = [
  { label: "4× AA (6 V)", v: 6 },
  { label: "2S Li-ion (8.4 V)", v: 8.4 },
  { label: "3S Li-ion (12.6 V)", v: 12.6 },
  { label: "4S Li-ion (16.8 V)", v: 16.8 },
];

export function VoltageDivider() {
  const [rTop, setTop] = useState(30000);
  const [rBottom, setBottom] = useState(10000);
  const [maxPackV, setMax] = useState(8.4);
  const [refMv, setRef] = useState(5000);
  const result = voltageDivider({ rTopOhm: rTop, rBottomOhm: rBottom, maxPackV, refMv });
  const factor = result.mvPerStep;
  return (
    <ToolLayout
      inputs={
        <>
          <Presets items={packVoltages.map((item) => ({ label: item.label, apply: () => setMax(item.v) }))} label="Pack, full" />
          <NumberField label="Top resistor (pack to pin)" unit="Ω" value={rTop} onChange={setTop} min={0} />
          <NumberField label="Bottom resistor (pin to GND)" unit="Ω" value={rBottom} onChange={setBottom} min={0} />
          <NumberField label="Pack voltage, fully charged" unit="V" value={maxPackV} onChange={setMax} min={0} step={0.1} />
          <NumberField
            label="ADC reference"
            unit="mV"
            value={refMv}
            onChange={setRef}
            min={1}
            hint="5000 on a 5 V Nano. 3300 on a 3.3 V board such as an ESP32."
          />
        </>
      }
      results={
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="On the pin at full charge" value={`${fmt(result.pinAtMaxMv / 1000, 2)} V`} sub={`limit ${fmt(refMv / 1000, 1)} V`} />
            <Stat label="Highest readable pack" value={`${fmt(result.maxReadableV, 1)} V`} sub={`${fmt(result.mvPerStep, 1)} mV per step`} />
          </div>
          {result.safe ? (
            <Note tone="ok">Safe. The pin stays under the reference even with a full pack.</Note>
          ) : (
            <Note tone="warn">Not safe. Make the top resistor bigger or the bottom one smaller.</Note>
          )}
          <p className="text-sm">
            The divider drains {fmt(result.drainUa, 0)} µA from the pack all the time. Under 1 mA is fine; very large
            resistors make the reading noisy.
          </p>
          <div>
            <p className="text-sm font-semibold">For the sketch</p>
            <pre className="mt-2 overflow-x-auto border-2 border-cream bg-ink p-3 text-xs text-cream">
              {`const long R_TOP = ${Math.round(rTop)}L;
const long R_BOTTOM = ${Math.round(rBottom)}L;
const long ADC_REF_MV = ${Math.round(refMv)}L;
// packMv = analogRead(A0) * ${fmt(factor, 3)}`}
            </pre>
          </div>
        </>
      }
    />
  );
}

/* ------------------------------------------------------ driver, fuse, wire */

export function DriverPicker() {
  const [motors, setMotors] = useState(4);
  const [perChannel, setPerChannel] = useState(1);
  const [runningA, setRunning] = useState(0.25);
  const [stallA, setStall] = useState(1.5);
  const [packV, setPackV] = useState(7.4);
  const checks = checkDrivers({ motors, motorsPerChannel: perChannel, runningA, stallA, packV });
  const totalRunning = runningA * Math.max(1, Math.round(motors));
  const fuse = fuseFor(totalRunning);
  const wire = wireFor(fuse);
  return (
    <ToolLayout
      inputs={
        <>
          <Presets
            items={[
              { label: "4 TT motors on 2S", apply: () => { setMotors(4); setPerChannel(1); setRunning(0.25); setStall(1.5); setPackV(7.4); } },
              { label: "2 × 25GA on 3S", apply: () => { setMotors(2); setPerChannel(1); setRunning(0.4); setStall(2.5); setPackV(11.1); } },
              { label: "4 × 37GA on 3S", apply: () => { setMotors(4); setPerChannel(1); setRunning(0.6); setStall(5); setPackV(11.1); } },
            ]}
          />
          <NumberField label="Motors" value={motors} onChange={setMotors} min={1} max={16} step={1} />
          <NumberField
            label="Motors per driver channel"
            value={perChannel}
            onChange={setPerChannel}
            min={1}
            max={4}
            step={1}
            hint="Kevin gives every motor its own channel: 1. Two motors in parallel on one channel: 2."
          />
          <NumberField label="Running current per motor" unit="A" value={runningA} onChange={setRunning} min={0} step={0.05} />
          <NumberField
            label="Stall current per motor"
            unit="A"
            value={stallA}
            onChange={setStall}
            min={0}
            step={0.1}
            hint="From the listing. If it is missing, assume 5–6 times the running current."
          />
          <NumberField label="Motor pack voltage" unit="V" value={packV} onChange={setPackV} min={0} step={0.1} />
        </>
      }
      results={
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Fuse" value={`${fmt(fuse, fuse % 1 ? 1 : 0)} A`} sub={`for ${fmt(totalRunning, 2)} A running`} />
            <Stat label="Motor pack wire" value={`${wire.awg} AWG`} sub={`about ${fmt(wire.mm2, 2)} mm², rated for the fuse`} />
          </div>
          <ul className="grid gap-2">
            {checks.map((check) => (
              <li key={check.driver.id} className={`border-2 border-ink p-3 text-ink ${check.ok ? (check.stallRisk ? "bg-sun" : "bg-mint") : "bg-cream"}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-display text-lg font-semibold">{check.driver.name}</span>
                  <span className="text-sm font-semibold">
                    {check.ok ? (check.stallRisk ? "Works, watch stalls" : "Fits") : "Does not fit"}
                    {check.ok ? ` · ${check.boards} board${check.boards > 1 ? "s" : ""}` : ""}
                  </span>
                </div>
                <p className="mt-1 text-sm">{check.ok ? check.driver.note : check.reasons.join(" ")}</p>
              </li>
            ))}
          </ul>
          <p className="text-sm">
            Ratings are typical datasheet values per channel, rounded down. Heat sinks and airflow move them; cheap clones
            move them the other way.
          </p>
        </>
      }
    />
  );
}

/* -------------------------------------------------------------- mobile data */

export function MobileData() {
  const [videoKbps, setVideo] = useState<number>(150);
  const [secondCamera, setSecond] = useState(false);
  const [audio, setAudio] = useState(true);
  const [minutes, setMinutes] = useState(120);
  const [sessions, setSessions] = useState(4);
  const result = dataUsage({ videoKbps, secondCamera, audio, minutes: minutes * sessions });
  const plan = planFor(result.megabytes);
  return (
    <ToolLayout
      inputs={
        <>
          <SelectField
            label="Picture"
            value={String(videoKbps)}
            onChange={(value) => setVideo(Number(value))}
            options={[
              ...videoLevels.map((level) => ({ value: String(level.kbps), label: level.label })),
              { value: "0", label: "No video (sound and telemetry only)" },
            ]}
          />
          <CheckField label="Second camera on (small, 250 kbps)" checked={secondCamera} onChange={setSecond} />
          <CheckField label="Microphone on" checked={audio} onChange={setAudio} />
          <NumberField label="Minutes per drive" unit="min" value={minutes} onChange={setMinutes} min={0} />
          <NumberField
            label="Drives this month"
            value={sessions}
            onChange={setSessions}
            min={0}
            step={1}
            hint="Tests and rehearsals count. They are most of the data."
          />
        </>
      }
      results={
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Data this month" value={result.megabytes >= 1000 ? `${fmt(result.megabytes / 1000, 2)} GB` : `${fmt(result.megabytes, 0)} MB`} />
            <Stat label="Per hour" value={`${fmt(result.perHourMb, 0)} MB`} sub={`${fmt(result.kbps, 0)} kbps uploaded`} />
          </div>
          <Note tone={plan ? "ok" : "warn"}>
            {plan ? `A ${plan} GB plan covers it with room for retries.` : "More than a normal plan. Use the small picture."}
          </Note>
          <p className="text-sm">
            This is the robot&apos;s upload. The watcher downloads about the same. The robot app does not record anything, so
            nothing is uploaded later.
          </p>
        </>
      }
    />
  );
}

/* ---------------------------------------------------------------- phone check */

export function PhoneCheck() {
  const [input, setInput] = useState<PhoneInput>({
    android: 10,
    camera: "fine",
    microphone: true,
    bluetooth: true,
    battery: "good",
  });
  const set = <K extends keyof PhoneInput>(key: K) => (value: PhoneInput[K]) =>
    setInput((current) => ({ ...current, [key]: value }));
  const result = phoneCheck(input);
  const card = (title: string, verdict: { ok: boolean; reasons: string[] }, okText: string) => (
    <div className={`border-2 border-ink p-4 text-ink ${verdict.ok ? "bg-mint" : "bg-cream"}`}>
      <p className="text-xs font-semibold uppercase tracking-[0.14em]">{title}</p>
      <p className="mt-1 font-display text-2xl font-semibold">{verdict.ok ? "Yes" : "Not this one"}</p>
      {verdict.reasons.length ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          {verdict.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm">{okText}</p>
      )}
    </div>
  );
  return (
    <ToolLayout
      inputs={
        <>
          <NumberField
            label="Android version"
            value={input.android}
            onChange={set("android")}
            min={1}
            max={20}
            step={1}
            hint="Settings → About phone → Android version."
          />
          <SelectField
            label="Back camera"
            value={input.camera}
            onChange={set("camera")}
            options={[
              { value: "fine", label: "Works, lens is clean" },
              { value: "scratched", label: "Works, lens is scratched" },
              { value: "cracked", label: "Lens is cracked" },
              { value: "none", label: "Does not work" },
            ]}
          />
          <SelectField
            label="Battery"
            value={input.battery}
            onChange={set("battery")}
            options={[
              { value: "good", label: "Lasts a normal day" },
              { value: "weak", label: "Dies early or at 30–40 %" },
              { value: "swollen", label: "Swollen, the back bulges" },
            ]}
          />
          <CheckField label="Microphone works (calls are heard)" checked={input.microphone} onChange={set("microphone")} />
          <CheckField label="Bluetooth works" checked={input.bluetooth} onChange={set("bluetooth")} />
        </>
      }
      results={
        <div className="grid gap-3">
          {card("As a security camera", result.camera, "Plug it in, give it air, and it can sit on a shelf.")}
          {card("As a robot's brain", result.robot, "It has what Kevin has: eyes, ears, Bluetooth, and a battery.")}
        </div>
      }
    />
  );
}

/* ----------------------------------------------------------------- parts list */

type Row = Part & { on: boolean };

export function PartsList() {
  const [rows, setRows] = useState<Row[]>(() => defaultParts.map((part) => ({ ...part, on: part.required })));
  const update = (id: string, patch: Partial<Row>) =>
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  const chosen = rows.filter((row) => row.on);
  const total = partsTotal(chosen);
  const groups: { id: Part["group"]; label: string }[] = [
    { id: "brain", label: "Brain" },
    { id: "motion", label: "Motion" },
    { id: "power", label: "Power" },
    { id: "body", label: "Body" },
  ];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-ink bg-field p-5 text-cream print:border-0 print:bg-white print:p-0 print:text-ink">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em]">Total, rough</p>
          <p className="font-display text-4xl font-semibold tabular-nums">€{fmt(total, 2)}</p>
          <p className="text-sm">{chosen.length} parts ticked. The phone is the part you already have.</p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="border-2 border-cream bg-sun px-4 py-2.5 font-display font-semibold text-ink hover:bg-cream"
          >
            Save as PDF
          </button>
          <button
            type="button"
            onClick={() => setRows(defaultParts.map((part) => ({ ...part, on: part.required })))}
            className="border-2 border-cream px-4 py-2.5 font-display font-semibold hover:bg-cream hover:text-ink"
          >
            Reset
          </button>
        </div>
      </div>
      {groups.map((group) => (
        <section key={group.id} className="break-inside-avoid">
          <h2 className="font-display text-2xl font-semibold">{group.label}</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[34rem] border-2 border-ink bg-white/60 text-left text-sm">
              <thead className="border-b-2 border-ink bg-cream">
                <tr>
                  <th className="w-10 p-2" scope="col">
                    <span className="sr-only">Include</span>
                  </th>
                  <th className="p-2" scope="col">Part</th>
                  <th className="w-20 p-2" scope="col">Qty</th>
                  <th className="w-24 p-2" scope="col">€ each</th>
                  <th className="w-20 p-2 text-right" scope="col">€</th>
                </tr>
              </thead>
              <tbody>
                {rows
                  .filter((row) => row.group === group.id)
                  .map((row) => (
                    <tr key={row.id} className={`border-t border-ink/30 ${row.on ? "" : "text-ink/50 print:hidden"}`}>
                      <td className="p-2">
                        <input
                          type="checkbox"
                          aria-label={`Include ${row.name}`}
                          className="h-5 w-5 accent-[#2e5e3e]"
                          checked={row.on}
                          onChange={(event) => update(row.id, { on: event.target.checked })}
                        />
                      </td>
                      <td className="p-2">
                        <span className="font-semibold">{row.name}</span>
                        <span className="block text-xs text-ink/70">{row.note}</span>
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min={0}
                          step={1}
                          aria-label={`Quantity of ${row.name}`}
                          className="w-16 border-2 border-ink bg-white px-2 py-1 tabular-nums"
                          value={row.qty}
                          onChange={(event) => update(row.id, { qty: Number(event.target.value) || 0 })}
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          aria-label={`Price of one ${row.name}`}
                          className="w-20 border-2 border-ink bg-white px-2 py-1 tabular-nums"
                          value={row.eur}
                          onChange={(event) => update(row.id, { eur: Number(event.target.value) || 0 })}
                        />
                      </td>
                      <td className="p-2 text-right tabular-nums">{row.on ? fmt(row.qty * row.eur, 2) : "–"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------ build your own */

export function BuildYourOwn() {
  const [motorId, setMotor] = useState("tt");
  const [wheelId, setWheel] = useState("tt65");
  const [packId, setPack] = useState("li2s");
  const [driverId, setDriver] = useState("l9110s");
  const [motors, setMotors] = useState<"2" | "4">("4");
  const result = evaluateBuild({ motorId, wheelId, packId, driverId, motors: motors === "2" ? 2 : 4 });
  return (
    <ToolLayout
      inputs={
        <>
          <Presets
            items={[
              { label: "Like Kevin today", apply: () => { setMotor("tt"); setWheel("toy"); setPack("li2s"); setDriver("l9110s"); setMotors("4"); } },
              { label: "Field-ready", apply: () => { setMotor("ga25"); setWheel("rc130"); setPack("li3s"); setDriver("tb6612"); setMotors("4"); } },
              { label: "Cheapest", apply: () => { setMotor("tt"); setWheel("tt65"); setPack("aa4"); setDriver("l9110s"); setMotors("2"); } },
            ]}
          />
          <SelectField
            label="Motors"
            value={motorId}
            onChange={setMotor}
            options={motorSpecs.map((motor) => ({ value: motor.id, label: `${motor.name}, ${motor.rpm} rpm at ${motor.ratedV} V` }))}
          />
          <SelectField
            label="How many"
            value={motors}
            onChange={setMotors}
            options={[
              { value: "2", label: "2 motors and a caster" },
              { value: "4", label: "4 motors, skid steering (like Kevin)" },
            ]}
          />
          <SelectField
            label="Wheels"
            value={wheelId}
            onChange={setWheel}
            options={wheelSpecs.map((wheel) => ({ value: wheel.id, label: `${wheel.name} (${wheel.diameterMm} mm)` }))}
          />
          <SelectField
            label="Motor battery"
            value={packId}
            onChange={setPack}
            options={packSpecs.map((pack) => ({ value: pack.id, label: `${pack.name}, ${pack.volts} V, ${pack.mah} mAh` }))}
          />
          <SelectField
            label="Motor driver"
            value={driverId}
            onChange={setDriver}
            options={drivers.map((driver) => ({ value: driver.id, label: driver.name }))}
          />
          <p className="text-xs text-ink/70">
            Kevin&apos;s exact motors and pack are not published. &ldquo;Like Kevin&rdquo; uses typical parts for that kind of
            build.
          </p>
        </>
      }
      results={
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Speed" value={`${fmt(result.kmh, 2)} km/h`} sub={`motors see about ${fmt(result.motorV, 1)} V`} />
            <Stat label="Range" value={`${fmt(result.rangeKm, 1)} km`} sub={`${fmtMinutes(result.minutes)} of driving`} />
            <Stat label="Parts, rough" value={`€${fmt(result.eur, 0)}`} sub="without the phone" />
            <Stat label="Fuse" value={`${fmt(result.fuseA, result.fuseA % 1 ? 1 : 0)} A`} sub={`${result.driverCheck.boards} × ${result.driver.name}`} />
          </div>
          <CrossingBar
            share={result.rangeKm / CROSSING_KM}
            label={result.canCross ? "Could cross the 3.9 km on one pack, on paper." : "Would not reach the next village on one pack."}
          />
          {result.warnings.length ? (
            <ul className="grid gap-2">
              {result.warnings.map((warning) => (
                <li key={warning}>
                  <Note tone="warn">{warning}</Note>
                </li>
              ))}
            </ul>
          ) : (
            <Note tone="ok">No red flags. Now test stop with the wheels in the air.</Note>
          )}
        </>
      }
    />
  );
}

/* ---------------------------------------------------------------- arrival */

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Europe/Bratislava" });

export function ArrivalEstimator() {
  const [drivenKm, setDriven] = useState<number>(mission.drivenKm);
  const [metresPerDay, setPerDay] = useState(400);
  const [daysPerWeek, setDays] = useState(2);
  const [startIso, setStart] = useState("2027-03-01");
  const from = new Date(`${startIso}T12:00:00Z`);
  const valid = !Number.isNaN(from.getTime());
  const result = arrivalEstimate({
    drivenKm,
    kmPerDay: metresPerDay / 1000,
    daysPerWeek,
    from: valid ? from : new Date(),
  });
  return (
    <ToolLayout
      inputs={
        <>
          <Presets
            items={[
              { label: "Careful", apply: () => { setPerDay(250); setDays(1); } },
              { label: "Steady", apply: () => { setPerDay(400); setDays(2); } },
              { label: "Optimistic", apply: () => { setPerDay(1000); setDays(3); } },
            ]}
            label="Pace"
          />
          <NumberField
            label="Already driven on the route"
            unit="km"
            value={drivenKm}
            onChange={setDriven}
            min={0}
            max={CROSSING_KM}
            step={0.1}
            hint={`Kevin's real number today: ${fmt(mission.drivenKm, 1)} km. The route drives start outdoors.`}
          />
          <NumberField label="Metres per driving day" unit="m" value={metresPerDay} onChange={setPerDay} min={0} step={50} />
          <NumberField label="Driving days per week" value={daysPerWeek} onChange={setDays} min={0} max={7} step={1} />
          <div>
            <label htmlFor="arrival-start" className="block text-sm font-semibold">
              Counting from
            </label>
            <input
              id="arrival-start"
              type="date"
              className="mt-1 w-full border-2 border-ink bg-white px-3 py-2"
              value={startIso}
              onChange={(event) => setStart(event.target.value)}
            />
            <p className="mt-1 text-xs text-ink/70">The first outdoor drives are planned for spring 2027.</p>
          </div>
        </>
      }
      results={
        <>
          <Stat
            label="Kevin reaches the next village"
            value={result.arrival ? dateFormat.format(result.arrival) : "Not at this pace"}
            sub={
              Number.isFinite(result.drivingDays)
                ? `${result.drivingDays} driving days, about ${fmt(result.weeks, 1)} weeks`
                : "Set a pace above zero."
            }
          />
          <CrossingBar share={drivenKm / CROSSING_KM} label={`${fmt(result.remainingKm, 1)} km still to go`} />
          <p className="text-sm">
            The plan says {mission.target}. The real date is announced on the front page and to the email list first,
            not by this calculator.
          </p>
        </>
      }
    />
  );
}

