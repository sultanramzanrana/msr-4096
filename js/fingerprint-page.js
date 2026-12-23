"use strict";
// Same-origin API on msr4096.com. No secret is typed, stored, or sent.
const API = "/api/fingerprint";
const $ = (id) => document.getElementById(id);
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
  const res = await fetch(API + path, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "request failed");
  return data;
}
function username() {
  const value = $("username").value.trim().toLowerCase().replace(/\s+/g, "");
  if (!/^[a-z0-9._@-]{3,64}$/.test(value)) {
    throw new Error("Username must be 3-64 letters, numbers, dot, dash or underscore (spaces are removed).");
  }
  $("username").value = value;
  return value;
}
$("register").onclick = async () => {
  try {
    if (!window.PublicKeyCredential) throw new Error("Passkeys are not available in this browser");
    const name = username();
    const opts = await post("/register/options", { username: name, action: "signin" });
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
    const result = await post("/register/verify", {
      username: name, action: "signin",
      attestationObjectB64: bytesToB64url(cred.response.attestationObject),
      clientDataJSONB64: bytesToB64url(cred.response.clientDataJSON),
    });
    setStatus(result.deviceBound
      ? "Fingerprint added. This passkey is bound to this device."
      : "Fingerprint added. Note: this passkey is synced by your platform account.");
  } catch (e) { setStatus("Error: " + e.message, true); }
};
$("signin").onclick = async () => {
  try {
    if (!window.PublicKeyCredential) throw new Error("Passkeys are not available in this browser");
    const name = username();
    const opts = await post("/auth/options", { username: name, action: "signin" });
    const assertion = await navigator.credentials.get({ publicKey: {
      challenge: b64urlToBytes(opts.challenge),
      rpId: opts.rpId, userVerification: "required", timeout: opts.timeout,
      allowCredentials: opts.allowCredentials.map((c) => ({
        type: c.type, id: b64urlToBytes(c.id), transports: c.transports })),
    }});
    const result = await post("/auth/verify", {
      username: name, action: "signin",
      credentialIdB64: bytesToB64url(assertion.rawId),
      authenticatorDataB64: bytesToB64url(assertion.response.authenticatorData),
      clientDataJSONB64: bytesToB64url(assertion.response.clientDataJSON),
      signatureB64: bytesToB64url(assertion.response.signature),
    });
    setStatus(result.verified ? "Fingerprint verified. Signed in." : "Not verified.", !result.verified);
  } catch (e) { setStatus("Error: " + e.message, true); }
};
