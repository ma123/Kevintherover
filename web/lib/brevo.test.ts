import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  brevoConfigFromEnv,
  brevoConfigProblems,
  readBrevoConfig,
  readPositiveInt,
  subscribeNewsletter,
  type BrevoConfig,
} from "./brevo.ts";

const config: BrevoConfig = {
  apiKey: "xkeysib-test-key",
  listId: 12,
  templateId: 34,
  redirectionUrl: "https://kevin.example/?waitlist=confirmed",
};

describe("readPositiveInt", () => {
  it("accepts a plain id", () => {
    assert.equal(readPositiveInt(" 12 "), 12);
  });

  it("rejects blanks, zero, and junk", () => {
    assert.equal(readPositiveInt(""), null);
    assert.equal(readPositiveInt("0"), null);
    assert.equal(readPositiveInt("-3"), null);
    assert.equal(readPositiveInt("1.5"), null);
    assert.equal(readPositiveInt("12abc"), null);
  });
});

describe("readBrevoConfig", () => {
  it("keeps a complete server config", () => {
    assert.deepEqual(
      readBrevoConfig({
        apiKey: "xkeysib-test-key",
        listId: "12",
        templateId: "34",
        redirectionUrl: "https://kevin.example/?waitlist=confirmed",
      }),
      config,
    );
  });

  it("rejects a missing piece, a short key, and a bad redirect", () => {
    assert.equal(readBrevoConfig({ apiKey: "xkeysib-test-key", listId: "12" }), null);
    assert.equal(
      readBrevoConfig({
        apiKey: "short",
        listId: "12",
        templateId: "34",
        redirectionUrl: "https://kevin.example/",
      }),
      null,
    );
    assert.equal(
      readBrevoConfig({
        apiKey: "xkeysib-test-key\nmore",
        listId: "12",
        templateId: "34",
        redirectionUrl: "https://kevin.example/",
      }),
      null,
    );
    assert.equal(
      readBrevoConfig({
        apiKey: "xkeysib-test-key",
        listId: "12",
        templateId: "34",
        redirectionUrl: "javascript:alert(1)",
      }),
      null,
    );
  });
});

describe("brevoConfigFromEnv", () => {
  it("reads the three server variables", () => {
    const read = brevoConfigFromEnv(
      {
        BREVO_API_KEY: "xkeysib-test-key",
        BREVO_LIST_ID: "12",
        BREVO_DOI_TEMPLATE_ID: "34",
      },
      config.redirectionUrl,
    );
    assert.deepEqual(read, config);
  });
});

describe("subscribeNewsletter", () => {
  it("asks Brevo for a confirmation email", async () => {
    const result = await subscribeNewsletter({
      email: "ada@example.com",
      config,
      fetchImpl: async (input, init) => {
        assert.equal(String(input), "https://api.brevo.com/v3/contacts/doubleOptinConfirmation");
        const headers = init?.headers as Record<string, string>;
        assert.equal(headers["api-key"], config.apiKey);
        assert.equal(headers.Authorization, undefined);
        assert.deepEqual(JSON.parse(String(init?.body)), {
          email: "ada@example.com",
          includeListIds: [12],
          templateId: 34,
          redirectionUrl: config.redirectionUrl,
        });
        return new Response("{}", { status: 201 });
      },
    });
    assert.deepEqual(result, { ok: true, status: "created" });
  });

  it("treats an existing contact as already on the list", async () => {
    const duplicate = await subscribeNewsletter({
      email: "ada@example.com",
      config,
      fetchImpl: async () =>
        new Response(JSON.stringify({ code: "duplicate_parameter", message: "already" }), {
          status: 400,
        }),
    });
    assert.deepEqual(duplicate, { ok: true, status: "already" });

    const empty = await subscribeNewsletter({
      email: "ada@example.com",
      config,
      fetchImpl: async () => new Response(null, { status: 204 }),
    });
    assert.deepEqual(empty, { ok: true, status: "already" });
  });

  it("returns a failure code and not the response body", async () => {
    const result = await subscribeNewsletter({
      email: "ada@example.com",
      config,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            code: "invalid_parameter",
            message: `key ${config.apiKey} leaked`,
          }),
          { status: 400 },
        ),
    });
    assert.deepEqual(result, { ok: false, status: 400, code: "invalid_parameter" });
    assert.equal(JSON.stringify(result).includes(config.apiKey), false);
  });

  it("reports a network failure without the key", async () => {
    const result = await subscribeNewsletter({
      email: "ada@example.com",
      config,
      fetchImpl: async () => {
        throw new Error(`connect failed ${config.apiKey}`);
      },
    });
    assert.deepEqual(result, { ok: false, status: 502, code: "Error" });
    assert.equal(JSON.stringify(result).includes(config.apiKey), false);
  });
});

describe("brevoConfigProblems", () => {
  const redirect = "https://www.kevintherover.com/newsletter/confirmed";

  it("names each missing or bad setting, never its value", () => {
    const problems = brevoConfigProblems({ BREVO_API_KEY: "xkeysib-secret-value", BREVO_LIST_ID: "abc" }, redirect);
    assert.deepEqual(problems, [
      "BREVO_LIST_ID is set but is not a positive whole number",
      "BREVO_DOI_TEMPLATE_ID is not set",
    ]);
    assert.equal(problems.join(" ").includes("secret-value"), false);
  });

  it("is empty when everything is in place", () => {
    assert.deepEqual(
      brevoConfigProblems({ BREVO_API_KEY: "xkeysib-12345678", BREVO_LIST_ID: "3", BREVO_DOI_TEMPLATE_ID: "7" }, redirect),
      [],
    );
  });

  it("notices a missing confirmation page", () => {
    assert.match(
      brevoConfigProblems({ BREVO_API_KEY: "xkeysib-12345678", BREVO_LIST_ID: "3", BREVO_DOI_TEMPLATE_ID: "7" }).join(),
      /confirmation page/,
    );
  });
});
