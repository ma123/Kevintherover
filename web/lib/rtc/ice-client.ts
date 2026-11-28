import { normalizeIceServers, type IceServer } from "@/lib/ice";

function errorMessage(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const error = (body as { error?: unknown }).error;
  return typeof error === "string" && error.length > 0 ? error : null;
}

export async function fetchIceServers(accessToken: string): Promise<IceServer[]> {
  const response = await fetch("/api/ice", {
    cache: "no-store",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(errorMessage(body) ?? "I couldn't fetch a path for the call.");
  }
  const servers = normalizeIceServers(body);
  if (!servers) throw new Error("The call path came back empty.");
  return servers;
}
