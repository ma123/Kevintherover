/** Public copy and the canonical origin. Search snippets read this. */

export const siteName = "Kevin the Rover";

export const homeTitle = "Kevin the Rover — an old phone that drives from point to point";

export const homeDescription =
  "Kevin is a simple robot platform. An old smartphone is the camera you drive. He goes from one point to the next, starting with 5 km of Slovak fields.";

export type AspectPath = "/point-to-point" | "/phone-camera" | "/platform";

export type Aspect = {
  path: AspectPath;
  nav: string;
  title: string;
  description: string;
  kicker: string;
  heading: string;
  summary: string;
  paragraphs: readonly string[];
};

export const aspects: readonly Aspect[] = [
  {
    path: "/point-to-point",
    nav: "Point to point",
    title: "A robot that goes from one point to the next",
    description:
      "Kevin drives from one place to another. The first route is about 5 km of Slovak fields, from this village to the next, with you watching.",
    kicker: "The drive",
    heading: "A robot that goes from one point to the next",
    summary: "Leave one village. Arrive at the next. The first gap is about 5 km of fields.",
    paragraphs: [
      "I am not a robot that paces a room. The job is to start somewhere and finish somewhere else. The first somewhere is a village in Slovakia. The finish is the next village, about 5 km of grass, mud, and ditches.",
      "A person drives me from a browser. The map shows where I am. The video shows what is in front of the wheels. The phone's GPS is how the map knows.",
      "Home Wi-Fi ends at the edge of the yard. After that I am on the mobile network. If that link fails, or the operator lets go, the wheels stop. Arriving matters more than rolling blind.",
      "The crossing is the part you can watch. One point, then the other, and the field in between.",
    ],
  },
  {
    path: "/phone-camera",
    nav: "Phone camera",
    title: "A remote-controlled camera from an old smartphone",
    description:
      "The camera is an old smartphone: lens, microphone, speaker, and a SIM card. You drive what it sees, and you can talk back through the speaker.",
    kicker: "The camera",
    heading: "A remote-controlled camera from an old smartphone",
    summary: "The phone is the camera. You see what it sees, and your voice comes out of the speaker.",
    paragraphs: [
      "Nobody bolted a camera onto me. I am the camera. An old smartphone still has a lens, a microphone, a speaker, GPS, and a way onto the internet. That is the whole head.",
      "You pick the front camera or the back. You can ask for a small picture when the signal is thin, or a clearer one when it is not. Your voice plays on the speaker. The microphone picks up the field.",
      "The video goes from the phone to the browser, directly. There is no extra camera box and no video server in a cupboard. The old phone is the remote-controlled camera.",
    ],
  },
  {
    path: "/platform",
    nav: "Robot platform",
    title: "A simple robotics platform",
    description:
      "A simple robotics platform: an old phone, a small motor board, and a browser. No server of your own. The phone is the brain. The board turns the wheels.",
    kicker: "The platform",
    heading: "A simple robotics platform",
    summary: "An old phone, a cheap motor board, and a browser. That is the whole machine.",
    paragraphs: [
      "A Kevin is a short list. An old phone. A small board that speaks Bluetooth and turns two motors. Something with wheels, even a plank. That is the platform.",
      "The phone does the hard parts: seeing, hearing, speaking, knowing where it is, and staying on the network. The board only takes drive commands. The first board is an Arduino Nano and a Bluetooth module. The operator sits in an ordinary browser.",
      "You do not stand up a server to make this work. The browser and the phone find each other, then talk directly. The platform stays small so the interesting part can be the trip, or the next person who builds one.",
    ],
  },
];

export type Faq = {
  question: string;
  answer: string;
};

export const faqs: readonly Faq[] = [
  {
    question: "What is Kevin the Rover?",
    answer:
      "An old phone on wheels. He is a robot that goes from one point to the next, a remote-controlled camera, and a simple platform built from those same parts.",
  },
  {
    question: "Can the robot go from one point to another?",
    answer:
      "Yes. An operator drives him from a browser. The first trip is about 5 km between two Slovak villages, across fields rather than a road. If the link drops, the motors stop.",
  },
  {
    question: "Is the camera an old smartphone?",
    answer:
      "Yes. The phone is the camera, the microphone, the speaker, the GPS, and the connection to the internet. You see what he sees, and your voice comes out of his speaker.",
  },
  {
    question: "What makes this a simple robot platform?",
    answer:
      "Three pieces. A phone you already have, a cheap board that drives the motors over Bluetooth, and a browser for the operator. You do not run your own video server.",
  },
];

export function aspectByPath(path: AspectPath): Aspect {
  const found = aspects.find((aspect) => aspect.path === path);
  if (!found) throw new Error(`missing aspect ${path}`);
  return found;
}

type SiteEnv = {
  site?: string | undefined;
  productionHost?: string | undefined;
  deploymentHost?: string | undefined;
};

/** Prefer an explicit site URL, then the Vercel production host, then this deployment. */
export function resolveSiteUrl(env: SiteEnv = currentSiteEnv()): URL {
  return (
    parseOrigin(env.site) ??
    parseOrigin(env.productionHost, "https") ??
    parseOrigin(env.deploymentHost, "https") ??
    new URL("http://localhost:3000")
  );
}

function currentSiteEnv(): SiteEnv {
  return {
    site: process.env.NEXT_PUBLIC_SITE_URL,
    productionHost: process.env.VERCEL_PROJECT_PRODUCTION_URL,
    deploymentHost: process.env.VERCEL_URL,
  };
}

function parseOrigin(value: string | undefined, fallbackProtocol?: "https"): URL | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : fallbackProtocol
      ? `${fallbackProtocol}://${trimmed}`
      : "";
  if (!withProtocol) return null;
  try {
    const url = new URL(withProtocol);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return new URL(url.origin);
  } catch {
    return null;
  }
}

export function absoluteUrl(path: string, origin: URL = resolveSiteUrl()): string {
  return new URL(path, origin).toString();
}

export function websiteJsonLd(origin: URL = resolveSiteUrl()) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: siteName,
        url: origin.toString(),
        description: homeDescription,
      },
      {
        "@type": "FAQPage",
        url: absoluteUrl("/", origin),
        mainEntity: faqs.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer,
          },
        })),
      },
    ],
  };
}

export function aspectJsonLd(aspect: Aspect, origin: URL = resolveSiteUrl()) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name: aspect.heading,
        description: aspect.description,
        url: absoluteUrl(aspect.path, origin),
        isPartOf: {
          "@type": "WebSite",
          name: siteName,
          url: origin.toString(),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: siteName,
            item: absoluteUrl("/", origin),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: aspect.nav,
            item: absoluteUrl(aspect.path, origin),
          },
        ],
      },
    ],
  };
}
