"use client";

import type { ReactNode } from "react";
import type { ConsentCategory } from "./consent";
import { useConsent } from "./useConsent";

/** Obsah vykreslí, až keď návštevník povolí danú kategóriu. */
export function ConsentGate({ category, children }: { category: ConsentCategory; children: ReactNode }) {
  return useConsent()?.[category] ? children : null;
}
