"use client";

import { useEffect } from "react";
import { useConsent } from "../cookies/useConsent";

type GaWindow = { dataLayer?: unknown[] } & Record<`ga-disable-${string}`, boolean | undefined>;

/** Google Analytics, ktoré sa načíta až po súhlase s analytikou. Po odvolaní prestane merať hneď. */
export function GoogleAnalytics({ id }: { id: string | undefined }) {
  const allowed = useConsent()?.analytics === true;

  useEffect(() => {
    if (!id) return;
    const w = window as unknown as GaWindow;
    w[`ga-disable-${id}`] = !allowed;
    if (!allowed || document.getElementById("google-analytics")) return;

    const dataLayer = (w.dataLayer ??= []);
    // Google spracúva v dataLayer len objekt `arguments`, nie pole.
    const gtag: (...args: unknown[]) => void = function () {
      // eslint-disable-next-line prefer-rest-params
      dataLayer.push(arguments);
    };
    gtag("consent", "default", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "granted",
    });
    gtag("js", new Date());
    gtag("config", id);

    const script = document.createElement("script");
    script.id = "google-analytics";
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(script);
  }, [id, allowed]);

  return null;
}
