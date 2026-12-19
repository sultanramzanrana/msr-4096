"use strict";
const STORE = "msr-4096-fingerprint";
MSRVerify.loadSecretLocally(STORE + "-secret");
function rpId() { return location.hostname; }
el("enroll").onclick = async () => {
  try {
    if (!window.PublicKeyCredential) throw new Error("WebAuthn is not available in this browser — use Android Chrome");
    MSRVerify.saveSecretLocally(STORE + "-secret");
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: "MSR 4096", id: rpId() },
      user: { id: crypto.getRandomValues(new Uint8Array(16)),
               name: "sultan", displayName: "Sultan" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform",
        userVerification: "required", residentKey: "preferred" },
      timeout: 60000,
    } });
    localStorage.setItem(STORE + "-cred",
      MSRVerify.bytesToB64(new Uint8Array(cred.rawId)));
    MSRVerify.setStatus("Passkey created. Now generate a code with your fingerprint.");
  } catch (e) { MSRVerify.setStatus("Error: " + e.message, true); }
};
el("go").onclick = async () => {
  try {
    if (!el("secret").value.trim()) throw new Error("Enter your secret first, then tap Generate code with fingerprint."); const credB64 = localStorage.getItem(STORE + "-cred");
    if (!credB64) throw new Error("Create a passkey first");
    await navigator.credentials.get({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rpId: rpId(), userVerification: "required", timeout: 60000,
      allowCredentials: [{ type: "public-key",
        id: MSRVerify.b64ToBytes(credB64), transports: ["internal"] }],
    } });
    // Fingerprint verified by the phone. Only now make the live code.
    MSRVerify.saveSecretLocally(STORE + "-secret");
    await MSRVerify.showCode();
    MSRVerify.setStatus("Fingerprint verified, code is ready.");
  } catch (e) { MSRVerify.setStatus("Error: " + e.message, true); }
};
