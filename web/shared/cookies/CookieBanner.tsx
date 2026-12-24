"use client";

import { useEffect, useState, type ReactNode } from "react";
import { onOpenConsentSettings, openConsentSettings, saveConsent, type ConsentCategory } from "./consent";
import styles from "./cookies.module.css";
import { useConsent } from "./useConsent";

type Props = {
  /** Stránka o ochrane osobných údajov. */
  privacyUrl: string;
  /** Na čo si web pýta súhlas. Čo tu nie je, ostáva vypnuté. */
  categories?: ConsentCategory[];
  /** Vlastný text. Má presne povedať, čo web meria a s kým údaje zdieľa. */
  children?: ReactNode;
  /** Texty pre web v inom jazyku. */
  labels?: { title: string; privacy: string; reject: string; accept: string };
};

const SLOVAK = { title: "Cookies a súkromie", privacy: "Ochrana osobných údajov", reject: "Odmietnuť", accept: "Povoliť" };

const DEFAULT_TEXT: Record<ConsentCategory, string> = {
  analytics: "merali návštevnosť",
  marketing: "zobrazovali reklamu",
};

export function CookieBanner({ privacyUrl, categories = ["analytics"], children, labels = SLOVAK }: Props) {
  const consent = useConsent();
  const [reopened, setReopened] = useState(false);

  useEffect(() => onOpenConsentSettings(() => setReopened(true)), []);

  if (consent === undefined || (consent !== null && !reopened)) return null;

  const choose = (allow: boolean) => {
    saveConsent({
      analytics: allow && categories.includes("analytics"),
      marketing: allow && categories.includes("marketing"),
    });
    setReopened(false);
  };

  return (
    <section className={styles.banner} aria-labelledby="cookie-banner-title">
      <h2 id="cookie-banner-title" className={styles.title}>
        {labels.title}
      </h2>
      <p className={styles.text}>
        {children ?? `Web funguje aj bez súhlasu. S tvojím súhlasom by sme ${categories.map((c) => DEFAULT_TEXT[c]).join(" a ")}.`}{" "}
        <a href={privacyUrl} className={styles.link}>
          {labels.privacy}
        </a>
      </p>
      {/* Obe tlačidlá vyzerajú rovnako, aby odmietnutie nebolo ťažšie ako súhlas. */}
      <div className={styles.actions}>
        <button type="button" className={styles.button} onClick={() => choose(false)}>
          {labels.reject}
        </button>
        <button type="button" className={styles.button} onClick={() => choose(true)}>
          {labels.accept}
        </button>
      </div>
    </section>
  );
}

/** Tlačidlo do pätičky, ktorým sa dá voľba kedykoľvek zmeniť. */
export function CookieSettingsButton({ className, children = "Nastavenia cookies" }: { className?: string; children?: ReactNode }) {
  return (
    <button type="button" className={className} onClick={openConsentSettings}>
      {children}
    </button>
  );
}
