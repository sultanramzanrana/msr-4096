// 96 API — public JavaScript client.
//
// One 96 login for every product. This client stores nothing, sends no
// customer content, and fails closed: refused, expired, offline or
// mismatched means nothing changes. Only opaque references and digests
// ever leave the device through this client.
//
// Honest status (2026-12-26): health, capabilities, the 19-product
// catalog, per-product capabilities/actions, fresh-approval contract
// check + verify, sealed-envelope validation, custodian status and
// self-check are the live /api96/* surface on msr4096.com and report
// productionReady:false. Shared app approval is deployed; the
// device-bound phone test and free review (DeepSeek/ChatGPT/GPU only, no paid audit) are still required
// before any production claim. The device and work surface is
// coder-tested and not claimed live.

export const API96_VERSION = "0.2.0";

export const CAPABILITIES = Object.freeze({
  health: "live",
  capabilities: "live",
  appApproval: "live-server-phone-test-pending",
  deviceRegister: "coder",
  ignition: "coder",
  workAssign: "coder",
  products: "live",
  productCapabilities: "live",
  freshApprovalCheck: "live",
  freshApprovalVerify: "live",
  sealedValidate: "live",
  custodianStatus: "live",
  custodianRecovery: "live-persistence-notice-not-wired",
  sealedDataSync: "designed",
  selfCheck: "live",
  webhooks: "proposed",
  developerKeys: "proposed",
});

const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,63}$/;
const DIGEST_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^[a-z0-9][a-z0-9._-]{1,63}$/;

export class Api96Error extends Error {
  constructor(code) {
    super("That did not confirm. Nothing was changed.");
    this.name = "Api96Error";
    this.code = code; // internal only, never shown to customers
  }
}

function cleanUsername(value) {
  const u = String(value || "").trim().toLowerCase().replace(/\s+/g, "");
  if (!USERNAME_RE.test(u)) throw new Api96Error("bad_username");
  return u;
}

function cleanId(value, code) {
  const v = String(value || "");
  if (!ID_RE.test(v)) throw new Api96Error(code);
  return v;
}

function cleanTarget(value) {
  const t = String(value || "item");
  if (!t || t.length > 128 || /[\s\u0000-\u001f]/.test(t)) {
    throw new Api96Error("bad_target");
  }
  return t;
}

export async function actionDigest(app, action, target, username) {
  const a = cleanId(app, "bad_app");
  const act = cleanId(action, "bad_action");
  const t = cleanTarget(target);
  const u = cleanUsername(username);
  const buf = await crypto.subtle.digest(
    "SHA-256", new TextEncoder().encode(`${a}|${act}|${t}|${u}`));
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function createApi96Client({
  baseUrl = "https://msr4096.com",
  fetchImpl = (...args) => fetch(...args),
} = {}) {
  const base = String(baseUrl || "").replace(/\/$/, "");
  if (!/^https:\/\//.test(base)) throw new Api96Error("bad_base_url");

  async function call(method, path, body) {
    let res;
    try {
      res = await fetchImpl(base + path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new Api96Error("unreachable");
    }
    let json = null;
    try { json = await res.json(); } catch { /* malformed = refuse */ }
    if (!res.ok || !json || typeof json !== "object") {
      throw new Api96Error("refused_" + res.status);
    }
    return json;
  }

  return Object.freeze({
    version: API96_VERSION,
    capabilities: CAPABILITIES,

    async api96Health() {
      const res = await call("GET", "/api96/health");
      if (res.ok !== true) throw new Api96Error("unhealthy");
      return res;
    },

    // Live capability list. productionReady is reported exactly as
    // the server states it; false stays false.
    async capabilities96() {
      const res = await call("GET", "/api96/capabilities");
      if (res.ok !== true || !Array.isArray(res.live)) {
        throw new Api96Error("bad_capabilities");
      }
      return res;
    },

    async approvalHealth() {
      const res = await call("GET", "/api/approval/health");
      if (res.ok !== true) throw new Api96Error("unhealthy");
      return res;
    },

    // Fresh approval for exactly one product + action + target.
    // gateToken comes from the device confirmation flow and is
    // single-use. The response must echo the exact binding, or the
    // approval is treated as refused.
    async requestAppApproval({ username, app, action, target, digest, gateToken } = {}) {
      const u = cleanUsername(username);
      const a = cleanId(app, "bad_app");
      const act = cleanId(action, "bad_action");
      const t = cleanTarget(target);
      const expected = await actionDigest(a, act, t, u);
      if (!DIGEST_RE.test(String(digest || "")) || digest !== expected) {
        throw new Api96Error("digest_mismatch");
      }
      if (typeof gateToken !== "string" || !gateToken) {
        throw new Api96Error("missing_gate_token");
      }
      const res = await call("POST", "/api/approval/app-approve", {
        username: u, app: a, action: act, target: t,
        digest: expected, gateToken,
      });
      if (res.approved !== true || res.app !== a || res.action !== act ||
          res.digest !== expected || res.approver !== u ||
          typeof res.approval_token !== "string" || !res.approval_token) {
        throw new Api96Error("approval_mismatch");
      }
      return res;
    },

    // 19-product catalog. Count and ids are checked; a short or
    // malformed catalog is refused, never guessed.
    async products96() {
      const res = await call("GET", "/api96/products");
      if (res.ok !== true || res.count !== 19 ||
          !Array.isArray(res.products) || res.products.length !== 19 ||
          res.products.some((p) => !p.id || !Array.isArray(p.actions))) {
        throw new Api96Error("bad_catalog");
      }
      return res;
    },

    async product96(product) {
      const id = cleanId(product, "bad_product");
      const res = await call("GET", "/api96/products/" + id);
      if (res.ok !== true || !res.product || res.product.id !== id) {
        throw new Api96Error("bad_product_echo");
      }
      return res.product;
    },

    async productActions96(product) {
      const id = cleanId(product, "bad_product");
      const res = await call("GET", "/api96/products/" + id + "/actions");
      if (res.ok !== true || res.product !== id ||
          !Array.isArray(res.actions) || res.count !== res.actions.length) {
        throw new Api96Error("bad_actions_echo");
      }
      return res;
    },

    // Contract check only: validates product/action/target/digest
    // binding. It must come back approved:false — a check that claims
    // approval is refused. No gate token is sent here.
    async freshApprovalCheck({ username, product, action, target } = {}) {
      const u = cleanUsername(username);
      const id = cleanId(product, "bad_product");
      const act = cleanId(action, "bad_action");
      const t = cleanTarget(target);
      const digest = await actionDigest(id, act, t, u);
      const res = await call("POST", "/api96/fresh-approval/check", {
        username: u, product: id, action: act, target: t, digest });
      if (res.ok !== true || res.approved !== false ||
          res.product !== id || res.action !== act || res.digest !== digest) {
        throw new Api96Error("check_mismatch");
      }
      return res;
    },

    // Product backend verifies a signed fresh-approval token; the
    // signing secret never leaves the approval Worker.
    async verifyFreshApproval({ token, product, action, digest, approver } = {}) {
      const id = cleanId(product, "bad_product");
      const act = cleanId(action, "bad_action");
      if (typeof token !== "string" || !token ||
          !DIGEST_RE.test(String(digest || ""))) {
        throw new Api96Error("bad_verify_input");
      }
      const res = await call("POST", "/api96/fresh-approval/verify", {
        token, product: id, action: act, digest,
        approver: cleanUsername(approver) });
      if (res.approved !== true || res.product !== id || res.action !== act) {
        throw new Api96Error("verify_mismatch");
      }
      return res;
    },

    // Sealed-envelope shape validation only. Nothing is stored and
    // the server cannot decrypt; both facts must be echoed.
    async sealedValidate({ product, envelope } = {}) {
      const id = cleanId(product, "bad_product");
      if (!envelope || typeof envelope !== "object" || Array.isArray(envelope)) {
        throw new Api96Error("bad_envelope");
      }
      const res = await call("POST", "/api96/sealed/validate",
        { product: id, envelope });
      if (res.ok !== true || res.product !== id || res.stored !== false ||
          res.decryptableByServer !== false) {
        throw new Api96Error("sealed_mismatch");
      }
      return res;
    },

    async custodianStatus96() {
      const res = await call("GET", "/api96/custodian/status");
      if (res.custodiansRequired !== 3 || res.threshold !== 2 ||
          res.soloRecovery !== false) {
        throw new Api96Error("bad_custodian_status");
      }
      return res;
    },

    async custodianRecoveryStatus96(id) {
      const rid = cleanTarget(id);
      return call("GET", "/api96/custodian/recovery/status?id=" +
        encodeURIComponent(rid));
    },

    // Self-check: endpoint/product/action counts and honest blockers.
    // productionReady is reported exactly as the server states it.
    async selfCheck96() {
      const res = await call("GET", "/api96/self-check");
      if (res.ok !== true || res.products !== 19 ||
          !Array.isArray(res.endpoints) || !Array.isArray(res.checks) ||
          typeof res.productionReady !== "boolean") {
        throw new Api96Error("bad_self_check");
      }
      return res;
    },

    // Device surface (coder-tested, not claimed live). The private
    // key never leaves the device; only the public key is sent.
    async registerDevice({ publicKeyJwk, label, idempotencyKey } = {}) {
      const x = publicKeyJwk && publicKeyJwk.x;
      const y = publicKeyJwk && publicKeyJwk.y;
      if (typeof x !== "string" || typeof y !== "string" || !x || !y) {
        throw new Api96Error("bad_public_key");
      }
      const body = { public_key_jwk: { x, y } };
      if (label !== undefined) body.label = String(label).slice(0, 60);
      if (idempotencyKey !== undefined) {
        body.idempotency_key = String(idempotencyKey);
      }
      const res = await call("POST", "/api96/device/register", body);
      if (res.ok !== true || !res.device_id || !res.challenge) {
        throw new Api96Error("register_refused");
      }
      return res;
    },

    async deviceChallenge(deviceId) {
      const res = await call("POST", "/api96/device/challenge", {
        device_id: String(deviceId || ""),
      });
      if (res.ok !== true || !res.challenge) {
        throw new Api96Error("challenge_refused");
      }
      return res;
    },

    async ignition({ deviceId, signature } = {}) {
      if (!deviceId || typeof signature !== "string" || !signature) {
        throw new Api96Error("bad_ignition");
      }
      const res = await call("POST", "/api96/ignition", {
        device_id: String(deviceId), signature,
      });
      if (res.ok !== true || res.ignition !== "on" || !res.session_token) {
        throw new Api96Error("ignition_refused");
      }
      return res;
    },

    // Protected work assignment. The nonce is single-use; work holds
    // references and digests only, never readable customer content.
    async assignWork({ deviceId, sessionToken, nonce, work } = {}) {
      if (!deviceId || !sessionToken ||
          typeof nonce !== "string" || nonce.length < 16 ||
          !work || typeof work !== "object" || Array.isArray(work)) {
        throw new Api96Error("bad_work");
      }
      const res = await call("POST", "/api96/work/assign", {
        device_id: String(deviceId), session_token: String(sessionToken),
        nonce, work,
      });
      if (res.ok !== true || !res.job_id || res.status !== "assigned") {
        throw new Api96Error("assign_refused");
      }
      return res;
    },

    async workStatus({ deviceId, sessionToken, jobId, status } = {}) {
      if (!deviceId || !sessionToken || !jobId || !status) {
        throw new Api96Error("bad_status");
      }
      const res = await call("POST", "/api96/work/status", {
        device_id: String(deviceId), session_token: String(sessionToken),
        job_id: String(jobId), status: String(status),
      });
      if (res.ok !== true) throw new Api96Error("status_refused");
      return res;
    },
  });
}
