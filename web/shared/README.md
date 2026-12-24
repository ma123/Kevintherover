# Spoločný kód

Originál je tu. Do webov sa kopíruje ako `src/shared` alebo `shared` a tam sa **neupravuje**, ďalšia kópia by zmenu prepísala.

Patrí sem len to, čo je rovnaké aspoň na troch weboch.

## Odkazy

```tsx
import Link from "@/shared/navigation/Link";
```

Používaj namiesto `next/link`. Vypína prednačítavanie, ktoré na Verceli násobí počet CDN volaní. Stránka sa načíta až po kliknutí.

## Cookies

```tsx
// app/layout.tsx
import { Analytics } from "@vercel/analytics/next";
import { ConsentGate } from "@/shared/cookies/ConsentGate";
import { CookieBanner } from "@/shared/cookies/CookieBanner";

<ConsentGate category="analytics">
  <Analytics />
</ConsentGate>
<CookieBanner privacyUrl="/ochrana-osobnych-udajov">
  Web funguje aj bez súhlasu. So súhlasom meriame návštevnosť cez Vercel Analytics.
</CookieBanner>
```

Do pätičky daj `<CookieSettingsButton />` z toho istého súboru, aby sa dala voľba zmeniť.

- Čo je mimo `ConsentGate`, spustí sa bez súhlasu. Samotná lišta nič neblokuje.
- Po odvolaní súhlasu sa už načítaný skript zastaví až po obnovení stránky.
- Farby: `--cookie-bg`, `--cookie-text`, `--cookie-line`, `--cookie-accent`, `--cookie-accent-text`, `--cookie-radius`.
- Text na lište a stránka o ochrane údajov musia sedieť s tým, čo web naozaj používa.

Na AdSense táto lišta nestačí, pozri nižšie.

## Google Analytics

`<GoogleAnalytics id={gaId} />` do hlavného layoutu spolu s `CookieBanner`. Bez súhlasu sa nenačíta nič, po odvolaní prestane merať.

## Štruktúrované dáta

```tsx
import { JsonLd } from "@/shared/seo/JsonLd";
<JsonLd data={schema} />
```

Kto si `<script>` skladá sám, použije `serializeJsonLd` z `@/shared/seo/serialize`. Samotné `JSON.stringify` tam nepatrí.

## Partnerské odkazy

```tsx
import { AffiliateLink } from "@/shared/affiliate/AffiliateLink";
<AffiliateLink href={url} campaign="restorio" placement="footer">Restorio</AffiliateLink>
```

Pridá správny `rel` a meria `affiliate_offer_view` a `affiliate_click` vo Vercel Analytics. Text, že ide o reklamu, musí byť pri odkaze na stránke.

## AdSense

**Všade vypnuté.** Žiadny web zatiaľ nemá schválený účet. Kód je pripravený a zapína sa pre každý web zvlášť, až po výslovnom pokyne majiteľa.

Google v EÚ vyžaduje na personalizované reklamy certifikovanú platformu na súhlas, preto `ads/` používa priamo tú od Googlu: najprv sa ukáže jeho dialóg, reklama sa načíta až po voľbe. [Podmienky Googlu](https://support.google.com/adsense/answer/13554116)

Zapojenie do webu (jeden PR, kým chýba premenná, nič nerobí):

```ts
// next.config.ts
import { withAdsCsp } from "./src/shared/ads/config";
// { key: "Content-Security-Policy", value: withAdsCsp(csp) }

// app/ads.txt/route.ts (súbor public/ads.txt nesmie existovať)
import { adsTxtResponse } from "@/shared/ads/config";
export const dynamic = "force-static";
export const GET = adsTxtResponse;
```

```tsx
// app/layout.tsx → metadata
other: adsMetadata(),

// stránka, kde má byť reklama
<AdSlot slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_1} className="my-8" />

// pätička
<AdSettingsButton client={getLiveAdsClient()} />
```

Zapnutie:

1. V AdSense pridaj web a over ho. Na to stačí vo Verceli (Production) nastaviť `NEXT_PUBLIC_GOOGLE_ADSENSE_CLIENT` a nasadiť.
2. V AdSense v časti Ochrana súkromia a správy zverejni správu pre európske predpisy. Bez nej sa reklama v EÚ nezobrazí.
3. Doplň reklamu do ochrany osobných údajov a obchodných podmienok webu.
4. Po schválení vytvor reklamnú jednotku, jej ID vlož do `NEXT_PUBLIC_ADSENSE_SLOT_1` a nasaď znova.

Vypnutie: zmaž `NEXT_PUBLIC_GOOGLE_ADSENSE_CLIENT` a nasaď.

## Discord

```ts
import { maskEmail, sendDiscord } from "@/shared/discord/send";

await sendDiscord({
  title: "Nový dopyt",
  level: "success",
  fields: { Web: "klimaporadca.sk", "E-mail": maskEmail(email) },
});
```

- Volaj len zo servera a pred odoslaním odpovede použi `await`, inak ju Vercel môže ukončiť.
- Webhook ulož do `DISCORD_WEBHOOK_URL` vo Verceli, nikdy nie do premennej `NEXT_PUBLIC_…`.
