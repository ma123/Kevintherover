/**
 * Public timeline. The list is the order of the build, starting at day 0.
 * status: "done" | "in-progress" | "upcoming"
 * youtube: an 11-character id, or a youtube.com / youtu.be URL. Null until that tape exists.
 */
export type MilestoneStatus = "done" | "in-progress" | "upcoming";

export type Milestone = {
  title: string;
  status: MilestoneStatus;
  note?: string;
  youtube: string | null;
  finale?: boolean;
};

export const milestones: Milestone[] = [
  {
    title: "Day 0: Intro",
    status: "done",
    note: "An old phone, a map, and a ridiculous plan.",
    youtube: null,
  },
  {
    title: "Server and a test: “I have a home on the internet”",
    status: "in-progress",
    note: "The site, a login, a simulator in the browser, and the first connection.",
    youtube: null,
  },
  {
    title: "The app: “I can see”",
    status: "upcoming",
    note: "The face wakes up, a pairing code, then the first picture from Kevin’s camera on the web. The phone in a window or in a hand. You watch from the other room. Cameras switch, and the first words come through.",
    youtube: null,
  },
  {
    title: "The brain: “I got a brain”",
    status: "upcoming",
    note: "An Arduino with BLE. The motors turn on a command from the web.",
    youtube: null,
  },
  { title: "Building the body", status: "upcoming", youtube: null },
  { title: "First steps around the room", status: "upcoming", youtube: null },
  { title: "The yard", status: "upcoming", youtube: null },
  { title: "Far from home (LTE)", status: "upcoming", youtube: null },
  { title: "A new brain (ESP32)", status: "upcoming", youtube: null },
  { title: "The first 500 m", status: "upcoming", youtube: null },
  { title: "1 km", status: "upcoming", youtube: null },
  { title: "The repair", status: "upcoming", youtube: null },
  { title: "2 to 3 km", status: "upcoming", youtube: null },
  { title: "Kevin thinks (autonomy)", status: "upcoming", youtube: null },
  { title: "Mission date announced", status: "upcoming", youtube: null },
  { title: "Rehearsal", status: "upcoming", youtube: null },
  { title: "THE MISSION, live", status: "upcoming", youtube: null, finale: true },
  { title: "Build your own Kevin", status: "upcoming", youtube: null },
];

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
