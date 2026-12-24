// 96 API public client tests — mock server only, no network, no secrets.
import assert from "node:assert/strict";
import { createApi96Client, actionDigest, Api96Error } from "./client.mjs";

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log("ok -", name);
}

function mockFetch(handler) {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    const body = opts.body ? JSON.parse(opts.body) : undefined;
    calls.push({ url, method: opts.method, body });
    const out = handler(url, body);
    return {
      ok: out.status >= 200 && out.status < 300,
      status: out.status,
      json: async () => out.json,
    };
  };
  return { fetchImpl, calls };
}

const digest = await actionDigest(
  "photo-vault-96", "delete", "item-1", "customer-name");

await test("approval success echoes exact binding", async () => {
  const { fetchImpl, calls } = mockFetch(() => ({
    status: 200,
    json: {
      approved: true, app: "photo-vault-96", action: "delete",
      digest, approver: "customer-name", approval_token: "tok",
      expires_in: 120,
    },
  }));
  const api = createApi96Client({ fetchImpl });
  const res = await api.requestAppApproval({
    username: "customer-name", app: "photo-vault-96", action: "delete",
    target: "item-1", digest, gateToken: "proof",
  });
  assert.equal(res.approved, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.gateToken, "proof");
  assert.equal("content" in calls[0].body, false);
});

await test("cross-product echo is refused", async () => {
  const { fetchImpl } = mockFetch(() => ({
    status: 200,
    json: {
      approved: true, app: "meeting-notes-96", action: "delete",
      digest, approver: "customer-name", approval_token: "tok",
    },
  }));
  const api = createApi96Client({ fetchImpl });
  await assert.rejects(
    api.requestAppApproval({
      username: "customer-name", app: "photo-vault-96", action: "delete",
      target: "item-1", digest, gateToken: "proof",
    }),
    (e) => e instanceof Api96Error && e.code === "approval_mismatch");
});

await test("wrong digest never reaches the server", async () => {
  const { fetchImpl, calls } = mockFetch(() => ({ status: 200, json: {} }));
  const api = createApi96Client({ fetchImpl });
  await assert.rejects(
    api.requestAppApproval({
      username: "customer-name", app: "photo-vault-96", action: "delete",
      target: "item-1", digest: "0".repeat(64), gateToken: "proof",
    }),
    (e) => e.code === "digest_mismatch");
  assert.equal(calls.length, 0);
});

await test("target with whitespace or filename-like text is refused", async () => {
  const api = createApi96Client({
    fetchImpl: async () => { throw new Error("must not be called"); },
  });
  await assert.rejects(
    api.requestAppApproval({
      username: "customer-name", app: "photo-vault-96", action: "delete",
      target: "my photo.jpg", digest, gateToken: "proof",
    }),
    (e) => e.code === "bad_target");
});

await test("server refusal fails closed with clean words", async () => {
  const { fetchImpl } = mockFetch(() => ({
    status: 400, json: { ok: false, error: "approval refused" },
  }));
  const api = createApi96Client({ fetchImpl });
  await assert.rejects(
    api.requestAppApproval({
      username: "customer-name", app: "photo-vault-96", action: "delete",
      target: "item-1", digest, gateToken: "proof",
    }),
    (e) => e.message === "That did not confirm. Nothing was changed.");
});

await test("offline fails closed", async () => {
  const api = createApi96Client({
    fetchImpl: async () => { throw new Error("offline"); },
  });
  await assert.rejects(api.approvalHealth(), (e) => e.code === "unreachable");
});

await test("non-https base is refused", async () => {
  assert.throws(
    () => createApi96Client({ baseUrl: "http://example.com" }),
    (e) => e.code === "bad_base_url");
});

await test("device register sends public key only", async () => {
  const { fetchImpl, calls } = mockFetch(() => ({
    status: 200,
    json: { ok: true, device_id: "dev96-1", challenge: "ch" },
  }));
  const api = createApi96Client({ fetchImpl });
  const res = await api.registerDevice({
    publicKeyJwk: { x: "x".repeat(43), y: "y".repeat(43), d: "private" },
    label: "phone",
  });
  assert.equal(res.device_id, "dev96-1");
  assert.equal("d" in calls[0].body.public_key_jwk, false);
});

await test("work assign requires a real nonce and object work", async () => {
  const api = createApi96Client({
    fetchImpl: async () => { throw new Error("must not be called"); },
  });
  await assert.rejects(
    api.assignWork({
      deviceId: "dev96-1", sessionToken: "s", nonce: "short",
      work: { type: "publish" },
    }),
    (e) => e.code === "bad_work");
});

await test("capabilities state honest status", async () => {
  const api = createApi96Client({
    fetchImpl: async () => { throw new Error("unused"); },
  });
  assert.equal(api.capabilities.appApproval,
    "live-server-phone-test-pending");
  assert.equal(api.capabilities.deviceRegister, "coder");
  assert.equal(api.capabilities.webhooks, "proposed");
});

console.log(`\n${passed}/10 pass`);
