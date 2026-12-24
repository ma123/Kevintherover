"use client";

import { openAdSettings } from "./adsense";

function Button({ client, className }: { client: string; className?: string }) {
  return (
    <button type="button" className={className} onClick={() => openAdSettings(client)}>
      Nastavenia reklamy
    </button>
  );
}

/** Do pätičky. `client` je výsledok getLiveAdsClient(), pri vypnutej reklame sa tlačidlo nezobrazí. */
export function AdSettingsButton({ client, className }: { client: string | null; className?: string }) {
  return client ? <Button client={client} className={className} /> : null;
}
