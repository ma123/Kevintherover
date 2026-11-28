import { AspectArticle } from "@/components/AspectArticle";
import { aspectMetadata } from "@/lib/page-meta";
import { aspectByPath } from "@/lib/site";

const aspect = aspectByPath("/point-to-point");

export const metadata = aspectMetadata(aspect);

export default function PointToPointPage() {
  return <AspectArticle aspect={aspect} />;
}
