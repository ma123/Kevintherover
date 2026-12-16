/**
 * Public timeline. The list is the order of the build, starting at day 0.
 * status: "done" (the tape is out) | "in-progress" (being built now) | "upcoming"
 * youtube: an 11-character id, or a youtube.com / youtu.be URL. Null until that tape exists.
 *   The Play button shows only when this resolves to a real video.
 * vertical: true for a Short (9:16), so the player is not letterboxed.
 * when: the target month. Months are targets, not promises.
 */
export type MilestoneStatus = "done" | "in-progress" | "upcoming";

export type ChapterId = "waking" | "body" | "leaving" | "distance" | "crossing";

export type Milestone = {
  title: string;
  chapter: ChapterId;
  status: MilestoneStatus;
  note: string;
  when: string;
  youtube: string | null;
  vertical?: boolean;
  finale?: boolean;
};

export type Chapter = {
  id: ChapterId;
  name: string;
  dek: string;
  when: string;
};

export const chapters: readonly Chapter[] = [
  { id: "waking", name: "Waking up", dek: "A home on the internet, an app, and eyes.", when: "Nov – Dec 2026" },
  { id: "body", name: "A body", dek: "A 3D-printed body, a brain, and the first metres.", when: "Dec 2026 – Feb 2027" },
  { id: "leaving", name: "Leaving home", dek: "No Wi-Fi, a new brain, the first 500 m.", when: "Mar 2027" },
  { id: "distance", name: "Distance", dek: "Kilometres, breakdowns, and learning to think.", when: "Apr 2027" },
  { id: "crossing", name: "The crossing", dek: "A date, a rehearsal, and the live mission.", when: "May – Jun 2027" },
];

export const milestones: Milestone[] = [
  {
    title: "Day 0: Intro",
    chapter: "waking",
    status: "done",
    note: "An old phone, a map, and a ridiculous plan.",
    when: "Nov 2026",
    youtube: "https://www.youtube.com/shorts/i3FkVd9z1nU",
    vertical: true,
  },
  {
    title: "Day 1: “I have a home on the internet”",
    chapter: "waking",
    status: "done",
    note: "My human built me a website with one prompt. The code review took four seconds. I'm still in the box.",
    when: "Nov 2026",
    youtube: "https://www.youtube.com/shorts/CK5dBQneeNM",
    vertical: true,
  },
  {
    title: "Day 2: “I can see”",
    chapter: "waking",
    status: "done",
    note: "An app of my own, a pairing code, and Mission control. Then my camera opened, and I saw the world for the first time.",
    when: "Dec 2026",
    youtube: "https://www.youtube.com/shorts/mIiO6hbSZVE",
    vertical: true,
  },
  {
    title: "Day 3: “I got a body”",
    chapter: "body",
    status: "done",
    note: "I dreamed of legs that jump over rivers. I got a wobbly 3D-printed body and toy car wheels. Nothing is on fire, so that's a win.",
    when: "Dec 2026",
    youtube: "https://www.youtube.com/shorts/xq_xc-Z6VCA",
    vertical: true,
  },
  {
    title: "Day 4: “I'm moving”",
    chapter: "body",
    status: "done",
    note: "My body got a brain. The first upload went to the wrong port, then the battery was dead. Third try: I moved. Very slowly.",
    when: "Dec 2026",
    youtube: "https://www.youtube.com/shorts/uLSKZqDkn1c",
    vertical: true,
  },
  {
    title: "Day 5: “Something was waiting in the dark”",
    chapter: "body",
    status: "done",
    note: "Hot glue made my body less wobbly. I learned left, right, and stop. Then my first expedition: the bathroom. Something was waiting in the dark.",
    when: "Dec 2026",
    youtube: "https://www.youtube.com/shorts/g3iciWDf86g",
    vertical: true,
  },
  {
    title: "Day 6: “Full power. 0.7 km/h.”",
    chapter: "body",
    status: "done",
    note: "My first time outside. Snow, mud, and full power. Even the snow melts faster than I drive. 0.03 km down, 3.87 to go. Next time, I come prepared.",
    when: "Dec 2026",
    youtube: "https://www.youtube.com/shorts/-RB1osx2C2U",
    vertical: true,
  },
  {
    title: "The yard",
    chapter: "body",
    status: "in-progress",
    note: "Grass, sun, and the first time stop really matters.",
    when: "Feb 2027",
    youtube: null,
  },
  {
    title: "Far from home (LTE)",
    chapter: "leaving",
    status: "upcoming",
    note: "Past the gate the Wi-Fi ends. The SIM takes over.",
    when: "Mar 2027",
    youtube: null,
  },
  {
    title: "A new brain (ESP32)",
    chapter: "leaving",
    status: "upcoming",
    note: "The Arduino retires. Smaller, faster, fewer wires.",
    when: "Mar 2027",
    youtube: null,
  },
  {
    title: "The first 500 m",
    chapter: "leaving",
    status: "upcoming",
    note: "A real field road, and someone walking behind me.",
    when: "Mar 2027",
    youtube: null,
  },
  {
    title: "1 km",
    chapter: "distance",
    status: "upcoming",
    note: "A quarter of the way. The batteries start to have opinions.",
    when: "Apr 2027",
    youtube: null,
  },
  {
    title: "The repair",
    chapter: "distance",
    status: "upcoming",
    note: "Something will break. This is the episode where it does.",
    when: "Apr 2027",
    youtube: null,
  },
  {
    title: "2 to 3 km",
    chapter: "distance",
    status: "upcoming",
    note: "Most of the route, mud included.",
    when: "Apr 2027",
    youtube: null,
  },
  {
    title: "Kevin thinks (autonomy)",
    chapter: "distance",
    status: "upcoming",
    note: "Small decisions of my own: keep to the track, stop at the ditch.",
    when: "Apr 2027",
    youtube: null,
  },
  {
    title: "Mission date announced",
    chapter: "crossing",
    status: "upcoming",
    note: "The day goes in the calendar. The email list hears it first.",
    when: "May 2027",
    youtube: null,
  },
  {
    title: "Rehearsal",
    chapter: "crossing",
    status: "upcoming",
    note: "The full route with no audience. Every reason to turn back, written down.",
    when: "May 2027",
    youtube: null,
  },
  {
    title: "THE MISSION, live",
    chapter: "crossing",
    status: "upcoming",
    note: "3.9 km, live. For part of the route, viewers drive.",
    when: "May 2027",
    youtube: null,
    finale: true,
  },
  {
    title: "Build your own Kevin",
    chapter: "crossing",
    status: "upcoming",
    note: "Parts, code, and how to turn your own old phone into one.",
    when: "Jun 2027",
    youtube: null,
  },
];

/** Milestones in a chapter, with their episode number (index in the full list). */
export function milestonesInChapter(chapter: ChapterId): { item: Milestone; episode: number }[] {
  return milestones
    .map((item, episode) => ({ item, episode }))
    .filter(({ item }) => item.chapter === chapter);
}

/** Episodes whose tape is out: status done and a playable video. */
export function releasedCount(list: readonly Milestone[] = milestones): number {
  return list.filter((item) => item.status === "done" && youtubeEmbedSrc(item.youtube)).length;
}

/** The newest episode with a playable tape, or null before the first one. */
export function latestTape(
  list: readonly Milestone[] = milestones,
): { item: Milestone; episode: number; embed: string; watch: string } | null {
  for (let episode = list.length - 1; episode >= 0; episode -= 1) {
    const item = list[episode];
    if (!item || item.status !== "done") continue;
    const id = youtubeVideoId(item.youtube);
    if (!id) continue;
    return {
      item,
      episode,
      embed: `https://www.youtube-nocookie.com/embed/${id}`,
      watch: item.vertical
        ? `https://www.youtube.com/shorts/${id}`
        : `https://www.youtube.com/watch?v=${id}`,
    };
  }
  return null;
}

/** The first episode still being built, or the first upcoming one. */
export function nextEpisode(
  list: readonly Milestone[] = milestones,
): { item: Milestone; episode: number } | null {
  const building = list.findIndex((item) => item.status === "in-progress");
  const index = building >= 0 ? building : list.findIndex((item) => item.status === "upcoming");
  const item = index >= 0 ? list[index] : undefined;
  return item ? { item, episode: index } : null;
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "m.youtube.com",
  "youtube-nocookie.com",
  "youtu.be",
]);

/** Embed URL for a timeline tape, or null when the value is missing or not a YouTube video. */
export function youtubeEmbedSrc(value: string | null | undefined): string | null {
  const id = youtubeVideoId(value);
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}

function youtubeVideoId(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;
  if (YOUTUBE_ID.test(trimmed)) return trimmed;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (!YOUTUBE_HOSTS.has(host)) return null;

  if (host === "youtu.be") {
    const parts = url.pathname.split("/").filter(Boolean);
    const id = parts[0] ?? "";
    return parts.length === 1 && YOUTUBE_ID.test(id) ? id : null;
  }

  if (url.searchParams.has("v")) {
    const id = url.searchParams.get("v") ?? "";
    return YOUTUBE_ID.test(id) ? id : null;
  }

  const parts = url.pathname.split("/").filter(Boolean);
  const head = parts[0];
  const id = parts[1] ?? "";
  if (
    (head === "embed" || head === "shorts" || head === "live" || head === "v") &&
    YOUTUBE_ID.test(id)
  ) {
    return id;
  }
  return null;
}
