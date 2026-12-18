"use strict";
const STORAGE_KEY = "msr4096Customer";
const SESSION_KEY = "msr4096Session";
const DEVICE_KEY = "msr4096DeviceSecret";
const API = "https://msr-4096.sultanramzanrana.workers.dev";
let mode = "first";
let deviceId = "";
let credentialId = "";

const statusBox = el("status");
const out = el("out");
const goButton = el("go");
const deviceButton = el("confirmDevice");
const fingerprintButton = el("confirmFingerprint"); const nfcButton = el("confirmNfc"); let nfcId = localStorage.getItem("msr4096NfcId") || ""; let selectedPair = localStorage.getItem("msr4096SelectedPair") || ""; if (nfcId) { nfcButton.textContent = "✅ NFC card added"; nfcButton.classList.add("done"); }
const emailInput = el("email");
const codeInput = el("code"); const signupParams = new URLSearchParams(location.search); if (signupParams.get("identifier")) emailInput.value = signupParams.get("identifier"); if (signupParams.get("first") === "1") { mode = "first"; setTimeout(() => showStatus("First login: add this device, add an NFC card if you have one, confirm your fingerprint, enter your one-time code, then sign in to open your dashboard.", true), 0); }

function readCustomer() {
  try {
    const customer = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return customer && typeof customer === "object" ? customer : null;
  } catch (error) {
    return null;
  }
}
let forceNewDevice = false; let forceNewFingerprint = false; let recoveryRequired = false; function normPhone(v) { return String(v || "").replace(/\D/g, "").replace(/^00/, ""); } function isPhoneId(v) { return /^[+()\-.\s\d]+$/.test(v) && normPhone(v).length >= 7; } function identityOf(v) { const id = String(v || "").trim(); const saved = readCustomer(); let email = ""; let phone = ""; let username = ""; if (id.includes("@")) email = id.toLowerCase(); else if (isPhoneId(id)) phone = id; else username = id; const matches = saved && saved.email && ((email && saved.email.toLowerCase() === email) || (phone && saved.phone && normPhone(saved.phone) === normPhone(phone)) || (username && saved.username && String(saved.username).toLowerCase() === username.toLowerCase())); if (matches) email = saved.email.toLowerCase(); return { identifier: id, email: email || id.toLowerCase(), phone: phone || (matches ? saved.phone || "" : ""), username: username || (matches ? saved.username || "" : ""), saved: matches ? saved : null }; } function savedForId(v) { return identityOf(v).saved; } function codeOf(d) { d = d || {}; const c = d.customer || {}; return d.code || d.oneTimeCode || d.one_time_code || d.verificationCode || d.verification_code || d.loginCode || d.login_code || d.accessCode || d.access_code || d.otp || c.code || c.oneTimeCode || c.one_time_code || c.verification_code || ""; } function isDeviceLimit(msg) { return /device|fingerprint/i.test(String(msg || "")) && /limit|maximum|max|already|another|mismatch|not match|too many|replace/i.test(String(msg || "")); } function showRecovery(msg){if(mode==="first"){out.textContent=(msg||"First login could not be completed.")+" Please check your one-time code, device, and fingerprint, then try first login again. Recovery is only for a lost device or fingerprint.";out.style.display="block";showStatus("First login not completed. Please try again.",false);return;}return showRecoveryBox(msg);} function showRecoveryBox(msg) { recoveryRequired = true; forceNewDevice = true; forceNewFingerprint = true; deviceId = ""; credentialId = ""; deviceButton?.classList.remove("done"); fingerprintButton?.classList.remove("done"); deviceButton.textContent = "📱 Add this device (replacement)"; fingerprintButton.textContent = "👆 Add fingerprint (replacement)"; el("recovery")?.classList.remove("hidden"); refresh(); if (msg) showStatus(msg + " Enter your recovery phrase, confirm the new device and fingerprint above, then recover to replace them.", false); el("recoveryPhrase").focus(); } function savedFor(email) {
  const customer = readCustomer();
  return customer && customer.email &&
    customer.email.toLowerCase() === email.toLowerCase() ? customer : null;
}
function showStatus(message, ok) {
  statusBox.style.display = "block";
  statusBox.textContent = message;
  statusBox?.classList.toggle("ok", !!ok);
}
function refresh() {
  const pairReady = Boolean(deviceId); const ready = Boolean(credentialId && pairReady);
  goButton.disabled = !ready;
  goButton.textContent = ready
    ? "Sign in and open my dashboard"
    : "Add device and fingerprint first";
  if (ready) showStatus("✅ Device and fingerprint confirmed. Now sign in below.", true);
}
function resetConfirmed(message) {
  deviceId = "";
  credentialId = "";
  deviceButton?.classList.remove("done");
  deviceButton.textContent = "📱 Add this device";
  fingerprintButton?.classList.remove("done");
  fingerprintButton.textContent = "👆 Add fingerprint";
  refresh();
  if (message) showStatus(message, false);
}
function setMode(nextMode) {
  mode = nextMode;
  el("modeFirst")?.classList.toggle("active", mode === "first");
  el("modeReturning")?.classList.toggle("active", mode === "returning");
  el("codeField")?.classList.toggle("hidden", mode !== "first");
  el("intro").textContent = mode === "first"
    ? "Use the one-time code from your dashboard for this first sign in. It will not work again after this."
    : "No code is needed now. Sign in with the device and fingerprint you added at signup.";
  resetConfirmed("");
}
el("modeFirst").onclick = () => setMode("first");
el("modeReturning").onclick = () => setMode("returning");
emailInput.addEventListener("input", () => {
  if (deviceId || credentialId) {
    resetConfirmed("Email changed. Please confirm this device and your fingerprint again.");
  }
});

function randomBytes(length) {
  return crypto.getRandomValues(new Uint8Array(length));
}
function bytesToBase64Url(bytes) {
  let binary = "";
  bytes.forEach((b) => { binary += String.fromCharCode(b); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function base64UrlToBytes(text) {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/") +
    "=".repeat((4 - text.length % 4) % 4);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
async function hashText(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return bytesToBase64Url(new Uint8Array(digest));
}

nfcButton.onclick = async () => { if (nfcId) { selectedPair = "nfc"; localStorage.setItem("msr4096SelectedPair", selectedPair); nfcButton.textContent = "✅ NFC pair selected"; nfcButton.classList.add("done"); showStatus("✅ NFC pair selected. Confirm your fingerprint — fingerprint is mandatory.", true); refresh(); return; } if (!("NDEFReader" in window)) { showStatus("NFC is not supported on this browser or device. Select the device pair instead — fingerprint is mandatory."); return; } try { const reader = new NDEFReader(); await reader.scan(); showStatus("Tap your NFC card to this device...", true); reader.onreading = event => { nfcId = event.serialNumber || nfcId; if (nfcId) { localStorage.setItem("msr4096NfcId", nfcId); selectedPair = "nfc"; localStorage.setItem("msr4096SelectedPair", selectedPair); } nfcButton.textContent = "✅ NFC pair selected"; nfcButton.classList.add("done"); showStatus("✅ NFC card added and pair selected. Now confirm your fingerprint — fingerprint is mandatory.", true); refresh(); }; reader.onreadingerror = () => showStatus("NFC card could not be read. Try again or select the device pair — fingerprint is mandatory."); } catch (e) { showStatus("NFC could not start: " + e.message + " Select the device pair instead — fingerprint is mandatory."); } }; deviceButton.onclick = async () => {
  const identity = identityOf(emailInput.value); const email = identity.email || identity.identifier;
  if (!email) {
    showStatus("Enter your email, phone number, or username first, then confirm this device.", false);
    return;
  }
  try {
    let secret = forceNewDevice ? "" : localStorage.getItem(DEVICE_KEY);
    if (!secret) {
      if (mode === "returning" && !forceNewDevice) { forceNewDevice = true; }
      secret = bytesToBase64Url(randomBytes(32));
      localStorage.setItem(DEVICE_KEY, secret);
    }
    const currentDeviceId = await hashText(secret);
    const saved = savedForId(email);
    if (saved && saved.deviceId && saved.deviceId !== currentDeviceId && !forceNewDevice) {
      showRecovery("This is not the device added for this account.");
      return;
    }
    deviceId = currentDeviceId;
    deviceButton?.classList.add("done");
    selectedPair = "device"; localStorage.setItem("msr4096SelectedPair", selectedPair); deviceButton.textContent = "✅ Device pair selected";
    showStatus("✅ This device is confirmed. Now confirm your fingerprint.", true);
    refresh();
  } catch (error) {
    showStatus("Device confirmation failed: " + error.message, false);
  }
};

fingerprintButton.onclick = async () => {
  const identity = identityOf(emailInput.value); const email = identity.email || identity.identifier;
  if (!email) {
    showStatus("Enter your email, phone number, or username first, then add or confirm your fingerprint.", false);
    return;
  }
  if (!window.PublicKeyCredential || !navigator.credentials) {
    showStatus("Fingerprint is not available in this browser. Open this page on your added device.", false);
    return;
  }
  const saved = savedForId(email);
  try {
    showStatus("Touch your fingerprint sensor or confirm with Face ID / screen lock...", false);
    let credential;
    if (saved && saved.credentialId && !forceNewFingerprint) {
      credential = await navigator.credentials.get({
        publicKey: {
          challenge: randomBytes(32),
          rpId: location.hostname,
          allowCredentials: [{
            type:'public-key',transports:['internal'],id: base64UrlToBytes(saved.credentialId),
            transports: ["internal"]
          }],
          userVerification: "required",
          timeout: 60000
        }
      });
    } else if (false) {
      showStatus("No fingerprint is added for this account on this device. Use your added device, or use your one-time code for a first sign in.", false);
      return;
    } else {
      if (mode === "returning" && !(saved && saved.credentialId)) { forceNewFingerprint = true; el("codeField")?.classList.remove("hidden"); el("modeFirst")?.classList.add("active"); el("modeReturning")?.classList.remove("active"); goButton.textContent = "Sign In"; showStatus("No fingerprint was added for this account yet. Adding it now — enter your one-time code and sign in once, then returning sign-in will work.", true); } credential = await navigator.credentials.create({
        publicKey: {
          challenge: randomBytes(32),
          rp: {name: "MSR 4096", id: location.hostname},
          user: {id: randomBytes(16), name: email, displayName: email},
          pubKeyCredParams: [
            {type: "public-key", alg: -7},
            {type: "public-key", alg: -257}
          ],
          authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},
          timeout: 60000,
          attestation: "none"
        }
      });
    }
    if (!credential) throw new Error("No fingerprint was returned.");
    credentialId = credential.id || bytesToBase64Url(new Uint8Array(credential.rawId));
    if (mode !== "first" && saved && saved.credentialId && saved.credentialId !== credentialId && !forceNewFingerprint) {
      credentialId = "";
      showRecovery("This fingerprint is not the fingerprint added for this account.");
      return;
    }
    fingerprintButton?.classList.add("done");
    fingerprintButton.textContent = "✅ Fingerprint confirmed";
    showStatus("✅ Fingerprint confirmed. Now confirm this device if you have not confirmed it yet.", true);
    refresh();
  } catch (error) {
    showStatus("Fingerprint confirmation did not complete: " + error.message + " Please try again.", false);
  }
};

function finishSignIn(email, data, usedCode) {
  const saved = savedForId(emailInput.value) || savedFor(email) || {};
  const now = new Date().toISOString();
  const customer = Object.assign({}, saved, {
    name: data.name || saved.name || "",
    email: data.email || (String(email).includes("@") ? email : ""), identifier: data.identifier || email, username: data.username || (String(email).includes("@") ? "" : email),
    plan: data.tier || data.plan || saved.plan || "free",
    tier: data.tier || data.plan || saved.tier || saved.plan || "free",
    recoveryPhrase: data.recovery_phrase || data.recoveryPhrase || saved.recoveryPhrase || "",
    deviceId: deviceId || saved.deviceId || "", phone: data.phone || (data.customer && data.customer.phone) || saved.phone || identityOf(emailInput.value).phone, username: data.username || (data.customer && data.customer.username) || saved.username || identityOf(emailInput.value).username, code: codeOf(data) || saved.code || "",
    credentialId: credentialId || saved.credentialId || "",
    verificationMethod: "fingerprint+" + selectedPair, selectedPair, pair: selectedPair, returning: mode === "returning", firstLoginComplete: mode === "returning", oneTimeCodeUsed: mode === "returning",
    signedInAt: now
  });
  if (usedCode || mode === "returning") {
    customer.oneTimeCodeUsed = true;
    customer.oneTimeCodeUsedAt = now;
    customer.code = codeOf(data) || customer.code || "";
  }
  if (!customer.signedUpAt) customer.signedUpAt = now;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(customer));
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({
    email: customer.email, signedInAt: now,
    method: usedCode ? "one-time-code+device+fingerprint" : "device+fingerprint"
  }));
  out.textContent = "Welcome back" + (customer.name ? ", " + customer.name : "") +
    ". Opening your dashboard...";
  location.href = "dashboard.html?v=20261218t";
}

async function postWithFallback(paths, options) { let last = null; for (const path of paths) { try { const r = await fetch(API + path, options); if (r.status !== 404 && r.status !== 405 && r.status !== 501) return r; last = r; } catch (e) { last = e; } } if (last && last.status) return last; throw last || new Error("Could not reach the sign-in service."); } el("showRecovery").addEventListener("click", () => { showRecovery("Account recovery is open below."); const recoveryBox = el("recovery"); recoveryBox?.classList.remove("hidden"); recoveryBox.style.display = "block"; el("showRecovery").setAttribute("aria-expanded", "true"); recoveryBox.scrollIntoView({ behavior: "smooth", block: "start" }); setTimeout(() => el("recoveryPhrase").focus({ preventScroll: true }), 350); }); el("recover").onclick = async () => { const identity = identityOf(emailInput.value); const phrase = el("recoveryPhrase").value.trim(); if (!identity.identifier) { showStatus("Enter your email, phone number, or username first.", false); return; } if (!phrase) { showStatus("Enter your recovery phrase.", false); return; } if (!credentialId || !deviceId) { showStatus("Confirm the new device and add the new fingerprint in Step 2 first, then recover.", false); return; } try { showStatus("Recovering account and replacing device + fingerprint...", true); const response = await postWithFallback(["/recover"], { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: identity.email, identifier: identity.identifier, phone: identity.phone, username: identity.username, recoveryPhrase: phrase, recovery_phrase: phrase, phrase: phrase, deviceId: deviceId, device_id: deviceId, deviceId: deviceId, credentialId: credentialId, identifier: identityOf(emailInput.value).identifier, phone: identityOf(emailInput.value).phone, username: identityOf(emailInput.value).username, replaceDevice: recoveryRequired, replaceFingerprint: recoveryRequired, credentialId: credentialId, credential_id: credentialId, fingerprint: credentialId, fingerprint_id: credentialId, code: codeInput.value.trim() || (savedForId(emailInput.value) && savedForId(emailInput.value).code) || "", replaceDevice: true, replaceFingerprint: true, replace_device: true, replace_fingerprint: true, newDeviceId: deviceId, new_device_id: deviceId, newFingerprint: credentialId, new_fingerprint: credentialId, newCredentialId: credentialId, new_credential_id: credentialId }) }); const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || data.message || "Recovery failed. Check your recovery phrase."); recoveryRequired = false; forceNewDevice = false; forceNewFingerprint = false; finishSignIn(identity.email, data, false); } catch (e) { showStatus(e.message || "Recovery failed.", false); } }; goButton.onclick = async () => {
  const identity = identityOf(emailInput.value); const email = identity.email || identity.identifier;
  const code = codeInput.value.trim();
  out.style.display = "block";
  if (!email) {
    out.textContent = "Please enter your email, phone number, or username.";
    return;
  }
  if (!credentialId || !deviceId) {
    out.textContent = "Confirm this device and your fingerprint first.";
    return;
  }
  const saved = savedForId(email);
  if (mode === "first") {
    if (!code) {
      mode = "returning";
    }
    if (saved && saved.oneTimeCodeUsed) { mode = "returning"; }
  } const addingNewDevice = !saved || saved.deviceId !== deviceId || saved.credentialId !== credentialId; if (addingNewDevice && mode === "returning") { out.textContent = "Adding this device and fingerprint to your account. If they are not accepted, use your recovery phrase to replace the old device and fingerprint."; }

  goButton.disabled = true;
  out.textContent = "Signing you in...";
  try {
    if (mode === "first") {
      const res = await postWithFallback(["/redeem", "/login", "/verify"], {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ email, username: identity.username, phone: identity.phone, code, one_time_code: code, oneTimeCode: code, addDevice: true, add_device: true, addFingerprint: true, add_fingerprint: true, nfc: nfcId, nfc_id: nfcId, nfcId, addNfc: Boolean(nfcId), add_nfc: Boolean(nfcId),
          device_id: deviceId, deviceId: deviceId, credentialId: credentialId, identifier: identityOf(emailInput.value).identifier, phone: identityOf(emailInput.value).phone, username: identityOf(emailInput.value).username, replaceDevice: recoveryRequired, replaceFingerprint: recoveryRequired,
          credential_id: credentialId, fingerprint: credentialId, fingerprint_id: credentialId, code: codeInput.value.trim() || (savedForId(emailInput.value) && savedForId(emailInput.value).code) || "",
          verificationMethod: "fingerprint+" + selectedPair, selectedPair, pair: selectedPair, returning: mode === "returning", firstLoginComplete: mode === "returning", oneTimeCodeUsed: mode === "returning",
          verificationProof: credentialId,
          verifiedAt: new Date().toISOString()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.verified === false) {
        { const msg = data.error || data.message || "Sign in failed. Check your email, phone, username, and one-time code."; if (/redeem|one-time/i.test(msg) && mode === "returning") { finishSignIn(email, {}, false); return; } if (isDeviceLimit(msg)) { showRecovery(msg); return; } throw new Error(msg); }
      }
      finishSignIn(email, data, true);
      return;
    }

    // Returning sign in: the added device secret and fingerprint have both
    // been confirmed above. Ask the server too when it supports this route.
    let data = {};
    try {
      const res = await postWithFallback(["/login", "/device-login"], {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ email, username: identity.username, phone: identity.phone, addDevice: addingNewDevice, add_device: addingNewDevice, addFingerprint: addingNewDevice, add_fingerprint: addingNewDevice, device_id: deviceId, deviceId: deviceId, credentialId: credentialId, identifier: identityOf(emailInput.value).identifier, phone: identityOf(emailInput.value).phone, username: identityOf(emailInput.value).username, replaceDevice: recoveryRequired, replaceFingerprint: recoveryRequired,
          credential_id: credentialId, fingerprint: credentialId, fingerprint_id: credentialId, code: codeInput.value.trim() || (savedForId(emailInput.value) && savedForId(emailInput.value).code) || "",
          verificationMethod: "fingerprint+" + selectedPair, selectedPair, pair: selectedPair, returning: mode === "returning", firstLoginComplete: mode === "returning", oneTimeCodeUsed: mode === "returning",
          verifiedAt: new Date().toISOString()
        })
      });
      data = await res.json().catch(() => ({}));
      if (!res.ok && res.status !== 404 && res.status !== 405) {
        { const msg = data.error || data.message || "Sign in failed. Please try again."; if (/redeem|one-time/i.test(msg) && mode === "returning") { finishSignIn(email, {}, false); return; } if (isDeviceLimit(msg)) { showRecovery(msg); return; } throw new Error(msg); }
      }
      if (res.status === 404 || res.status === 405) data = {};
    } catch (error) {
      if (error instanceof TypeError) {
        data = {};
      } else {
        throw error;
      }
    }
    finishSignIn(email, data, false);
  } catch (error) {
    out.textContent = "Sign in failed: " + error.message;
    goButton.disabled = false;
  }
};

// Start in the right mode for the account saved on this device.
const savedCustomer = readCustomer();
if (savedCustomer && savedCustomer.email) {
  emailInput.value = savedCustomer.email;
  setMode(signupParams.get("first") === "1" ? "first" : ((savedCustomer.oneTimeCodeUsed || savedCustomer.signedInAt) ? "returning" : (savedCustomer.code ? "first" : "returning")));
} else {
  setMode("first");
}
