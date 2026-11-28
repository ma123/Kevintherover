import { AspectArticle } from "@/components/AspectArticle";
import { aspectMetadata } from "@/lib/page-meta";
import { aspectByPath } from "@/lib/site";

const aspect = aspectByPath("/phone-camera");

export const metadata = aspectMetadata(aspect);

export default function PhoneCameraPage() {
  return <AspectArticle aspect={aspect} />;
}
