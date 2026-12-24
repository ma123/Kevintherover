"use client";

import { useEffect, useRef } from "react";
import { ensureAds, requestAd } from "./adsense";

export function AdUnit({ client, slot }: { client: string; slot: string }) {
  const ref = useRef<HTMLModElement>(null);

  useEffect(() => {
    let active = true;
    void ensureAds(client).then(() => {
      const unit = ref.current;
      if (!active || !unit || unit.dataset.requested) return;
      unit.dataset.requested = "1";
      try {
        requestAd();
      } catch {
        // Zlyhanie reklamy nesmie ovplyvniť stránku, rezervované miesto ostane prázdne.
      }
    });
    return () => {
      active = false;
    };
  }, [client]);

  // Pevná výška bez data-ad-format: AdSense vyberie formát, ktorý sa zmestí, a miesto nezväčší.
  return (
    <ins
      ref={ref}
      className="adsbygoogle"
      style={{ display: "block", width: "100%", maxWidth: 336, height: 280, margin: "0 auto" }}
      data-ad-client={client}
      data-ad-slot={slot}
      data-full-width-responsive="false"
    />
  );
}
