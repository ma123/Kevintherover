import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { milestones, youtubeEmbedSrc } from "./timeline.ts";

const titles = [
  "Day 0: Intro",
  "Server and a test: “I have a home on the internet”",
  "The app: “I can see”",
  "The brain: “I got a brain”",
  "Building the body",
  "First steps around the room",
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
    assert.equal(milestones[0]?.status, "done");
    assert.equal(milestones[1]?.status, "in-progress");
    assert.ok(milestones.slice(2).every((item) => item.status === "upcoming"));
    assert.deepEqual(
      milestones.filter((item) => item.finale).map((item) => item.title),
      ["THE MISSION, live"],
    );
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
