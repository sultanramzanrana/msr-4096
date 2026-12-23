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
  const value = $("username").value.trim().toLowerCase();
  if (!value) throw new Error("Enter your username first");
  return value;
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
      : "Fingerprint added, but this passkey is synced by your platform account. Approval needs a device-bound passkey.");
  } catch (e) { setStatus("Error: " + e.message, true); }
};
$("approve").onclick = async () => {
  try {
    if (!window.PublicKeyCredential) throw new Error("Passkeys are not available in this browser");
    const name = username();
    const target = $("target").value.trim();
    if (!target) throw new Error("Enter the exact target first");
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
      username: name, target, requested_by: name,
      reason: $("reason").value.trim() || "own-site security check",
      gateToken: gate.gateToken,
    });
    $("token").value = result.approval_token;
    $("tokenWrap").hidden = false;
    setStatus("Approved for " + result.target + ". Token expires in 5 minutes.");
  } catch (e) { setStatus("Error: " + e.message, true); }
};
