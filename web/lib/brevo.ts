const DOI_URL = "https://api.brevo.com/v3/contacts/doubleOptinConfirmation";

export type BrevoConfig = {
  apiKey: string;
  listId: number;
  templateId: number;
  redirectionUrl: string;
};

export type NewsletterResult =
  | { ok: true; status: "created" | "already" }
  | { ok: false; status: number; code: string };

/** Positive integer from an env var. Rejects blanks, zero, and junk. */
export function readPositiveInt(value: string | undefined): number | null {
  const trimmed = value?.trim() ?? "";
  if (!/^[1-9]\d{0,15}$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed)) return null;
  return parsed;
}

function readApiKey(value: string | undefined): string | null {
  const key = value?.trim() ?? "";
  if (key.length < 8 || key.length > 256) return null;
  if (!/^[\x21-\x7E]+$/.test(key)) return null;
  return key;
}

function readRedirect(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function readBrevoConfig(input: {
  apiKey?: string | undefined;
  listId?: string | undefined;
  templateId?: string | undefined;
  redirectionUrl?: string | undefined;
}): BrevoConfig | null {
  const apiKey = readApiKey(input.apiKey);
  const listId = readPositiveInt(input.listId);
  const templateId = readPositiveInt(input.templateId);
  const redirectionUrl = readRedirect(input.redirectionUrl);
  if (!apiKey || listId === null || templateId === null || !redirectionUrl) return null;
  return { apiKey, listId, templateId, redirectionUrl };
}

export function brevoConfigFromEnv(
  env: {
    BREVO_API_KEY?: string | undefined;
    BREVO_LIST_ID?: string | undefined;
    BREVO_DOI_TEMPLATE_ID?: string | undefined;
    [name: string]: string | undefined;
  } = process.env,
  redirectionUrl?: string,
): BrevoConfig | null {
  return readBrevoConfig({
    apiKey: env.BREVO_API_KEY,
    listId: env.BREVO_LIST_ID,
    templateId: env.BREVO_DOI_TEMPLATE_ID,
    redirectionUrl,
  });
}

/**
 * Which newsletter settings are missing or unusable, by name only (never the values),
 * so the server log says what to fix instead of just "not configured".
 */
export function brevoConfigProblems(
  env: {
    BREVO_API_KEY?: string | undefined;
    BREVO_LIST_ID?: string | undefined;
    BREVO_DOI_TEMPLATE_ID?: string | undefined;
    [name: string]: string | undefined;
  } = process.env,
  redirectionUrl?: string,
): string[] {
  const problems: string[] = [];
  const describe = (name: string, value: string | undefined, ok: boolean, rule: string) => {
    if (ok) return;
    problems.push(value?.trim() ? `${name} is set but ${rule}` : `${name} is not set`);
  };
  describe("BREVO_API_KEY", env.BREVO_API_KEY, readApiKey(env.BREVO_API_KEY) !== null, "is not a usable key");
  describe("BREVO_LIST_ID", env.BREVO_LIST_ID, readPositiveInt(env.BREVO_LIST_ID) !== null, "is not a positive whole number");
  describe(
    "BREVO_DOI_TEMPLATE_ID",
    env.BREVO_DOI_TEMPLATE_ID,
    readPositiveInt(env.BREVO_DOI_TEMPLATE_ID) !== null,
    "is not a positive whole number",
  );
  if (!readRedirect(redirectionUrl)) problems.push("the confirmation page URL could not be built (NEXT_PUBLIC_SITE_URL?)");
  return problems;
}

function errorCode(text: string): string | null {
  try {
    const body = JSON.parse(text) as { code?: unknown };
    return typeof body.code === "string" && body.code.length > 0 ? body.code : null;
  } catch {
    return null;
  }
}

/**
 * Ask Brevo to send the double opt-in note. The address joins the list
 * only after the person opens that link. The API key stays in the header.
 */
export async function subscribeNewsletter(options: {
  email: string;
  config: BrevoConfig;
  fetchImpl?: typeof fetch;
}): Promise<NewsletterResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(DOI_URL, {
      method: "POST",
      headers: {
        "api-key": options.config.apiKey,
        accept: "application/json",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        email: options.email,
        includeListIds: [options.config.listId],
        templateId: options.config.templateId,
        redirectionUrl: options.config.redirectionUrl,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
  } catch (error) {
    const code = error instanceof Error ? error.name : "Error";
    return { ok: false, status: 502, code };
  }

  if (response.status === 201) return { ok: true, status: "created" };
  if (response.status === 204) return { ok: true, status: "already" };

  let raw = "";
  try {
    raw = await response.text();
  } catch {
    return { ok: false, status: response.status, code: "unreadable" };
  }
  const code = errorCode(raw);
  if (
    response.status === 400 &&
    (code === "duplicate_parameter" || code === "duplicate_request")
  ) {
    return { ok: true, status: "already" };
  }

  return { ok: false, status: response.status, code: code ?? "unknown" };
}
