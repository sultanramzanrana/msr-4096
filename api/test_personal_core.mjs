// 96 Personal Core tests — mock server only, no network, no secrets.
import assert from "node:assert/strict";
import {
  createPersonalCore, validateSealedEnvelope, custodianStatus,
  recoveryRequest, PRODUCTS, PRODUCT_IDS, PRODUCT_ACTIONS, TIER,
} from "./personal-core.mjs";
import { EXAMPLES } from "./examples/products/index.mjs";

let passed = 0;
async function test(name, fn) { await fn(); passed += 1; console.log("ok -", name); }

function mockFetch(handler) {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    const body = opts.body ? JSON.parse(opts.body) : undefined;
    calls.push({ url, method: opts.method, body });
    const out = handler(url, body);
    return { ok: out.status >= 200 && out.status < 300,
      status: out.status, json: async () => out.json };
  };
  return { fetchImpl, calls };
}
const caps = { ok: true, api: "96", version: 1,
  live: ["one-login approval"], designed: ["custodian recovery status"],
  proposed: ["developer keys"], productionReady: false };

await test("19 products, 5 education + 8 security + 6 expansion", async () => {
  assert.equal(PRODUCTS.length, 19);
  assert.equal(new Set(PRODUCT_IDS).size, 19);
  const count = (e) => PRODUCTS.filter((p) => p.ecosystem === e).length;
  assert.deepEqual([count("education"), count("security"), count("expansion")], [5, 8, 6]);
});
await test("19 examples, one per product", async () => {
  assert.equal(EXAMPLES.length, 19);
  assert.deepEqual(EXAMPLES.map((e) => e.product).sort(), [...PRODUCT_IDS].sort());
  assert.ok(EXAMPLES.every((e) => e.action));
});
await test("personal tier is single-person, free, one login", async () => {
  assert.equal(TIER.people, 1); assert.equal(TIER.price, "FREE");
  const core = createPersonalCore({ product: "photo-vault-96", username: "Customer-Name" });
  assert.equal(core.oneLogin.perProductPassword, false);
  assert.equal(core.username, "customer-name");
});
await test("unknown product and bad username refused", async () => {
  assert.throws(() => createPersonalCore({ product: "nope", username: "abc" }),
    (e) => e.code === "unknown_product");
  assert.throws(() => createPersonalCore({ product: "msr-4096", username: "a b" }),
    (e) => e.code === "bad_username");
});
await test("fresh approval binds exact product/action/target", async () => {
  const { fetchImpl, calls } = mockFetch((url, body) => ({ status: 200, json: {
    approved: true, app: body.app, action: body.action, digest: body.digest,
    approver: body.username, approval_token: "tok", expires_in: 120 } }));
  const core = createPersonalCore({ product: "meeting-notes-96", username: "customer-name", fetchImpl });
  const res = await core.freshApproval({ action: "share", target: "note-ref-1", gateToken: "proof" });
  assert.equal(res.approved, true);
  assert.equal(calls[0].body.app, "meeting-notes-96");
  assert.equal("content" in calls[0].body, false);
});
await test("sealed envelope accepts ciphertext-only shape", async () => {
  const env = { version: 1, product: "photo-vault-96", ref: "item-1",
    suite_id: "96-SYM-1", ciphertext: "A".repeat(64),
    wrapped_key: "B".repeat(43), nonce: "C".repeat(16),
    size_bucket: 4096, epoch: 1 };
  assert.equal(validateSealedEnvelope(env).ok, true);
});
await test("sealed envelope refuses readable or secret fields", async () => {
  const base = { version: 1, product: "photo-vault-96", ref: "item-1",
    suite_id: "96-SYM-1", ciphertext: "A".repeat(64),
    wrapped_key: "B".repeat(43), nonce: "C".repeat(16),
    size_bucket: 4096, epoch: 1 };
  for (const bad of [{ plaintext: "x" }, { filename: "a.jpg" },
      { private_key: "x" }, { passphrase: "x" }, { share: "x" }]) {
    assert.throws(() => validateSealedEnvelope({ ...base, ...bad }),
      (e) => e.code.startsWith("forbidden_field"));
  }
  assert.throws(() => validateSealedEnvelope({ ...base, size_bucket: 1234 }),
    (e) => e.code === "bad_size_bucket");
  assert.throws(() => validateSealedEnvelope({ ...base, suite_id: "unknown" }),
    (e) => e.code === "bad_suite");
});
await test("custodians: exactly 3 distinct, 2 required, none alone", async () => {
  const s = custodianStatus({ custodians: [{ id: "c-1" }, { id: "c-2" }, { id: "c-3" }] });
  assert.equal(s.required, 2); assert.equal(s.singleCustodianCanRecover, false);
  assert.equal(s.waitingDaysMinimum, 30); assert.equal(s.veto, true);
  assert.throws(() => custodianStatus({ custodians: [{ id: "c-1" }] }),
    (e) => e.code === "need_three_custodians");
  assert.throws(() => custodianStatus({ custodians: [{ id: "c-1" }, { id: "c-1" }, { id: "c-3" }] }),
    (e) => e.code === "bad_custodians");
  assert.throws(() => custodianStatus({ custodians:
    [{ id: "c-1", passphrase: "x" }, { id: "c-2" }, { id: "c-3" }] }),
    (e) => e.code.startsWith("forbidden_field"));
});
await test("recovery contract: proof hash only, waiting cannot shorten", async () => {
  const args = { username: "customer-name", product: "msr-4096",
    custodians: [{ id: "c-1" }, { id: "c-2" }, { id: "c-3" }],
    proofHash: "a".repeat(64) };
  const r = recoveryRequest(args);
  assert.equal(r.status, "designed-not-live"); assert.equal(r.shortenable, false);
  assert.throws(() => recoveryRequest({ ...args, waitingDays: 7 }),
    (e) => e.code === "waiting_too_short");
  assert.throws(() => recoveryRequest({ ...args, proofHash: "document.pdf" }),
    (e) => e.code === "bad_proof_hash");
});
await test("actions mirror: 19 products, 73 actions, examples allowlisted", async () => {
  assert.deepEqual(Object.keys(PRODUCT_ACTIONS).sort(), [...PRODUCT_IDS].sort());
  assert.equal(Object.values(PRODUCT_ACTIONS)
    .reduce((n, a) => n + a.length, 0), 73);
  for (const e of EXAMPLES) {
    assert.ok(PRODUCT_ACTIONS[e.product].includes(e.action), e.product);
  }
  const core = createPersonalCore({ product: "photo-vault-96",
    username: "customer-name",
    fetchImpl: async () => { throw new Error("must not be called"); } });
  await assert.rejects(
    core.freshApproval({ action: "pay", target: "item-1", gateToken: "x" }),
    (e) => e.code === "action_not_allowed_for_product");
});
await test("catalog entry, actions and contract check are usable", async () => {
  const { fetchImpl } = mockFetch((url, body) => {
    if (url.endsWith("/actions")) return { status: 200, json: { ok: true,
      product: "dropoo", count: 10, actions: [...PRODUCT_ACTIONS.dropoo] } };
    if (url.endsWith("/fresh-approval/check")) return { status: 200,
      json: { ok: true, approved: false, product: body.product,
        action: body.action, digest: body.digest } };
    return { status: 200, json: { ok: true,
      product: { id: "dropoo", actions: [...PRODUCT_ACTIONS.dropoo] } } };
  });
  const core = createPersonalCore({ product: "dropoo",
    username: "customer-name", fetchImpl });
  assert.equal((await core.catalogEntry()).id, "dropoo");
  assert.equal((await core.actions()).count, 10);
  const check = await core.freshApprovalCheck(
    { action: "payout", target: "vendor-1" });
  assert.equal(check.approved, false);
});
await test("self-check reads live health/capabilities honestly", async () => {
  const { fetchImpl } = mockFetch((url) => {
    if (url.endsWith("/api96/health")) return { status: 200,
      json: { ok: true, service: "msr-4096-approval", api: "96", version: 1 } };
    if (url.endsWith("/api96/self-check")) return { status: 200,
      json: { ok: true, products: 19, actions: 73, endpoints: ["x"],
        checks: [], blockers: ["device-bound phone test"],
        productionReady: false } };
    return { status: 200, json: caps };
  });
  const core = createPersonalCore({ product: "msr-4096", username: "customer-name", fetchImpl });
  const s = await core.selfCheck();
  assert.equal(s.ok, true); assert.equal(s.productionReady, false);
  assert.match(s.words, /Final checks are still running/);
});
await test("self-check fails closed when server refuses", async () => {
  const core = createPersonalCore({ product: "msr-4096", username: "customer-name",
    fetchImpl: async () => { throw new Error("offline"); } });
  await assert.rejects(core.selfCheck(), (e) => e.code === "unreachable");
});

console.log(`\n${passed}/13 pass`);
