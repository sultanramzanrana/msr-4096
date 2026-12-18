"use strict";
const STORAGE_KEY = "msr4096Customer";
const SESSION_KEY = "msr4096Session";
const DEVICE_KEY = "msr4096DeviceSecret";
const API = "https://msr-4096.sultanramzanrana.workers.dev";
let deviceId = "";
let credentialId = "";

const statusBox = el("status");
const goButton = el("go");
const deviceButton = el("addDevice");
const fingerprintButton = el("addFingerprint");

function showStatus(message, ok) {
  statusBox.style.display = "block";
  statusBox.textContent = message;
  statusBox?.classList.toggle("ok", !!ok);
}
function refresh() {
  const ready = Boolean(deviceId && credentialId);
  goButton.disabled = !ready;
  goButton.textContent = ready
    ? "Create my free account"
    : "Add NFC card and fingerprint first";
  if (ready) {
    showStatus("✅ This device and your fingerprint are added. Now create your free account below.", true);
  }
}
function resetAdded(message) {
  deviceId = "";
  credentialId = "";
  deviceButton?.classList.remove("done");
  deviceButton.textContent = "📱 Add this device";
  fingerprintButton?.classList.remove("done");
  fingerprintButton.textContent = "👆 Add fingerprint";
  refresh();
  if (message) showStatus(message, false);
}
// The device and fingerprint are added for the email above.
el("phone").addEventListener("input", () => { if (deviceId || credentialId) resetAdded("Phone changed. Please add this device and your fingerprint again."); }); el("username").addEventListener("input", () => { if (deviceId || credentialId) resetAdded("Username changed. Please add this device and your fingerprint again."); }); el("email").addEventListener("input", () => {
  if (deviceId || credentialId) {
    resetAdded("Email changed. Please add this device and your fingerprint again.");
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
async function hashText(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return bytesToBase64Url(new Uint8Array(digest));
}

deviceButton.onclick = async () => {
  try {
    let secret = localStorage.getItem(DEVICE_KEY);
    if (!secret) {
      secret = bytesToBase64Url(randomBytes(32));
      localStorage.setItem(DEVICE_KEY, secret);
    }
    deviceId = await hashText(secret);
    deviceButton?.classList.add("done");
    deviceButton.textContent = "✅ Device added";
    showStatus("✅ This device is added. Now add your fingerprint.", true);
    refresh();
  } catch (error) {
    showStatus("This device could not be added: " + error.message, false);
  }
};

fingerprintButton.onclick = async () => {
  const name = el("name").value.trim();
  const email = el("email").value.trim().toLowerCase(); const phone = el("phone").value.trim(); const username = el("username").value.trim();
  if (!name || !email.includes("@") || !phone || phone.replace(/\D/g, "").length < 7 || !username) {
    showStatus("Enter your name and a valid email first, then tap Add fingerprint.", false);
    return;
  }
  if (!window.PublicKeyCredential || !navigator.credentials) {
    showStatus("Fingerprint is not available in this browser. Open this page on a device with fingerprint, Face ID or screen lock.", false);
    return;
  }
  try {
    showStatus("Touch your fingerprint sensor or confirm with Face ID / screen lock...", false);
    const credential = await navigator.credentials.create({
      publicKey: {
        challenge: randomBytes(32),
        rp: {name: "MSR 4096", id: location.hostname},
        user: {
          id: randomBytes(16),
          name: email,
          displayName: name
        },
        pubKeyCredParams: [
          {type: "public-key", alg: -7},
          {type: "public-key", alg: -257}
        ],
        authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},
        timeout: 60000,
        attestation: "none"
      }
    });
    if (!credential) throw new Error("No fingerprint was returned.");
    credentialId = credential.id || bytesToBase64Url(new Uint8Array(credential.rawId));
    fingerprintButton?.classList.add("done");
    fingerprintButton.textContent = "✅ Fingerprint added";
    showStatus("✅ Fingerprint added. Now add this device if you have not added it yet.", true);
    refresh();
  } catch (error) {
    showStatus("Fingerprint could not be added: " + error.message + " Please try again.", false);
  }
};

goButton.onclick = async () => {
  const name = el("name").value.trim();
  const email = el("email").value.trim().toLowerCase(); const phone = el("phone").value.trim(); const username = el("username").value.trim();
  const out = el("out");
  out.style.display = "block";
  if (!name || !email.includes("@") || !phone || phone.replace(/\D/g, "").length < 7 || !username) {
    out.textContent = "Please enter your name and a valid email.";
    return;
  }
  if (!deviceId || !credentialId) {
    out.textContent = "Add your device and fingerprint first. NFC card is optional.";
    return;
  }
  goButton.disabled = true;
  out.textContent = "Creating your free account...";
  try {
    const res = await fetch(API + "/signup", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({
        name, email, phone, username, identifier: username, plan: "free", deviceId, credentialId,
        device_id: deviceId,
        credential_id: credentialId, fingerprint: credentialId, fingerprint_id: credentialId,
        verificationMethod: "device+fingerprint",
        verificationProof: credentialId,
        verifiedAt: new Date().toISOString()
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const msg = data.error || data.message || "Sign up failed. Please try again."; if (/device|fingerprint/i.test(msg) && /limit|maximum|already|another|mismatch/i.test(msg)) { out.style.display = "block"; out.innerHTML = msg + " <a href=\"signin.html\">Sign in and recover with your recovery phrase to replace device + fingerprint</a>."; goButton.disabled = false; return; } throw new Error(msg); }
    const now = new Date().toISOString();
    const customer = {
      name: data.name || name,
      email: data.email || (data.customer && data.customer.email) || email, phone: data.phone || (data.customer && data.customer.phone) || phone, username: data.username || (data.customer && data.customer.username) || username, accountId: data.accountId || data.account_id || (data.customer && (data.customer.accountId || data.customer.account_id || data.customer.id)) || data.id || "",
      plan: data.tier || data.plan || "free",
      tier: data.tier || data.plan || "free",
      code: data.code || data.oneTimeCode || data.one_time_code || data.verificationCode || data.verification_code || data.loginCode || data.login_code || data.accessCode || data.access_code || data.otp || (data.customer && (data.customer.code || data.customer.oneTimeCode || data.customer.one_time_code || data.customer.verification_code || data.customer.login_code)) || "",
      oneTimeCodeUsed: false,
      recoveryPhrase: data.recovery_phrase || data.recoveryPhrase || (data.customer && (data.customer.recovery_phrase || data.customer.recoveryPhrase)) || "",
      deviceId,
      credentialId,
      deviceAddedAt: now,
      fingerprintAddedAt: now,
      verificationMethod: "device+fingerprint",
      signedUpAt: now,
      signedInAt: now
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(customer));
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      email: customer.email, signedInAt: now, method: "signup"
    }));
    out.textContent = "Welcome, " + customer.name +
      ". Opening your dashboard with your one-time code and recovery phrase...";
    out.style.display = "block"; out.innerHTML = '<h2>Account created — save these now</h2><p>Copy your one-time code and recovery phrase and keep them safe. Never share them.</p><h3>One-time code</h3><p id="signupCode" style="font-size:22px;font-weight:800;overflow-wrap:anywhere"></p><button id="copySignupCode" type="button">Copy one-time code</button><h3>Recovery phrase</h3><p id="signupPhrase" style="font-size:20px;font-weight:800;overflow-wrap:anywhere"></p><button id="copySignupPhrase" type="button" class="secondary">Copy recovery phrase</button><button id="copySignupBoth" type="button">Copy both code + phrase</button><p id="copySignupStatus" aria-live="polite"></p><label style="display:block;margin:16px 0"><input id="savedSignupSecrets" type="checkbox" style="width:auto"> I saved my one-time code and recovery phrase</label><button id="proceedFirstLogin" type="button" disabled>Proceed to first login and open my account</button><p>Next: select device or NFC pair, confirm fingerprint (mandatory), enter your one-time code, and open your dashboard.</p>'; el("signupCode").textContent = customer.code || data.code || data.one_time_code || data.oneTimeCode || "Not returned by server — contact support."; el("signupPhrase").textContent = customer.recoveryPhrase || customer.recovery_phrase || data.recoveryPhrase || data.recovery_phrase || data.phrase || "Not returned by server — contact support."; const copySignupText = async (text, label) => { try { await navigator.clipboard.writeText(text); el("copySignupStatus").textContent = label + " copied."; return true; } catch (e) { el("copySignupStatus").textContent = "Copy failed — select and copy it manually."; return false; } }; el("copySignupCode").onclick = () => copySignupText(el("signupCode").textContent, "One-time code"); el("copySignupPhrase").onclick = () => copySignupText(el("signupPhrase").textContent, "Recovery phrase"); el("copySignupBoth").onclick = async () => { const ok = await copySignupText("One-time code: " + el("signupCode").textContent + " | Recovery phrase: " + el("signupPhrase").textContent, "Code and phrase"); if (ok) { el("savedSignupSecrets").checked = true; el("proceedFirstLogin").disabled = false; el("copySignupStatus").textContent = "Code and phrase copied. Now proceed to first login."; } }; el("savedSignupSecrets").onchange = e => { el("proceedFirstLogin").disabled = !e.target.checked; }; el("proceedFirstLogin").onclick = () => { location.href = "signin.html?first=1&identifier=" + encodeURIComponent(customer.email || customer.username || data.email || data.username || ""); }; out.scrollIntoView({ behavior: "smooth", block: "start" }); showStatus("Account created. Copy your one-time code and recovery phrase below, then proceed.", true); out.textContent = "Account created, but the signup response did not include a one-time code field. Response fields: " + Object.keys(data).join(", ") + ". Opening dashboard..."; setTimeout(() => { void 0; }, 4000); } else { void 0; }
  } catch (error) {
    out.textContent = "Sign up failed: " + error.message + " Please try again.";
    goButton.disabled = false;
  }
};
refresh();
