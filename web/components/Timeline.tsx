"use client";

import { useId, useState } from "react";
import {
  chapters,
  milestones,
  milestonesInChapter,
  releasedCount,
  youtubeEmbedSrc,
  type ChapterId,
  type MilestoneStatus,
} from "@/lib/timeline";

const statusLabel: Record<MilestoneStatus, string> = {
  done: "Out",
  "in-progress": "Building now",
  upcoming: "Planned",
};

const statusClass: Record<MilestoneStatus, string> = {
  done: "border-2 border-ink bg-mint text-ink",
  "in-progress": "border-2 border-ink bg-rust text-ink",
  upcoming: "border-2 border-ink bg-cream text-ink",
};

/** Chapters that hold a released or in-progress episode start open. */
function initiallyOpen(): Set<ChapterId> {
  return new Set(
    milestones
      .filter((item) => item.status !== "upcoming")
      .map((item) => item.chapter),
  );
}

export function Timeline() {
  const [openChapters, setOpenChapters] = useState<Set<ChapterId>>(initiallyOpen);
  const [playing, setPlaying] = useState<number | null>(null);
  const baseId = useId();
  const released = releasedCount();
  const percent = Math.round((released / milestones.length) * 100);

  function toggleChapter(id: ChapterId) {
    setOpenChapters((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="mt-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full max-w-xs">
          <p className="text-sm">
            <span className="font-semibold">
              {released} of {milestones.length}
            </span>{" "}
            episodes out
          </p>
          <div
            className="mt-2 h-3 border-2 border-ink bg-cream"
            role="progressbar"
            aria-label="Episodes out"
            aria-valuemin={0}
            aria-valuemax={milestones.length}
            aria-valuenow={released}
          >
            <div className="h-full bg-field" style={{ width: `${Math.max(percent, 2)}%` }} />
          </div>
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Legend">
          {(Object.keys(statusLabel) as MilestoneStatus[]).map((status) => (
            <li key={status} className="flex items-center gap-1.5">
              <span className={`inline-block h-2.5 w-2.5 ${statusClass[status]}`} aria-hidden="true" />
              {statusLabel[status]}
            </li>
          ))}
        </ul>
      </div>

      <ol className="mt-6 grid gap-4">
        {chapters.map((chapter, chapterIndex) => {
          const items = milestonesInChapter(chapter.id);
          const open = openChapters.has(chapter.id);
          const panelId = `${baseId}-chapter-${chapter.id}`;
          const final = chapter.id === "crossing";
          return (
            <li
              key={chapter.id}
              className={`border-2 border-ink ${final ? "bg-field text-cream" : "bg-cream text-ink"}`}
            >
              <button
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => toggleChapter(chapter.id)}
                className={`flex w-full cursor-pointer flex-wrap items-center gap-x-5 gap-y-2 p-4 text-left sm:p-5 ${
                  final ? "hover:bg-leaf" : "hover:bg-sun"
                }`}
              >
                <span className="min-w-24 font-display text-xs font-semibold uppercase tracking-[0.14em]">
                  Chapter {chapterIndex + 1}
                </span>
                <span className="min-w-0 flex-[999_1_14rem]">
                  <span className="block font-display text-2xl font-semibold leading-tight">
                    {chapter.name}
                  </span>
                  <span className="mt-0.5 block text-sm opacity-85">{chapter.dek}</span>
                </span>
                <span className="text-sm font-semibold">{chapter.when}</span>
                <span
                  className={`border-2 px-2 py-1 font-display text-xs font-semibold uppercase tracking-wide ${
                    final ? "border-cream" : "border-ink"
                  }`}
                >
                  {open ? "Hide" : `${items.length} episodes`}
                </span>
              </button>

              {open ? (
                <ol id={panelId} className="border-t-2 border-ink bg-cream text-ink">
                  {items.map(({ item, episode }) => {
                    const embed = youtubeEmbedSrc(item.youtube);
                    const isPlaying = playing === episode && embed !== null;
                    const playerId = `${baseId}-player-${episode}`;
                    return (
                      <li
                        key={item.title}
                        className={`border-b border-ink/20 px-4 py-4 last:border-b-0 sm:px-5 ${
                          item.status === "in-progress" ? "bg-sun/25" : ""
                        } ${item.finale ? "bg-mint/40" : ""}`}
                      >
                        <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
                          <span className="min-w-8 font-display text-lg font-semibold tabular-nums">
                            {String(episode).padStart(2, "0")}
                          </span>
                          <div className="min-w-0 flex-[999_1_16rem]">
                            <h3 className="font-display text-lg font-semibold leading-tight">
                              {item.title}
                            </h3>
                            <p className="mt-1 text-sm leading-relaxed text-ink/80">{item.note}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="text-xs text-ink/75">{item.when}</span>
                            <span
                              className={`px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${statusClass[item.status]}`}
                            >
                              {statusLabel[item.status]}
                            </span>
                            {embed ? (
                              <button
                                type="button"
                                aria-expanded={isPlaying}
                                aria-controls={playerId}
                                onClick={() => setPlaying(isPlaying ? null : episode)}
                                className="min-h-9 cursor-pointer border-2 border-ink bg-ink px-3 py-1 font-display text-xs font-semibold uppercase tracking-wide text-cream hover:bg-sun hover:text-ink"
                              >
                                {isPlaying ? "Close" : "▶ Play"}
                              </button>
                            ) : null}
                          </div>
                        </div>
                        {isPlaying ? (
                          <div id={playerId} className="mt-4">
                            <iframe
                              className={`w-full border-2 border-ink bg-ink ${
                                item.vertical ? "mx-auto aspect-[9/16] max-w-xs" : "aspect-video"
                              }`}
                              src={embed}
                              title={item.title}
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                              allowFullScreen
                              referrerPolicy="strict-origin-when-cross-origin"
                            />
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              ) : null}
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-sm text-ink/75">
        Months are targets. Robots slip. When one does, it shows up here first.
      </p>
    </div>
  );
}
