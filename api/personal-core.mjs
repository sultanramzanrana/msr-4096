// 96 Personal Core — public SDK for the single-person (Personal) tier.
//
// This is the public contract only. The protection core is private and
// is never described, included or implied here. This client stores
// nothing, sends no customer content, and fails closed: refused,
// expired, offline or mismatched means nothing changes.
//
// Honest status (2026-12-26): health, capabilities, 19-product
// catalog, per-product actions, fresh-approval check/verify, sealed
// validation, custodian status/recovery persistence and self-check
// are live on msr4096.com and report productionReady:false (custodian
// sealed notices queued in code, delivery channel not wired). The device-bound phone test and an
// free review (DeepSeek/ChatGPT/GPU only, no paid audit) are still required before any production claim.
// Local custodian/recovery builders below remain contract validators.

import { createApi96Client, actionDigest, Api96Error } from "./client.mjs";

export const PERSONAL_CORE_VERSION = "0.2.0";
export const TIER = Object.freeze({
  id: "personal", label: "Personal", price: "FREE",
  people: 1, login: "one-96-login",
  note: "One person, one 96 login for every product. No per-product signup or password.",
});

// All 19 products, from the public registry snapshot 2026-12-25 (Radio96 added).
// frontend/backend status is honest: planned/none is stated, never guessed.
export const PRODUCTS = Object.freeze([
  {
    "id": "noor-agent-96",
    "label": "Noor Agent 96",
    "ecosystem": "education",
    "frontendStatus": "live",
    "frontend": "https://noor.msr4096.com/",
    "backendStatus": "planned",
    "auth": "parent-one-login",
    "customerData": "sealed-only",
    "exampleAction": "send"
  },
  {
    "id": "firststep96",
    "label": "FirstStep96",
    "ecosystem": "education",
    "frontendStatus": "live",
    "frontend": "https://firststep.msr4096.com/",
    "backendStatus": "none",
    "auth": "none-child-surface",
    "customerData": "sealed-or-none",
    "exampleAction": "export"
  },
  {
    "id": "ai-teacher-96",
    "label": "AI Teacher 96",
    "ecosystem": "education",
    "frontendStatus": "live",
    "frontend": "https://beast-mode-96.github.io/ai-teacher-96-website/",
    "backendStatus": "planned",
    "auth": "parent-one-login",
    "customerData": "sealed-only",
    "exampleAction": "export-data"
  },
  {
    "id": "urdu-voice-96",
    "label": "Urdu Voice 96",
    "ecosystem": "education",
    "frontendStatus": "live",
    "frontend": "https://urdu-voice-96.sultanramzanrana.workers.dev/",
    "backendStatus": "planned",
    "auth": "parent-one-login",
    "customerData": "consent-hash-only",
    "exampleAction": "revoke-voice"
  },
  {
    "id": "clone-voice-96",
    "label": "Clone Voice 96",
    "ecosystem": "education",
    "frontendStatus": "none",
    "frontend": null,
    "backendStatus": "planned",
    "auth": "parent-one-login",
    "customerData": "consent-hash-only",
    "exampleAction": "revoke-voice"
  },
  {
    "id": "msr-4096",
    "label": "MSR 4096",
    "ecosystem": "security",
    "frontendStatus": "live",
    "frontend": "https://msr4096.com/",
    "backendStatus": "live",
    "auth": "one-login",
    "customerData": "sealed-only",
    "exampleAction": "revoke-device"
  },
  {
    "id": "security96",
    "label": "Security96",
    "ecosystem": "security",
    "frontendStatus": "live",
    "frontend": "https://sultanramzanrana.github.io/security96-website/",
    "backendStatus": "planned",
    "auth": "one-login",
    "customerData": "sealed-only",
    "exampleAction": "export-report"
  },
  {
    "id": "photo-vault-96",
    "label": "Photo Vault 96",
    "ecosystem": "security",
    "frontendStatus": "live",
    "frontend": "https://sultanramzanrana.github.io/photo-vault-96-website/",
    "backendStatus": "planned",
    "auth": "one-login",
    "customerData": "sealed-only",
    "exampleAction": "delete"
  },
  {
    "id": "digital-vault-96",
    "label": "96 Digital Vault",
    "ecosystem": "security",
    "frontendStatus": "device-only",
    "frontend": null,
    "backendStatus": "none",
    "auth": "one-login",
    "customerData": "sealed-or-none",
    "exampleAction": "reveal"
  },
  {
    "id": "distribution-96",
    "label": "96 Distribution",
    "ecosystem": "security",
    "frontendStatus": "planned",
    "frontend": null,
    "backendStatus": "planned",
    "auth": "one-login",
    "customerData": "sealed-only",
    "exampleAction": "replace-custodian"
  },
  {
    "id": "vpn-96",
    "label": "VPN 96",
    "ecosystem": "security",
    "frontendStatus": "planned",
    "frontend": null,
    "backendStatus": "none",
    "auth": "one-login",
    "customerData": "sealed-or-none",
    "exampleAction": "delete-account"
  },
  {
    "id": "simple-96",
    "label": "Simple 96",
    "ecosystem": "security",
    "frontendStatus": "live",
    "frontend": "https://beast-mode-96.github.io/simple-96-website/",
    "backendStatus": "live-origin-unrecorded",
    "auth": "one-login",
    "customerData": "sealed-only",
    "exampleAction": "delete-account"
  },
  {
    "id": "meeting-notes-96",
    "label": "Meeting Notes 96",
    "ecosystem": "security",
    "frontendStatus": "live",
    "frontend": "https://sultanramzanrana.github.io/meeting-notes-96-website/",
    "backendStatus": "planned",
    "auth": "one-login",
    "customerData": "sealed-only",
    "exampleAction": "share"
  },
  {
    "id": "floating-meter96",
    "label": "Floating Meter96",
    "ecosystem": "expansion",
    "frontendStatus": "planned",
    "frontend": null,
    "backendStatus": "none",
    "auth": "product-accounts-96-protected",
    "customerData": "sealed-or-none",
    "exampleAction": "sync-on"
  },
  {
    "id": "dropoo",
    "label": "Dropoo",
    "ecosystem": "expansion",
    "frontendStatus": "live",
    "frontend": "https://sultanramzanrana.github.io/dropoo-website/",
    "backendStatus": "live-origin-unrecorded",
    "auth": "product-accounts-96-protected",
    "customerData": "sealed-with-named-exception",
    "exampleAction": "payout"
  },
  {
    "id": "ott-96",
    "label": "OTT 96",
    "ecosystem": "expansion",
    "frontendStatus": "live",
    "frontend": "https://beast-mode-96.github.io/msr-ott-website/",
    "backendStatus": "none",
    "auth": "product-accounts-96-protected",
    "customerData": "sealed-or-none",
    "exampleAction": "publish"
  },
  {
    "id": "crosspost96",
    "label": "CrossPost96",
    "ecosystem": "expansion",
    "frontendStatus": "live",
    "frontend": "https://crosspost96.msr4096.com/",
    "backendStatus": "live",
    "auth": "platform-connections",
    "customerData": "sealed-with-named-exception",
    "exampleAction": "disconnect"
  },
  {
    "id": "aman-majlis",
    "label": "Aman Majlis",
    "ecosystem": "expansion",
    "frontendStatus": "live",
    "frontend": "https://mena-social-site.sultanramzanrana.workers.dev/",
    "backendStatus": "live",
    "auth": "product-accounts-96-protected",
    "customerData": "sealed-only",
    "exampleAction": "moderate"
  },
  {
    "id": "radio96",
    "label": "Radio96",
    "ecosystem": "expansion",
    "frontendStatus": "live",
    "frontend": "https://beast-mode-96.github.io/radio96-website/",
    "backendStatus": "planned",
    "auth": "product-accounts-96-protected",
    "customerData": "sealed-only",
    "exampleAction": "go-live"
  }
].map((p) => Object.freeze(p)));
export const PRODUCT_IDS = Object.freeze(PRODUCTS.map((p) => p.id));

// Fresh-approval actions per product — mirror of the server allowlist.
// An action outside this list is refused locally, before any gate
// proof is sent. Server remains the authority.
export const PRODUCT_ACTIONS = Object.freeze({
  "noor-agent-96": Object.freeze(["send", "pay", "delete", "login"]),
  "firststep96": Object.freeze(["export", "delete", "sync-on"]),
  "ai-teacher-96": Object.freeze(["export-data", "delete-account", "delete-child", "enrol-voice"]),
  "urdu-voice-96": Object.freeze(["enrol-voice", "revoke-voice", "delete-voice", "export"]),
  "clone-voice-96": Object.freeze(["enrol-voice", "revoke-voice", "delete-voice", "export"]),
  "msr-4096": Object.freeze(["delete-account", "recovery", "add-device", "revoke-device"]),
  "security96": Object.freeze(["run-deep-check", "export-report"]),
  "photo-vault-96": Object.freeze(["delete", "download", "export", "share", "recovery", "bulk-delete", "approval-off", "import"]),
  "digital-vault-96": Object.freeze(["reveal", "export", "delete", "recovery"]),
  "distribution-96": Object.freeze(["approve", "recovery", "replace-custodian"]),
  "vpn-96": Object.freeze(["delete-account", "export"]),
  "simple-96": Object.freeze(["delete-account", "export", "recovery"]),
  "meeting-notes-96": Object.freeze(["share", "export", "delete"]),
  "floating-meter96": Object.freeze(["sync-on", "export", "delete-account"]),
  "dropoo": Object.freeze(["payment", "payout", "rates", "tax", "vendor-status", "manager-grant", "refund", "cash-drop", "staff-scope", "migration"]),
  "ott-96": Object.freeze(["publish", "delete-account", "export"]),
  "crosspost96": Object.freeze(["disconnect", "delete-account", "export"]),
  "aman-majlis": Object.freeze(["moderate", "delete-account", "export"]),
  "radio96": Object.freeze(["go-live", "delete-account", "export"])
});

export function productById(id) {
  const p = PRODUCTS.find((x) => x.id === id);
  if (!p) throw new Api96Error("unknown_product");
  return p;
}

const B64URL_RE = /^[A-Za-z0-9_-]+$/;
const HEX64_RE = /^[0-9a-f]{64}$/;
const REF_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{1,127}$/;
// Fields that must never appear in anything sent through this SDK.
const FORBIDDEN = ["plaintext","content","photo","file","voice","message",
  "password","passphrase","private_key","privateKey","share","shares",
  "key","secret","token_value","filename","title","email","phone"];
export const SIZE_BUCKETS = Object.freeze([1024,4096,16384,65536,262144]);
export const SUITES = Object.freeze(["96-SYM-1","96-SIG-H1","96-KEM-H1","96-AUTH-H1"]);

function refuseForbidden(obj) {
  for (const k of Object.keys(obj || {})) {
    if (FORBIDDEN.includes(k)) throw new Api96Error("forbidden_field_" + k);
  }
}

// Validate a sealed-record envelope before it is stored or synced.
// The record was sealed on the customer device; servers and databases
// only ever hold this envelope: ciphertext, a wrapped key, public
// metadata and an opaque reference. Anything readable is refused.
export function validateSealedEnvelope(env) {
  if (!env || typeof env !== "object" || Array.isArray(env)) {
    throw new Api96Error("bad_envelope");
  }
  refuseForbidden(env);
  productById(env.product);
  if (env.version !== 1) throw new Api96Error("bad_envelope_version");
  if (!REF_RE.test(String(env.ref || ""))) throw new Api96Error("bad_ref");
  if (!SUITES.includes(env.suite_id)) throw new Api96Error("bad_suite");
  for (const f of ["ciphertext","wrapped_key","nonce"]) {
    if (typeof env[f] !== "string" || !B64URL_RE.test(env[f]) || env[f].length < 16) {
      throw new Api96Error("bad_" + f);
    }
  }
  if (!SIZE_BUCKETS.includes(env.size_bucket)) throw new Api96Error("bad_size_bucket");
  if (!Number.isInteger(env.epoch) || env.epoch < 1) throw new Api96Error("bad_epoch");
  if (env.digest !== undefined && !HEX64_RE.test(String(env.digest))) {
    throw new Api96Error("bad_digest");
  }
  return Object.freeze({ ok: true, product: env.product, ref: env.ref,
    suite_id: env.suite_id, size_bucket: env.size_bucket, epoch: env.epoch });
}

// Custodian contract (designed, not a live endpoint): the owner picks
// exactly three custodians; any two plus the server, proof, a waiting
// period of at least 30 days, holder notification and a veto chance
// are required for recovery. No single custodian can recover alone.
// Custodian passphrases are never stored by us and never sent here.
export function custodianStatus({ custodians } = {}) {
  if (!Array.isArray(custodians) || custodians.length !== 3) {
    throw new Api96Error("need_three_custodians");
  }
  const ids = custodians.map((c) => String((c && c.id) || ""));
  if (ids.some((i) => !REF_RE.test(i)) || new Set(ids).size !== 3) {
    throw new Api96Error("bad_custodians");
  }
  for (const c of custodians) refuseForbidden(c);
  return Object.freeze({ status: "designed", enrolled: 3, required: 2,
    serverAlsoRequired: true, waitingDaysMinimum: 30,
    holderNotification: true, veto: true, singleCustodianCanRecover: false,
    custodians: Object.freeze(ids.map((id) => Object.freeze({ id, enrolled: true }))) });
}

export function recoveryRequest({ username, product, custodians, proofHash, waitingDays = 30 } = {}) {
  productById(product);
  const status = custodianStatus({ custodians });
  if (!HEX64_RE.test(String(proofHash || ""))) throw new Api96Error("bad_proof_hash");
  if (!Number.isInteger(waitingDays) || waitingDays < 30) {
    throw new Api96Error("waiting_too_short");
  }
  const u = String(username || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(u)) throw new Api96Error("bad_username");
  // Contract only: proof documents, passphrases and shares never travel.
  return Object.freeze({ status: "designed-not-live", username: u, product,
    custodianIds: status.custodians.map((c) => c.id), approvalsRequired: 2,
    serverAlsoRequired: true, proofHash, waitingDays,
    holderNotification: true, veto: true, shortenable: false });
}

export function createPersonalCore({ product, username, baseUrl, fetchImpl } = {}) {
  const p = productById(product);
  const u = String(username || "").trim().toLowerCase().replace(/\s+/g, "");
  if (!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(u)) throw new Api96Error("bad_username");
  const api = createApi96Client({ baseUrl, fetchImpl });
  return Object.freeze({
    tier: TIER, product: p, username: u, version: PERSONAL_CORE_VERSION,
    // One login: the product never creates its own signup/password.
    oneLogin: Object.freeze({ mode: p.auth, username: u, product: p.id,
      perProductPassword: false,
      words: "One 96 login for every app." }),
    health: () => api.api96Health(),
    capabilities: () => api.capabilities96(),
    catalog: () => api.products96(),
    catalogEntry: () => api.product96(p.id),
    actions: () => api.productActions96(p.id),
    allowedActions: PRODUCT_ACTIONS[p.id],
    freshApprovalCheck: ({ action, target } = {}) => {
      if (!PRODUCT_ACTIONS[p.id].includes(action)) {
        throw new Api96Error("action_not_allowed_for_product");
      }
      return api.freshApprovalCheck(
        { username: u, product: p.id, action, target });
    },
    verifyFreshApproval: ({ token, action, digest } = {}) =>
      api.verifyFreshApproval(
        { token, product: p.id, action, digest, approver: u }),
    sealedValidate: (envelope) =>
      api.sealedValidate({ product: p.id, envelope }),
    custodianStatusLive: () => api.custodianStatus96(),
    custodianRecoveryStatus: (id) => api.custodianRecoveryStatus96(id),
    // Fresh approval bound to this exact product + action + target.
    async freshApproval({ action, target, gateToken } = {}) {
      if (!PRODUCT_ACTIONS[p.id].includes(action)) {
        throw new Api96Error("action_not_allowed_for_product");
      }
      const digest = await actionDigest(p.id, action, target, u);
      return api.requestAppApproval({
        username: u, app: p.id, action, target, digest, gateToken });
    },
    validateSealedEnvelope: (env) =>
      validateSealedEnvelope({ ...env, product: p.id }),
    custodianStatus, recoveryRequest: (args) =>
      recoveryRequest({ ...args, username: u, product: p.id }),
    // Customer self-check: live health + capabilities, honestly read.
    async selfCheck() {
      const [health, caps, check] = await Promise.all([
        api.api96Health(), api.capabilities96(), api.selfCheck96()]);
      if (health.ok !== true || caps.ok !== true || check.ok !== true) {
        throw new Api96Error("unhealthy");
      }
      return Object.freeze({ ok: true, product: p.id, tier: "personal",
        products: check.products, actions: check.actions,
        endpoints: check.endpoints, checks: check.checks,
        blockers: check.blockers || [],
        live: caps.live || [], designed: caps.designed || [],
        proposed: caps.proposed || [],
        productionReady: check.productionReady === true &&
          caps.productionReady === true,
        words: check.productionReady === true
          ? "Your 96 protection is on."
          : "Your 96 protection is on. Final checks are still running." });
    },
  });
}
