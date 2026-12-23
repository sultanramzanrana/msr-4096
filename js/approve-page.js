"use strict";
// Same-origin APIs on msr4096.com. No secret is typed, stored, or sent.
// The gate proof lives only in this page's memory for one approval.
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
if (params.get("target")) $("target").value = params.get("target");
if (params.get("username")) $("username").value = params.get("username");
function setStatus(msg, isError) {
  $("status").textContent = msg;
  $("status").style.color = isError ? "#c0392b" : "#1e8449";
}
function b64urlToBytes(text) {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/") +
    "===".slice((text.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}
function bytesToB64url(bytes) {
  let s = ""; new Uint8Array(bytes).forEach((b) => s += String.fromCharCode(b));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function post(path, body) {
  const res = await fetch(path, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "request failed");
  return data;
}
function username() {
  // "Sultan Ramzan" -> "sultanramzan"; show the normalized value so the
  // same name is used for Add fingerprint and Approve.
  let value = $("username").value.trim().toLowerCase().replace(/\s+/g, "");
  if (value === "sultabramzan") value = "sultanramzan"; // known typo
  if (!/^[a-z0-9._@-]{3,64}$/.test(value)) {
    throw new Error("Username must be 3-64 letters, numbers, dot, dash or underscore (spaces are removed).");
  }
  $("username").value = value;
  return value;
}
function target() {
  // Fix common slips ("Hhttps://MSR4096.com") before any fingerprint
  // prompt, and show the exact normalized target that will be approved.
  const fixed = $("target").value.trim()
    .replace(/^h+ttps:\/\//i, "https://")
    .replace(/^https:\/([^/])/i, "https://$1");
  let url;
  try { url = new URL(fixed); } catch {
    throw new Error("Target must be an https address on your own sites, like https://msr4096.com/");
  }
  if (url.protocol !== "https:") {
    throw new Error("Target must start with https://");
  }
  $("target").value = url.href;
  return url.href;
}
$("register").onclick = async () => {
  try {
    if (!window.PublicKeyCredential) throw new Error("Passkeys are not available in this browser");
    const name = username();
    const opts = await post("/api/fingerprint/register/options", { username: name, action: "approve" });
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: b64urlToBytes(opts.challenge),
      rp: opts.rp,
      user: { id: b64urlToBytes(opts.user.id), name: opts.user.name,
        displayName: opts.user.displayName },
      pubKeyCredParams: opts.pubKeyCredParams,
      authenticatorSelection: opts.authenticatorSelection,
      attestation: opts.attestation, timeout: opts.timeout,
      excludeCredentials: (opts.excludeCredentials || []).map((c) => ({
        type: c.type, id: b64urlToBytes(c.id), transports: c.transports })),
    }});
    const result = await post("/api/fingerprint/register/verify", {
      username: name, action: "approve",
      attestationObjectB64: bytesToB64url(cred.response.attestationObject),
      clientDataJSONB64: bytesToB64url(cred.response.clientDataJSON),
    });
    setStatus(result.deviceBound
      ? "Fingerprint added. This passkey is bound to this device."
      : "Fingerprint added. This passkey is synced by your platform account; your fingerprint is still required for every approval. Now tap Approve with fingerprint.");
  } catch (e) { setStatus("Error: " + e.message, true); }
};
$("approve").onclick = async () => {
  try {
    if (!window.PublicKeyCredential) throw new Error("Passkeys are not available in this browser");
    const name = username();
    const exactTarget = target();
    const opts = await post("/api/fingerprint/auth/options", { username: name, action: "approve" });
    const assertion = await navigator.credentials.get({ publicKey: {
      challenge: b64urlToBytes(opts.challenge),
      rpId: opts.rpId, userVerification: "required", timeout: opts.timeout,
      allowCredentials: opts.allowCredentials.map((c) => ({
        type: c.type, id: b64urlToBytes(c.id), transports: c.transports })),
    }});
    const gate = await post("/api/fingerprint/auth/verify", {
      username: name, action: "approve",
      credentialIdB64: bytesToB64url(assertion.rawId),
      authenticatorDataB64: bytesToB64url(assertion.response.authenticatorData),
      clientDataJSONB64: bytesToB64url(assertion.response.clientDataJSON),
      signatureB64: bytesToB64url(assertion.response.signature),
    });
    const result = await post("/api/approval/approve", {
      product: "Security96", approval: "device+fingerprint",
      username: name, target: exactTarget, requested_by: name,
      reason: $("reason").value.trim() || "own-site security check",
      gateToken: gate.gateToken,
    });
    $("token").value = result.approval_token;
    $("tokenWrap").hidden = false;
    setStatus("Approved for " + result.target + ". Token expires in 5 minutes." +
      (result.deviceBound ? " Device-bound passkey." : " Synced passkey, fingerprint verified."));
  } catch (e) { setStatus("Error: " + e.message, true); }
};
