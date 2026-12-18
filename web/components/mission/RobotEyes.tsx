"use client";

import { useState } from "react";
import type { EyeUse, ViewSample } from "@/lib/protocol";
import { EYE_USES, metersText, viewTone } from "@/lib/view";

/** Free metres left, ahead, and right, on the picture. Nothing without a model on the phone. */
export function ViewStrip({ view }: { view: ViewSample }) {
  if (view.use === "off") return null;
  if (view.center === undefined) {
    return <span className="border-2 border-ink bg-cream px-2 py-0.5 text-ink">Eyes: nothing fresh</span>;
  }
  const lanes = [
    ["Left", view.left],
    ["Ahead", view.center],
    ["Right", view.right],
  ] as const;
  return (
    <span className="inline-flex border-2 border-ink text-ink" aria-label="Free ground the camera sees">
      {lanes.map(([label, meters]) => (
        <span
          key={label}
          className={`px-2 py-0.5 tabular-nums not-first:border-l-2 not-first:border-ink ${
            { clear: "bg-cream", near: "bg-sun", blocked: "bg-rust" }[viewTone(meters)]
          }`}
        >
          {label} {metersText(meters)}
        </span>
      ))}
    </span>
  );
}

/** What Kevin does with what he sees, and how high his camera sits. */
export function RobotEyes({
  name,
  view,
  onSet,
}: {
  name: string;
  view: ViewSample;
  onSet: (change: { use?: EyeUse; heightCm?: number }) => void;
}) {
  const [height, setHeight] = useState(String(view.heightCm));
  const cm = Number(height);
  const valid = height.trim() !== "" && Number.isInteger(cm) && cm >= 3 && cm <= 150;
  return (
    <section className="mt-4" aria-labelledby="eyes-title">
      <h3 id="eyes-title" className="text-sm font-semibold">
        Eyes
      </h3>
      <p className="mt-1 max-w-prose text-sm">
        {view.eye} · one look takes {view.costMs} ms, every {view.everyMs} ms
        {view.everyMs > 500 ? `. Too slow to drive by on this phone, so ${name} won't start Auto with the brake on.` : "."}
      </p>
      <div role="radiogroup" aria-labelledby="eyes-title" className="mt-2 grid gap-1.5">
        {EYE_USES.map(({ use, label, text }) => (
          <label key={use} className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="radio"
              name="eye-use"
              className="size-5 shrink-0 accent-field"
              checked={view.use === use}
              onChange={() => onSet({ use })}
            />
            <span>
              <strong>{label}</strong> {text}
            </span>
          </label>
        ))}
      </div>
      <form
        className="mt-2 flex flex-wrap items-center gap-2 text-sm"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) onSet({ heightCm: cm });
        }}
      >
        <label htmlFor="eye-height">Camera above the ground, in cm</label>
        <input
          id="eye-height"
          inputMode="numeric"
          value={height}
          onChange={(event) => setHeight(event.target.value)}
          className="min-h-11 w-20 border-2 border-ink bg-white px-2 text-base"
        />
        <button
          type="submit"
          disabled={!valid || cm === view.heightCm}
          className="min-h-11 border-2 border-ink bg-cream px-4 font-semibold hover:bg-sun/40 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Save
        </button>
        <span>Every distance depends on it. 3 to 150.</span>
      </form>
    </section>
  );
}
