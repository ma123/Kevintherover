"use client";

import { useId, useState } from "react";
import { milestones, youtubeEmbedSrc, type MilestoneStatus } from "@/lib/timeline";

const statusLabel: Record<MilestoneStatus, string> = {
  done: "Done",
  "in-progress": "In progress",
  upcoming: "Upcoming",
};

const statusClass: Record<MilestoneStatus, string> = {
  done: "bg-mint text-ink",
  "in-progress": "bg-rust text-ink",
  upcoming: "border-2 border-ink text-ink",
};

export function Timeline() {
  const [open, setOpen] = useState<number | null>(null);
  const baseId = useId();

  return (
    <ol className="mt-8 grid gap-4">
      {milestones.map((item, index) => {
        const expanded = open === index;
        const panelId = `${baseId}-${index}`;
        const embed = youtubeEmbedSrc(item.youtube);
        const finale = item.finale === true;
        return (
          <li
            key={item.title}
            className={
              finale
                ? "border-2 border-ink bg-field text-cream"
                : "border-2 border-ink bg-cream text-ink"
            }
          >
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={panelId}
              onClick={() => setOpen(expanded ? null : index)}
              className={`w-full cursor-pointer p-4 text-left ${finale ? "hover:bg-leaf" : "hover:bg-sun"}`}
            >
              <span className="flex items-start justify-between gap-3">
                <span className="font-display text-sm font-semibold tabular-nums">
                  {String(index).padStart(2, "0")}
                </span>
                <span
                  className={`px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${
                    finale ? "border-2 border-cream text-cream" : statusClass[item.status]
                  }`}
                >
                  {statusLabel[item.status]}
                </span>
              </span>
              <h3 className="mt-3 font-display text-xl font-semibold leading-tight">{item.title}</h3>
              {item.note ? (
                <p className="mt-2 text-sm font-normal leading-relaxed">{item.note}</p>
              ) : null}
              <span
                className={`mt-4 inline-flex border-2 px-2 py-1 font-display text-xs font-semibold uppercase tracking-wide ${
                  finale ? "border-cream" : "border-ink"
                }`}
              >
                {expanded ? "Close" : "Play"}
              </span>
            </button>
            {expanded ? (
              <div id={panelId} className="px-4 pb-4">
                {embed ? (
                  <iframe
                    className="aspect-video w-full border-2 border-ink bg-ink"
                    src={embed}
                    title={item.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                ) : (
                  <p className="flex aspect-video items-center justify-center border-2 border-ink bg-mint px-6 text-center font-display text-lg font-semibold text-ink">
                    No tape yet.
                  </p>
                )}
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
