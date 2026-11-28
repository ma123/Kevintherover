export type IceServer = {
  urls: string | string[];
  username?: string;
  credential?: string;
};

export const STUN_FALLBACK: IceServer[] = [
  { urls: "stun:stun.cloudflare.com:3478" },
];

const TURN_KEY_ID = /^[A-Za-z0-9_-]{1,128}$/;

export function isTurnKeyId(value: string): boolean {
  return TURN_KEY_ID.test(value);
}

function readOptional(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function readUrls(value: unknown): string | string[] | null {
  if (typeof value === "string" && value.length > 0) return value;
  if (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((item) => typeof item === "string" && item.length > 0)
  ) {
    return value;
  }
  return null;
}

/** Accept the array shape and the older single-object shape. */
export function normalizeIceServers(body: unknown): IceServer[] | null {
  if (!body || typeof body !== "object") return null;
  const raw = (body as { iceServers?: unknown }).iceServers;
  const list = Array.isArray(raw) ? raw : raw && typeof raw === "object" ? [raw] : null;
  if (!list) return null;

  const servers: IceServer[] = [];
  for (const entry of list) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as {
      urls?: unknown;
      username?: unknown;
      credential?: unknown;
    };
    const urls = readUrls(record.urls);
    if (!urls) continue;
    const username = readOptional(record.username);
    const credential = readOptional(record.credential);
    servers.push({
      urls,
      ...(username ? { username } : {}),
      ...(credential ? { credential } : {}),
    });
  }
  return servers.length > 0 ? servers : null;
}

export function redactIceBody(text: string): string {
  return text.replace(
    /"(username|credential)"\s*:\s*"[^"]*"/g,
    '"$1":"***"',
  );
}

export async function fetchTurnIceServers(options: {
  keyId: string;
  apiToken: string;
  ttl?: number;
  fetchImpl?: typeof fetch;
}): Promise<
  | { ok: true; iceServers: IceServer[] }
  | { ok: false; status: number; detail: string }
> {
  if (!isTurnKeyId(options.keyId)) {
    return { ok: false, status: 500, detail: "TURN key id is not a safe token" };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${options.keyId}/credentials/generate-ice-servers`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${options.apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ttl: options.ttl ?? 86400 }),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      },
    );
  } catch (error) {
    const detail = error instanceof Error ? error.message : "network error";
    return { ok: false, status: 502, detail };
  }

  const text = await response.text();
  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      detail: redactIceBody(text).slice(0, 500),
    };
  }

  try {
    const iceServers = normalizeIceServers(JSON.parse(text) as unknown);
    if (!iceServers) {
      return { ok: false, status: 502, detail: "TURN response had no iceServers" };
    }
    return { ok: true, iceServers };
  } catch {
    return { ok: false, status: 502, detail: "TURN response was not JSON" };
  }
}
