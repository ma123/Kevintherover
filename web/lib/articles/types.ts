export type ClusterId = "camera" | "robot" | "link" | "crossing";

export type Article = {
  slug: string;
  cluster: ClusterId;
  title: string;
  description: string;
  paragraphs: readonly string[];
};

export function article(
  slug: string,
  cluster: ClusterId,
  title: string,
  description: string,
  paragraphs: readonly string[],
): Article {
  return { slug, cluster, title, description, paragraphs };
}
