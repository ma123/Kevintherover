import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  chapters,
  latestTape,
  milestones,
  milestonesInChapter,
  nextEpisode,
  releasedCount,
  youtubeEmbedSrc,
} from "./timeline.ts";

const titles = [
  "Day 0: Intro",
  "Day 1: “I have a home on the internet”",
  "Day 2: “I can see”",
  "Day 3: “I got a body”",
  "Day 4: “I'm moving”",
  "Day 5: “Something was waiting in the dark”",
  "Day 6: “Full power. 0.7 km/h.”",
  "The yard",
  "Far from home (LTE)",
  "A new brain (ESP32)",
  "The first 500 m",
  "1 km",
  "The repair",
  "2 to 3 km",
  "Kevin thinks (autonomy)",
  "Mission date announced",
  "Rehearsal",
  "THE MISSION, live",
  "Build your own Kevin",
];

describe("milestones", () => {
  it("starts at day 0 and keeps the build in order", () => {
    assert.deepEqual(
      milestones.map((item) => item.title),
      titles,
    );
    assert.ok(milestones.slice(0, 7).every((item) => item.status === "done"));
    assert.equal(milestones[7]?.status, "in-progress");
    assert.ok(milestones.slice(8).every((item) => item.status === "upcoming"));
    assert.deepEqual(
      milestones.filter((item) => item.finale).map((item) => item.title),
      ["THE MISSION, live"],
    );
  });

  it("gives every episode a chapter, a note, and a target month", () => {
    const ids = new Set(chapters.map((chapter) => chapter.id));
    for (const item of milestones) {
      assert.ok(ids.has(item.chapter), item.title);
      assert.ok(item.note.trim().length > 0, item.title);
      assert.ok(item.when.trim().length > 0, item.title);
    }
    const total = chapters.reduce(
      (sum, chapter) => sum + milestonesInChapter(chapter.id).length,
      0,
    );
    assert.equal(total, milestones.length);
    assert.ok(chapters.every((chapter) => milestonesInChapter(chapter.id).length > 0));
  });

  it("keeps chapters in build order", () => {
    const order = chapters.map((chapter) => chapter.id);
    const seen = milestones.map((item) => order.indexOf(item.chapter));
    assert.deepEqual(seen, [...seen].sort((a, b) => a - b));
  });

  it("only counts a tape as out when it is done and playable", () => {
    assert.equal(releasedCount(), 7);
    assert.equal(
      releasedCount([{ ...milestones[0]!, youtube: null }]),
      0,
    );
    assert.equal(
      releasedCount([{ ...milestones[7]!, youtube: "abc-def_ghi" }]),
      0,
    );
  });

  it("finds the latest tape and the next episode", () => {
    const latest = latestTape();
    assert.equal(latest?.episode, 6);
    assert.equal(latest?.embed, "https://www.youtube-nocookie.com/embed/-RB1osx2C2U");
    assert.equal(latest?.watch, "https://www.youtube.com/shorts/-RB1osx2C2U");
    assert.equal(latestTape([{ ...milestones[0]!, youtube: null }]), null);
    assert.equal(nextEpisode()?.episode, 7);
  });
});

describe("youtubeEmbedSrc", () => {
  const embed = "https://www.youtube-nocookie.com/embed/abc-def_ghi";

  it("accepts an id or a YouTube watch, short, or share URL", () => {
    assert.equal(youtubeEmbedSrc("abc-def_ghi"), embed);
    assert.equal(youtubeEmbedSrc("  abc-def_ghi  "), embed);
    assert.equal(youtubeEmbedSrc("https://www.youtube.com/watch?v=abc-def_ghi"), embed);
    assert.equal(youtubeEmbedSrc("https://youtu.be/abc-def_ghi?t=12"), embed);
    assert.equal(youtubeEmbedSrc("https://www.youtube.com/shorts/abc-def_ghi"), embed);
    assert.equal(youtubeEmbedSrc("https://www.youtube.com/embed/abc-def_ghi"), embed);
    assert.equal(youtubeEmbedSrc("https://www.youtube.com/live/abc-def_ghi"), embed);
    assert.equal(youtubeEmbedSrc("https://m.youtube.com/watch?v=abc-def_ghi"), embed);
  });

  it("rejects a missing value, a lookalike host, and a bad id", () => {
    assert.equal(youtubeEmbedSrc(null), null);
    assert.equal(youtubeEmbedSrc(""), null);
    assert.equal(youtubeEmbedSrc("not a video"), null);
    assert.equal(youtubeEmbedSrc("https://evil.example/embed/abc-def_ghi"), null);
    assert.equal(youtubeEmbedSrc("https://notyoutube.com/watch?v=abc-def_ghi"), null);
    assert.equal(youtubeEmbedSrc("javascript:alert(1)"), null);
    assert.equal(youtubeEmbedSrc("https://www.youtube.com/watch?v=short"), null);
    assert.equal(youtubeEmbedSrc("https://youtu.be/abc-def_ghi/extra"), null);
  });
});
