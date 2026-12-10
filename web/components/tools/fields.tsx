"use client";

import { useId, useState, type ReactNode } from "react";

/** A number input that lets people type freely and reports only real numbers. */
export function NumberField({
  label,
  value,
  onChange,
  unit,
  min,
  max,
  step = "any",
  hint,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  unit?: string;
  min?: number;
  max?: number;
  step?: number | "any";
  hint?: string;
}) {
  const id = useId();
  const [text, setText] = useState(String(value));
  const [lastValue, setLastValue] = useState(value);
  // A preset changed the value from outside: show it.
  if (value !== lastValue) {
    setLastValue(value);
    if (Number(text) !== value) setText(String(value));
  }
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      <div className="mt-1 flex items-stretch border-2 border-ink bg-white focus-within:outline focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          className="w-full min-w-0 bg-transparent px-3 py-2 tabular-nums outline-none"
          value={text}
          min={min}
          max={max}
          step={step}
          onChange={(event) => {
            const next = event.target.value;
            setText(next);
            const parsed = Number(next);
            if (next.trim() !== "" && Number.isFinite(parsed)) {
              setLastValue(parsed);
              onChange(parsed);
            }
          }}
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        {unit ? (
          <span className="flex items-center border-l-2 border-ink bg-cream px-3 text-sm">{unit}</span>
        ) : null}
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs text-ink/70">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** A slider with its value beside it, for numbers people like to drag. */
export function SliderField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  format,
  hint,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  format?: (value: number) => string;
  hint?: string;
}) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="block text-sm font-semibold">
          {label}
        </label>
        <output htmlFor={id} className="font-display text-sm font-semibold tabular-nums">
          {format ? format(value) : value}
          {unit ? ` ${unit}` : ""}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="mt-2 h-2 w-full cursor-pointer accent-[#2e5e3e]"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs text-ink/70">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** A live drawing at the top of the results. */
export function Drawing({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="border-2 border-cream bg-cream p-2 text-ink">
      {children}
      <figcaption className="sr-only">{label}</figcaption>
    </figure>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  onChange,
  options,
  hint,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
  hint?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      <select
        id={id}
        className="mt-1 w-full border-2 border-ink bg-white px-3 py-2"
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint ? <p className="mt-1 text-xs text-ink/70">{hint}</p> : null}
    </div>
  );
}

export function CheckField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
      <input
        type="checkbox"
        className="h-5 w-5 accent-[#2e5e3e]"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}

/** Quick-fill buttons above a form. */
export function Presets({
  label = "Start from",
  items,
}: {
  label?: string;
  items: readonly { label: string; apply: () => void }[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">{label}:</span>
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          onClick={item.apply}
          className="border-2 border-ink bg-cream px-3 py-1.5 text-sm font-semibold hover:bg-ink hover:text-cream"
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

/** The input half and the answer half of a calculator. */
export function ToolLayout({ inputs, results }: { inputs: ReactNode; results: ReactNode }) {
  return (
    <div className="grid gap-6 md:grid-cols-[1fr_1fr]">
      <div className="space-y-4 border-2 border-ink bg-white/60 p-5">{inputs}</div>
      <div className="space-y-4 border-2 border-ink bg-field p-5 text-cream" aria-live="polite">
        {results}
      </div>
    </div>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="border-2 border-cream p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cream/75">{label}</p>
      <p className="mt-1 font-display text-3xl font-semibold tabular-nums">{value}</p>
      {sub ? <p className="mt-1 text-sm text-cream/85">{sub}</p> : null}
    </div>
  );
}

export function Note({ tone = "info", children }: { tone?: "info" | "warn" | "ok"; children: ReactNode }) {
  const color = tone === "warn" ? "bg-rust text-ink" : tone === "ok" ? "bg-mint text-ink" : "bg-cream text-ink";
  return <p className={`border-2 border-ink px-3 py-2 text-sm font-semibold ${color}`}>{children}</p>;
}

/** Route bar: how much of the 3.9 km a number covers. */
export function CrossingBar({ share, label }: { share: number; label: string }) {
  const percent = Math.max(0, Math.min(100, share * 100));
  return (
    <div>
      <div
        className="relative h-4 border-2 border-cream"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
      >
        <div className="absolute inset-y-0 left-0 bg-sun" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-1 text-sm">{label}</p>
    </div>
  );
}

export function fmt(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return "–";
  return value.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function fmtMinutes(minutes: number): string {
  if (!Number.isFinite(minutes)) return "never";
  if (minutes < 1) return `${Math.round(minutes * 60)} s`;
  if (minutes < 120) return `${Math.round(minutes)} min`;
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes - hours * 60);
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}
