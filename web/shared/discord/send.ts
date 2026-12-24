/**
 * Pošle správu na Discord. Volaj len zo servera (route handler, server action, cron).
 * Adresa webhooku je tajná a patrí do premennej DISCORD_WEBHOOK_URL.
 *
 * Funkcia nikdy nevyhodí chybu: výpadok Discordu nesmie zhodiť objednávku ani formulár.
 */
export type DiscordMessage = {
  title: string;
  text?: string;
  level?: "info" | "success" | "warning" | "error";
  /** Odkaz na nadpise správy. */
  url?: string;
  /** Neposielaj sem celé e-maily ani mená zákazníkov, použi maskEmail. */
  fields?: Record<string, string | number>;
};

const COLORS = { info: 0x4a6fa5, success: 0x2e8b57, warning: 0xd98a00, error: 0xc0392b };
const HOSTS = new Set(["discord.com", "discordapp.com", "canary.discord.com", "ptb.discord.com"]);

const cut = (value: string, max: number) => (value.length > max ? `${value.slice(0, max - 1)}…` : value);

export async function sendDiscord(message: DiscordMessage, webhookUrl = process.env.DISCORD_WEBHOOK_URL): Promise<boolean> {
  if (typeof window !== "undefined") throw new Error("sendDiscord patrí len na server.");
  if (!webhookUrl) {
    console.warn("[discord] DISCORD_WEBHOOK_URL nie je nastavená, správa sa neposlala");
    return false;
  }

  try {
    const target = new URL(webhookUrl);
    if (target.protocol !== "https:" || !HOSTS.has(target.hostname) || !target.pathname.startsWith("/api/")) {
      console.warn("[discord] DISCORD_WEBHOOK_URL nie je adresa Discord webhooku");
      return false;
    }
    const response = await fetch(target, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({
        // Text od návštevníka nesmie označiť @everyone.
        allowed_mentions: { parse: [] },
        embeds: [
          {
            title: cut(message.title, 256),
            description: message.text ? cut(message.text, 4000) : undefined,
            url: message.url,
            color: COLORS[message.level ?? "info"],
            fields: Object.entries(message.fields ?? {})
              .slice(0, 10)
              .map(([name, value]) => ({ name: cut(name, 100), value: cut(String(value), 150) || "–", inline: true })),
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    });
    if (!response.ok) console.warn("[discord] webhook vrátil", response.status);
    return response.ok;
  } catch (error) {
    // Do logu ide len druh chyby, nie adresa webhooku.
    console.warn("[discord] správa sa neposlala:", error instanceof Error ? error.name : "neznáma chyba");
    return false;
  }
}

/** jana@firma.sk → j***@firma.sk */
export function maskEmail(email: string): string {
  const at = email.trim().lastIndexOf("@");
  return at > 0 ? `${email.trim()[0]}***${email.trim().slice(at)}` : "***";
}
