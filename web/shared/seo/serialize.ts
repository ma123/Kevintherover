/**
 * Text pre <script type="application/ld+json">. JSON.stringify nechá „<“ tak, ako je, takže obsah
 * s „</script>“ (z databázy, z AI, od návštevníka) by ukončil značku a mohol spustiť cudzí kód.
 * Zápis \u003c znamená v JSON to isté, prehliadač ho však nečíta ako HTML.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
