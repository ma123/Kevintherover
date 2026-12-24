/**
 * Súhlas s reklamou cez certifikovanú CMP od Googlu (AdSense → Ochrana súkromia a správy,
 * predtým Funding Choices). CMP sama zobrazuje dialóg, ukladá voľbu a vystavuje IAB TCF API.
 *
 * Poradie: Consent Mode default „denied“ → CMP → voľba návštevníka → až potom adsbygoogle.js.
 * Ak sa CMP nenačíta alebo správa nie je zapnutá, reklama sa nevyžiada.
 */

/** Google Advertising Products v zozname IAB Global Vendor List. */
const GOOGLE_VENDOR_ID = 755;
/** Uloženie v zariadení, reklamný profil, personalizovaná reklama. */
const PERSONALIZATION_PURPOSES = [1, 3, 4];

type ConsentMap = Record<string, boolean | undefined>;

export type TcData = {
  gdprApplies?: boolean;
  eventStatus?: string;
  purpose?: { consents?: ConsentMap };
  vendor?: { consents?: ConsentMap };
};

type GoogleFc = {
  callbackQueue: unknown[];
  showRevocationMessage?: () => void;
  getGoogleConsentModeValues?: () => { adPersonalizationPurposeConsentStatus?: number };
  ConsentModePurposeStatusEnum?: { NOT_APPLICABLE?: number };
};

type AdsQueue = unknown[] & { requestNonPersonalizedAds?: 0 | 1 };

type AdsWindow = {
  dataLayer?: unknown[];
  googlefc?: GoogleFc;
  adsbygoogle?: AdsQueue;
  __tcfapi?: (
    command: "addEventListener",
    version: number,
    callback: (data: TcData | null, success: boolean) => void,
  ) => void;
};

/** Vlastný typ namiesto `declare global`, aby sa nebil s typmi, ktoré si web definuje sám. */
const adsWindow = () => window as unknown as AdsWindow;

/** Personalizovať smieme len s výslovným súhlasom s účelmi 1, 3, 4 aj s Googlom ako dodávateľom. */
export function allowsPersonalizedAds(data: TcData): boolean {
  return (
    PERSONALIZATION_PURPOSES.every((id) => data.purpose?.consents?.[id] === true) &&
    data.vendor?.consents?.[GOOGLE_VENDOR_ID] === true
  );
}

/** Voľba je známa z minulej návštevy alebo ju návštevník práve potvrdil. */
export function isConsentDecided(data: TcData): boolean {
  return data.gdprApplies === false || data.eventStatus === "tcloaded" || data.eventStatus === "useractioncomplete";
}

function injectScript(src: string, crossOrigin?: "anonymous") {
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  if (crossOrigin) script.crossOrigin = crossOrigin;
  document.head.appendChild(script);
}

/** Ekvivalent next/script strategy="lazyOnload": po udalosti load a keď je prehliadač voľný. */
function whenPageIdle(): Promise<void> {
  return new Promise((resolve) => {
    const idle = () => {
      if ("requestIdleCallback" in window) window.requestIdleCallback(() => resolve(), { timeout: 2000 });
      else setTimeout(resolve, 200);
    };
    if (document.readyState === "complete") idle();
    else window.addEventListener("load", idle, { once: true });
  });
}

function setConsentModeDefaults() {
  const dataLayer = (adsWindow().dataLayer ??= []);
  // Google spracúva v dataLayer len objekt `arguments`, nie pole.
  const gtag: (...args: unknown[]) => void = function () {
    // eslint-disable-next-line prefer-rest-params
    dataLayer.push(arguments);
  };
  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
    wait_for_update: 500,
  });
}

/** Oznámi reklamným skriptom Googlu, že stránka používa jeho CMP (súčasť oficiálnej značky). */
function signalCmpPresent() {
  if (window.frames["googlefcPresent" as unknown as number]) return;
  const iframe = document.createElement("iframe");
  iframe.name = "googlefcPresent";
  iframe.title = "";
  iframe.style.cssText = "display:none;width:0;height:0;border:0;z-index:-1000;left:-1000px;top:-1000px";
  document.body.appendChild(iframe);
}

let cmpLoaded = false;

function loadCmp(client: string): GoogleFc {
  const fc = (adsWindow().googlefc ??= { callbackQueue: [] });
  fc.callbackQueue ??= [];
  if (!cmpLoaded) {
    cmpLoaded = true;
    setConsentModeDefaults();
    signalCmpPresent();
    injectScript(`https://fundingchoicesmessages.google.com/i/${client.replace(/^ca-/, "")}?ers=1`);
  }
  return fc;
}

let adsReady: Promise<void> | null = null;

/** Splní sa, keď je voľba návštevníka známa a adsbygoogle.js sa načítava. Skripty vloží iba raz. */
export function ensureAds(client: string): Promise<void> {
  adsReady ??= whenPageIdle().then(
    () =>
      new Promise<void>((resolve) => {
        const ads = (adsWindow().adsbygoogle ??= [] as AdsQueue);
        ads.requestNonPersonalizedAds = 1;

        let started = false;
        const start = () => {
          if (started) return;
          started = true;
          injectScript(
            `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`,
            "anonymous",
          );
          resolve();
        };

        const fc = loadCmp(client);
        fc.callbackQueue.push({
          CONSENT_DATA_READY: () =>
            adsWindow().__tcfapi?.("addEventListener", 2.2, (data, success) => {
              if (!success || !data || !isConsentDecided(data)) return;
              // Beží aj pri neskoršej zmene voľby, takže ďalšie reklamy ju rešpektujú.
              const queue = adsWindow().adsbygoogle;
              if (queue) queue.requestNonPersonalizedAds = allowsPersonalizedAds(data) ? 0 : 1;
              start();
            }),
        });
        // Mimo EHP, UK a Švajčiarska sa dialóg nezobrazí – ostávajú neprispôsobené reklamy.
        fc.callbackQueue.push({
          CONSENT_MODE_DATA_READY: () => {
            const notApplicable = adsWindow().googlefc?.ConsentModePurposeStatusEnum?.NOT_APPLICABLE ?? 3;
            const status = adsWindow().googlefc?.getGoogleConsentModeValues?.().adPersonalizationPurposeConsentStatus;
            if (status === notApplicable) start();
          },
        });
      }),
  );
  return adsReady;
}

/** Znova otvorí dialóg, aby sa súhlas dal zmeniť alebo odvolať. */
export function openAdSettings(client: string) {
  loadCmp(client).callbackQueue.push({
    CONSENT_API_READY: () => adsWindow().googlefc?.showRevocationMessage?.(),
  });
}

/** Požiada o reklamu do jedného miesta na stránke. */
export function requestAd(): void {
  (adsWindow().adsbygoogle ??= [] as AdsQueue).push({});
}
