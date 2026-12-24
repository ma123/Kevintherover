import NextLink from "next/link";
import type { ComponentProps } from "react";

/**
 * Odkaz bez prednačítavania. Next.js inak na pozadí sťahuje každú stránku, na ktorú vedie viditeľný
 * odkaz, a Vercel tieto požiadavky ráta. Kde sa to oplatí, dá sa zapnúť cez `prefetch`.
 */
export default function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
