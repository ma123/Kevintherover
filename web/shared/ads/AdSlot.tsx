import { AdUnit } from "./AdUnit";
import { getLiveAdsClient } from "./config";

/**
 * Miesto na reklamu s rezervovanou výškou (popisok 24 px + reklama 280 px), aby načítanie
 * neposúvalo obsah. Bez zapnutej reklamy alebo ID jednotky nevykreslí nič.
 * Používaj len v serverových komponentoch.
 */
export function AdSlot({ slot, className }: { slot: string | undefined; className?: string }) {
  const client = getLiveAdsClient();
  const id = slot?.trim() ?? "";
  if (!client || !/^\d+$/.test(id)) return null;

  return (
    <aside aria-label="Reklama" className={className}>
      <div style={{ height: 304, overflow: "hidden" }}>
        <p style={{ height: 24, margin: 0, fontSize: 12, lineHeight: "24px", textAlign: "center" }}>Reklama</p>
        <AdUnit client={client} slot={id} />
      </div>
    </aside>
  );
}
