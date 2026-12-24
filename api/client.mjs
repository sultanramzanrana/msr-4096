// 96 API — public JavaScript client.
//
// One 96 login for every product. This client stores nothing, sends no
// customer content, and fails closed: refused, expired, offline or
// mismatched means nothing changes. Only opaque references and digests
// ever leave the device through this client.
//
// Honest status (checked 2026-12-24): shared app approval is deployed
// on msr4096.com; the device-bound phone test is still required before
// any production claim. Health and capabilities
// under /api96/* are live and report productionReady:false; the
// device and work surface is coder-tested and not claimed live.

export const API96_VERSION = "0.1.0";

export const CAPABILITIES = Object.freeze({
  health: "live",
  capabilities: "live",
  appApproval: "live-server-phone-test-pending",
  deviceRegister: "coder",
  ignition: "coder",
  workAssign: "coder",
  custodianRecovery: "designed",
  sealedDataSync: "designed",
  selfCheckAudit: "designed",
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
