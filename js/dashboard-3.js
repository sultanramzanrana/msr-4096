"use strict";
const STORAGE_KEY = "msr4096Customer";
const SESSION_KEY = "msr4096Session";
const DEVICE_KEY = "msr4096DeviceSecret";
const PLAN_LABELS = {
  free: "Free",
  personal: "Personal — 1 phone, 1 laptop, 1 tablet, 1 desktop",
  company: "Company — 40,000 devices",
  enterprise: "Enterprise — Unlimited devices"
};
let signOutDeviceId = "";
let signOutCredentialId = ""; let signOutNfc = false; let signOutPair = localStorage.getItem("msr4096SelectedPair") || ""; let signOutNfcId = localStorage.getItem("msr4096NfcId") || "";

function readJson(storage, key) {
  try {
    const value = JSON.parse(storage.getItem(key) || "null");
    return value && typeof value === "object" ? value : null;
  } catch (error) {
    return null;
  }
}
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
async function copyText(text, status, label) {
  if (!text) {
    status.textContent = "No " + label + " is available to copy.";
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = label.charAt(0).toUpperCase() + label.slice(1) +
      " copied. Save it somewhere safe.";
  } catch (error) {
    status.textContent = "Copy did not work in this browser. Please save the " +
      label + " shown above.";
  }
}

const customer = readJson(localStorage, STORAGE_KEY);
const session = readJson(sessionStorage, SESSION_KEY);
const signedIn = Boolean(customer && session && session.email &&
  customer.email && session.email.toLowerCase() === customer.email.toLowerCase());

if (!customer || !customer.email) {
  el("emptyState")?.classList.remove("hidden");
} else if (!signedIn) {
  el("lockedState")?.classList.remove("hidden");
  el("lockedText").textContent = customer.oneTimeCodeUsed
    ? "Welcome back" + (customer.name ? ", " + customer.name : "") +
      ". Confirm your added device and fingerprint to sign in. No code is needed."
    : "Welcome" + (customer.name ? ", " + customer.name : "") +
      ". For your first sign in, use your one-time code and confirm your added device and fingerprint.";
} else {
  el("dashboard")?.classList.remove("hidden");
  el("welcome").textContent =
    "Welcome, " + (customer.name || "customer") + ". Your MSR 4096 account is ready.";
  el("customerName").textContent = customer.name || "—";
  el("customerEmail").textContent = customer.email || "—"; el("customerPhone").textContent = customer.phone || "—"; el("customerUsername").textContent = customer.username || "—";
  const plan = String(customer.tier || customer.plan || "free").toLowerCase();
  el("customerPlan").textContent = PLAN_LABELS[plan] || plan;
  el("customerDate").textContent = customer.signedUpAt
    ? new Date(customer.signedUpAt).toLocaleString()
    : "—";
  el("customerDevice").textContent = customer.deviceId
    ? "✅ Added"
    : "Not added yet";
  el("customerFingerprint").textContent = customer.credentialId
    ? "✅ Added"
    : "Not added yet";

  const codeBox = el("oneTimeCode");
  const copyCodeButton = el("copyCode");
  const codeValue = customer.code || customer.oneTimeCode || customer.one_time_code || customer.verification_code || customer.login_code || customer.access_code || ""; if (customer.oneTimeCodeUsed && !codeValue) {
    codeBox.textContent = "One-time code used";
    el("codeWarning").textContent =
      "Your one-time code has been used and will not work again. Sign in and sign out with your device and fingerprint only.";
    copyCodeButton?.classList.add("hidden");
  } else {
    codeBox.textContent = codeValue ||
      "Code was not returned. Please sign up again or contact MSR 4096 support.";
    copyCodeButton.addEventListener("click", () => copyText(
      customer.code,
      el("copyCodeStatus"),
      "one-time code"
    ));
  }

  const phrase = customer.recoveryPhrase || customer.recovery_phrase || "";
  el("recoveryPhrase").textContent = phrase ||
    "Recovery phrase is shown on the device where you signed up.";
  el("copyPhrase").addEventListener("click", () => copyText(
    phrase,
    el("copyPhraseStatus"),
    "recovery phrase"
  ));

  const signOutStatus = el("signOutStatus");
  const finishSignOut = el("finishSignOut");
  function refreshSignOut() {
    const pairReady = (signOutPair === "device" && Boolean(signOutDeviceId)) || (signOutPair === "nfc" && signOutNfc); const ready = Boolean(signOutCredentialId && pairReady);
    finishSignOut.disabled = !ready;
    finishSignOut.textContent = ready
      ? "Sign out now"
      : "Confirm device + fingerprint first";
    if (ready) {
      signOutStatus.textContent = "✅ Device and fingerprint confirmed. You can sign out now.";
    }
  }
  el("startSignOut").addEventListener("click", () => {
    const signOutBox = el("signOutConfirm"); signOutBox?.classList.remove("hidden"); signOutBox.removeAttribute("hidden"); signOutBox.style.setProperty("display", "block", "important"); ["confirmDevice", "confirmNfc", "confirmFingerprint", "finishSignOut"].forEach(id => { const b = el(id); b?.classList.remove("hidden"); b.removeAttribute("hidden"); b.style.setProperty("display", "block", "important"); b.style.setProperty("visibility", "visible", "important"); b.style.setProperty("opacity", "1", "important"); }); signOutBox?.scrollIntoView({ behavior: "smooth", block: "start" });
    signOutStatus.textContent = "Fingerprint is mandatory, plus your selected pair: Confirm device OR your NFC card, then confirm fingerprint to sign out.";
  });
  el("confirmDevice").addEventListener("click", async (event) => { const button = event.currentTarget;
    try {
      const secret = localStorage.getItem(DEVICE_KEY);
      if (!secret) throw new Error("This device is not added.");
      const currentDeviceId = await hashText(secret);
      if (customer.deviceId && customer.deviceId !== currentDeviceId) {
        signOutStatus.textContent = "This is not the device added for this account.";
        return;
      }
      signOutDeviceId = currentDeviceId; signOutPair = "device"; localStorage.setItem("msr4096SelectedPair", signOutPair);
      button?.classList.add("done");
      if (button) button.textContent = "✅ Device confirmed";
      signOutStatus.textContent = "✅ This device is confirmed. Now confirm your fingerprint.";
      refreshSignOut();
    } catch (error) {
      signOutStatus.textContent = "Device confirmation failed: " + error.message;
    }
  });
  el("confirmNfc").addEventListener("click", async (event) => { const button = event.currentTarget; if (!("NDEFReader" in window)) { signOutStatus.textContent = "NFC is not supported on this browser or device. Select the device pair instead — fingerprint is mandatory."; return; } try { const reader = new NDEFReader(); await reader.scan(); signOutStatus.textContent = "Tap your NFC card to this device..."; reader.onreading = e => { signOutNfcId = e.serialNumber || signOutNfcId; if (signOutNfcId) localStorage.setItem("msr4096NfcId", signOutNfcId); signOutNfc = true; signOutPair = "nfc"; localStorage.setItem("msr4096SelectedPair", signOutPair); if (button) { button.classList.add("done"); button.textContent = "✅ NFC pair selected"; } signOutStatus.textContent = "NFC pair selected. Now confirm your fingerprint — fingerprint is mandatory."; updateSignOut(); }; reader.onreadingerror = () => { signOutStatus.textContent = "NFC card could not be read. Try again or select the device pair — fingerprint is mandatory."; }; } catch (e) { signOutStatus.textContent = "NFC could not start: " + e.message + " Select the device pair instead — fingerprint is mandatory."; } }); el("confirmFingerprint").addEventListener("click", async (event) => { const button = event.currentTarget;
    if (!window.PublicKeyCredential || !navigator.credentials) {
      signOutStatus.textContent = "Fingerprint is not available in this browser.";
      return;
    }
    if (!customer.credentialId) {
      signOutStatus.textContent = "No fingerprint is added for this account on this device.";
      return;
    }
    try {
      signOutStatus.textContent =
        "Touch your fingerprint sensor or confirm with Face ID / screen lock...";
      const credential = await navigator.credentials.get({
        publicKey: {
          challenge: randomBytes(32),
          rpId: location.hostname,
          allowCredentials: [{
            type:'public-key',transports:['internal'],id: base64UrlToBytes(customer.credentialId),
            transports: ["internal"]
          }],
          userVerification: "required",
          timeout: 60000
        }
      });
      if (!credential) throw new Error("No fingerprint was returned.");
      const currentCredentialId =
        credential.id || bytesToBase64Url(new Uint8Array(credential.rawId));
      if (currentCredentialId !== customer.credentialId) {
        signOutStatus.textContent =
          "This fingerprint is not the fingerprint added for this account.";
        return;
      }
      signOutCredentialId = currentCredentialId;
      button?.classList.add("done");
      if (button) button.textContent = "✅ Fingerprint confirmed";
      signOutStatus.textContent =
        "✅ Fingerprint confirmed. Now Confirm device if you have not confirmed it yet.";
      refreshSignOut();
    } catch (error) {
      signOutStatus.textContent =
        "Fingerprint confirmation did not complete: " + error.message + " Please try again.";
    }
  });
  finishSignOut.addEventListener("click", () => {
    if (!signOutCredentialId || !((signOutPair === "device" && signOutDeviceId) || (signOutPair === "nfc" && signOutNfc))) return;
    sessionStorage.removeItem(SESSION_KEY);
    location.href = "signin.html";
  });

  if (false) el("removeCustomer").addEventListener("click", () => {
    if (!confirm("Remove your account, one-time code and recovery phrase from this device?")) return;
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    location.href = "signup.html";
  });
}
