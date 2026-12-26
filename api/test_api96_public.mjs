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
  assert.equal(api.capabilities.products, "live");
  assert.equal(api.capabilities.selfCheck, "live");
  assert.equal(api.capabilities.custodianRecovery,
    "live-persistence-notice-not-wired");
});

const catalog19 = Array.from({ length: 19 }, (_, i) =>
  ({ id: "p" + i, actions: ["delete"] }));

await test("catalog requires exactly 19 products", async () => {
  const good = createApi96Client({ fetchImpl: mockFetch(() => ({
    status: 200, json: { ok: true, count: 19, products: catalog19,
      productionReady: false } })).fetchImpl });
  assert.equal((await good.products96()).count, 19);
  const short = createApi96Client({ fetchImpl: mockFetch(() => ({
    status: 200, json: { ok: true, count: 18,
      products: catalog19.slice(0, 18) } })).fetchImpl });
  await assert.rejects(short.products96(), (e) => e.code === "bad_catalog");
});

await test("product and actions echoes are exact", async () => {
  const { fetchImpl } = mockFetch((url) => url.endsWith("/actions")
    ? { status: 200, json: { ok: true, product: "dropoo", count: 1,
        actions: ["payout"] } }
    : { status: 200, json: { ok: true,
        product: { id: "dropoo", actions: ["payout"] } } });
  const api = createApi96Client({ fetchImpl });
  assert.equal((await api.product96("dropoo")).id, "dropoo");
  assert.deepEqual((await api.productActions96("dropoo")).actions, ["payout"]);
  const wrong = createApi96Client({ fetchImpl: mockFetch(() => ({
    status: 200, json: { ok: true, product: { id: "ott-96" } } })).fetchImpl });
  await assert.rejects(wrong.product96("dropoo"),
    (e) => e.code === "bad_product_echo");
});

await test("fresh-approval check sends no gate token, never approves", async () => {
  const { fetchImpl, calls } = mockFetch((url, body) => ({
    status: 200, json: { ok: true, approved: false,
      product: body.product, action: body.action, digest: body.digest } }));
  const api = createApi96Client({ fetchImpl });
  const res = await api.freshApprovalCheck({ username: "customer-name",
    product: "photo-vault-96", action: "delete", target: "item-1" });
  assert.equal(res.approved, false);
  assert.equal("gateToken" in calls[0].body, false);
  const liar = createApi96Client({ fetchImpl: mockFetch((url, body) => ({
    status: 200, json: { ok: true, approved: true,
      product: body.product, action: body.action, digest: body.digest } })).fetchImpl });
  await assert.rejects(liar.freshApprovalCheck({ username: "customer-name",
    product: "photo-vault-96", action: "delete", target: "item-1" }),
    (e) => e.code === "check_mismatch");
});

await test("verify, sealed, custodian and self-check fail closed on mismatch", async () => {
  const { fetchImpl } = mockFetch((url, body) => {
    if (url.endsWith("/fresh-approval/verify")) return { status: 200,
      json: { ok: true, approved: true, product: body.product, action: body.action } };
    if (url.endsWith("/sealed/validate")) return { status: 200,
      json: { ok: true, product: body.product, stored: false,
        decryptableByServer: false } };
    if (url.endsWith("/custodian/status")) return { status: 200,
      json: { ok: true, custodiansRequired: 3, threshold: 2,
        soloRecovery: false, productionReady: false } };
    return { status: 200, json: { ok: true, products: 19, actions: 73,
      endpoints: [], checks: [], productionReady: false } };
  });
  const api = createApi96Client({ fetchImpl });
  assert.equal((await api.verifyFreshApproval({ token: "t",
    product: "photo-vault-96", action: "delete", digest,
    approver: "customer-name" })).approved, true);
  assert.equal((await api.sealedValidate({ product: "photo-vault-96",
    envelope: { version: 1 } })).stored, false);
  assert.equal((await api.custodianStatus96()).threshold, 2);
  assert.equal((await api.selfCheck96()).productionReady, false);
  const stored = createApi96Client({ fetchImpl: mockFetch(() => ({
    status: 200, json: { ok: true, product: "photo-vault-96",
      stored: true, decryptableByServer: false } })).fetchImpl });
  await assert.rejects(stored.sealedValidate({ product: "photo-vault-96",
    envelope: {} }), (e) => e.code === "sealed_mismatch");
});

console.log(`\n${passed}/14 pass`);
