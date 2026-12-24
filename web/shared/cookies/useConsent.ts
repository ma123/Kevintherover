"use client";

import { useSyncExternalStore } from "react";
import { parseConsent, readConsentRaw, subscribeConsent, type ConsentState } from "./consent";

const ON_SERVER = "__server__";

/** `undefined` = ešte nevieme (server, hydratácia), `null` = návštevník sa nerozhodol, inak jeho voľba. */
export function useConsent(): ConsentState | null | undefined {
  const raw = useSyncExternalStore(subscribeConsent, readConsentRaw, () => ON_SERVER);
  return raw === ON_SERVER ? undefined : parseConsent(raw);
}
