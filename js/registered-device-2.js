"use strict";
const STORE = "msr-4096-device-secret";
MSRVerify.loadSecretLocally(STORE);
el("enroll").onclick = () => {
  try {
    if (localStorage.getItem(STORE) &&
        !confirm("An old device secret exists. Creating a new one means old locks will not open. Continue?"))
      return;
    const secret = crypto.getRandomValues(new Uint8Array(32));
    const b64 = MSRVerify.bytesToB64(secret);
    el("secret").value = b64;
    el("secret").type = "text";
    localStorage.setItem(STORE, b64);
    MSRVerify.setStatus("Device secret created. Put the secret_b64 above into fingerprint_token_1.json, then close this page.");
  } catch (e) { MSRVerify.setStatus("Error: " + e.message, true); }
};
el("go").onclick = async () => {
  try {
    MSRVerify.saveSecretLocally(STORE);
    await MSRVerify.showCode();
    MSRVerify.setStatus("Code is ready.");
  } catch (e) { MSRVerify.setStatus("Error: " + e.message, true); }
};
