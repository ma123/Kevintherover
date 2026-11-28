import type { Metadata } from "next";
import { homeDescription, homeTitle, siteName, type Aspect } from "@/lib/site";

const shareImage = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "Kevin the Rover, an old phone that drives from one point to the next",
};

export function aspectMetadata(aspect: Aspect): Metadata {
  return {
    title: aspect.title,
    description: aspect.description,
    alternates: { canonical: aspect.path },
    openGraph: {
      title: aspect.title,
      description: aspect.description,
      url: aspect.path,
      type: "article",
      siteName,
      images: [shareImage],
    },
    twitter: {
      card: "summary_large_image",
      title: aspect.title,
      description: aspect.description,
      images: [shareImage.url],
    },
  };
}

export const homeMetadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    title: homeTitle,
    description: homeDescription,
    url: "/",
    siteName,
  },
};
