"use strict";
const STORE = "msr-4096-device-secret";
MSRHuman.loadSecretLocally(STORE);
el("enroll").onclick = () => {
  try {
    if (localStorage.getItem(STORE) &&
        !confirm("An old device secret exists. Creating a new one means old locks will not open. Continue?"))
      return;
    const secret = crypto.getRandomValues(new Uint8Array(32));
    const b64 = MSRHuman.bytesToB64(secret);
    el("secret").value = b64;
    el("secret").type = "text";
    localStorage.setItem(STORE, b64);
    MSRHuman.setStatus("Device secret created. Put the secret_b64 above into fingerprint_token_1.json, then close this page.");
  } catch (e) { MSRHuman.setStatus("Error: " + e.message, true); }
};
el("go").onclick = async () => {
  try {
    MSRHuman.saveSecretLocally(STORE);
    await MSRHuman.showCode();
    MSRHuman.setStatus("Code is ready.");
  } catch (e) { MSRHuman.setStatus("Error: " + e.message, true); }
};
