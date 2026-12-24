/**
 * Voľba návštevníka o cookies. Ukladá sa do localStorage, takže sa neposiela na server.
 * Kým sa návštevník nerozhodne, platí, že súhlas nedal.
 */
export type ConsentCategory = "analytics" | "marketing";

export type ConsentState = {
  version: 1;
  analytics: boolean;
  marketing: boolean;
  decidedAt: string;
};

export const CONSENT_STORAGE_KEY = "consent_v1";
const CHANGE_EVENT = "consent:change";
const OPEN_EVENT = "consent:open";

/** Voľba pre prípad, že prehliadač nedovolí zápis (súkromný režim). Platí do zatvorenia stránky. */
let memory: string | null = null;

/** Surový text z úložiska: stabilná hodnota pre useSyncExternalStore. */
export function readConsentRaw(): string | null {
  try {
    return window.localStorage.getItem(CONSENT_STORAGE_KEY) ?? memory;
  } catch {
    return memory;
  }
}

export function parseConsent(raw: string | null): ConsentState | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<ConsentState> | null;
    if (v?.version !== 1 || typeof v.analytics !== "boolean" || typeof v.marketing !== "boolean") return null;
    return { version: 1, analytics: v.analytics, marketing: v.marketing, decidedAt: String(v.decidedAt ?? "") };
  } catch {
    return null;
  }
}

export function hasConsent(category: ConsentCategory): boolean {
  return parseConsent(readConsentRaw())?.[category] === true;
}

export function saveConsent(choice: Record<ConsentCategory, boolean>): void {
  const state: ConsentState = {
    version: 1,
    analytics: choice.analytics,
    marketing: choice.marketing,
    decidedAt: new Date().toISOString(),
  };
  memory = JSON.stringify(state);
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, memory);
  } catch {
    // Zostáva voľba v pamäti.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Znova otvorí lištu, napríklad z odkazu v pätičke. */
export function openConsentSettings(): void {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onOpenConsentSettings(callback: () => void): () => void {
  window.addEventListener(OPEN_EVENT, callback);
  return () => window.removeEventListener(OPEN_EVENT, callback);
}

/** Zavolá callback pri zmene voľby v tomto okne aj v inej karte. */
export function subscribeConsent(callback: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== null && e.key !== CONSENT_STORAGE_KEY) return;
    memory = e.key === null ? null : e.newValue;
    callback();
  };
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}
