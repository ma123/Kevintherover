"use client";

import { useEffect, useRef, type ReactNode } from "react";

export const AFFILIATE_REL = "nofollow sponsored noopener noreferrer";

type Props = {
  href: string;
  /** Obchod alebo kampaň, napríklad "restorio". */
  campaign: string;
  /** Miesto na stránke, napríklad "footer". Nikdy sem nedávaj údaje návštevníka. */
  placement: string;
  product?: string;
  className?: string;
  /** Názov pre čítačky, ak ho text odkazu nevystihuje. */
  label?: string;
  children: ReactNode;
};

type VercelAnalytics = (event: "event", payload: { name: string; data: Record<string, string> }) => void;

/** Vlastná udalosť pre Vercel Analytics. Bez načítanej analytiky neurobí nič. */
function track(name: string, data: Record<string, string>) {
  (window as unknown as { va?: VercelAnalytics }).va?.("event", { name, data });
}

/** Partnerský odkaz: správne označený pre Google, meria zobrazenie (aspoň polovica odkazu) a klik. */
export function AffiliateLink({ href, campaign, placement, product, className, label, children }: Props) {
  const ref = useRef<HTMLAnchorElement>(null);
  const data: Record<string, string> = product ? { campaign, placement, product } : { campaign, placement };

  useEffect(() => {
    const link = ref.current;
    if (!link || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.5)) return;
        track("affiliate_offer_view", product ? { campaign, placement, product } : { campaign, placement });
        observer.disconnect();
      },
      { threshold: 0.5 },
    );
    observer.observe(link);
    return () => observer.disconnect();
  }, [campaign, placement, product]);

  return (
    <a
      ref={ref}
      href={href}
      target="_blank"
      rel={AFFILIATE_REL}
      aria-label={label}
      className={className}
      onClick={() => track("affiliate_click", data)}
    >
      {children}
    </a>
  );
}
