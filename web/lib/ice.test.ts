import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  fetchTurnIceServers,
  isTurnKeyId,
  normalizeIceServers,
  redactIceBody,
  STUN_FALLBACK,
} from "./ice.ts";

describe("normalizeIceServers", () => {
  it("keeps an array of servers", () => {
    const servers = normalizeIceServers({
      iceServers: [
        { urls: ["stun:stun.cloudflare.com:3478"] },
        {
          urls: ["turn:turn.cloudflare.com:3478?transport=udp"],
          username: "user",
          credential: "secret",
        },
      ],
    });
    assert.equal(servers?.length, 2);
    assert.deepEqual(servers?.[1], {
      urls: ["turn:turn.cloudflare.com:3478?transport=udp"],
      username: "user",
      credential: "secret",
    });
  });

  it("accepts a single object", () => {
    const servers = normalizeIceServers({
      iceServers: { urls: "stun:stun.cloudflare.com:3478" },
    });
    assert.deepEqual(servers, [{ urls: "stun:stun.cloudflare.com:3478" }]);
  });

  it("drops entries without urls", () => {
    assert.equal(normalizeIceServers({ iceServers: [{ username: "x" }] }), null);
    assert.equal(normalizeIceServers({}), null);
  });
});

describe("fetchTurnIceServers", () => {
  it("returns servers from a 201 body", async () => {
    const result = await fetchTurnIceServers({
      keyId: "abc123",
      apiToken: "secret-token",
      fetchImpl: async (input, init) => {
        assert.match(String(input), /\/turn\/keys\/abc123\/credentials\/generate-ice-servers$/);
        assert.equal((init?.headers as Record<string, string>).Authorization, "Bearer secret-token");
        assert.deepEqual(JSON.parse(String(init?.body)), { ttl: 86400 });
        return new Response(JSON.stringify({ iceServers: STUN_FALLBACK }), { status: 201 });
      },
    });
    assert.equal(result.ok, true);
    if (result.ok) assert.deepEqual(result.iceServers, STUN_FALLBACK);
  });

  it("redacts credentials in an error body", async () => {
    const result = await fetchTurnIceServers({
      keyId: "abc123",
      apiToken: "secret-token",
      fetchImpl: async () =>
        new Response('{"username":"alice","credential":"s3cret"}', { status: 401 }),
    });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.detail.includes("alice"), false);
      assert.equal(result.detail.includes("s3cret"), false);
    }
  });
});

describe("isTurnKeyId", () => {
  it("rejects path characters", () => {
    assert.equal(isTurnKeyId("abc/../x"), false);
    assert.equal(isTurnKeyId("key_1"), true);
  });
});

describe("redactIceBody", () => {
  it("masks username and credential", () => {
    assert.equal(
      redactIceBody('{"username":"alice","credential":"s3cret"}'),
      '{"username":"***","credential":"***"}',
    );
  });
});
