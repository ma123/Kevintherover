import { AspectArticle } from "@/components/AspectArticle";
import { aspectMetadata } from "@/lib/page-meta";
import { aspectByPath } from "@/lib/site";

const aspect = aspectByPath("/platform");

export const metadata = aspectMetadata(aspect);

export default function PlatformPage() {
  return <AspectArticle aspect={aspect} />;
}
