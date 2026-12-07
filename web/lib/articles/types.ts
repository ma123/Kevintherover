export type ClusterId = "camera" | "robot" | "link" | "crossing";

/** Illustrations drawn in components/articles/Figure.tsx. */
export type FigureId =
  | "camera-stream-path"
  | "camera-placement"
  | "phone-mount"
  | "camera-heat"
  | "night-light"
  | "robot-architecture"
  | "motor-board-wiring"
  | "motor-power"
  | "skid-steer"
  | "video-delay"
  | "failsafe-layers"
  | "pairing-flow"
  | "data-per-hour"
  | "three-paths"
  | "wheel-size"
  | "tipping"
  | "crossing-map"
  | "route-hazards"
  | "telemetry"
  | "audio-echo";

/**
 * A block of an article body. A plain string is a paragraph. Paragraphs and list
 * items may use [text](/path) links and **bold**.
 */
export type Block =
  | string
  | { list: readonly string[]; ordered?: boolean }
  | { table: { caption?: string; head: readonly string[]; rows: readonly (readonly string[])[] } }
  | { figure: FigureId; caption: string }
  | { callout: string; label?: string };

export type Section = {
  /** Anchor id, unique within the article. */
  id: string;
  heading: string;
  body: readonly Block[];
};

export type Faq = { q: string; a: string };

export type Article = {
  slug: string;
  cluster: ClusterId;
  title: string;
  description: string;
  /** ISO date of the last real edit. */
  updated: string;
  /** "In short": three to six lines a skimmer can stop after. */
  summary: readonly string[];
  intro: readonly Block[];
  sections: readonly Section[];
  faq: readonly Faq[];
  /** Old slugs merged into this one. Each gets a permanent redirect here. */
  replaces: readonly string[];
};

export function wordCount(article: Article): number {
  const text: string[] = [article.title, ...article.summary, ...article.faq.flatMap((f) => [f.q, f.a])];
  const blocks = [...article.intro, ...article.sections.flatMap((s) => [s.heading, ...s.body])];
  for (const block of blocks) {
    if (typeof block === "string") text.push(block);
    else if ("list" in block) text.push(...block.list);
    else if ("table" in block) text.push(...block.table.head, ...block.table.rows.flat());
    else if ("callout" in block) text.push(block.callout);
    else text.push(block.caption);
  }
  return text.join(" ").split(/\s+/).filter(Boolean).length;
}
