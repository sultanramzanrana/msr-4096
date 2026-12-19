"use strict";
function needNfc() {
  if (!("NDEFReader" in window))
    throw new Error("Web NFC not found — Android Chrome required, turn NFC on");
  return new NDEFReader();
}
el("write").onclick = async () => {
  try {
    const secret = el("secret").value.trim();
    if (!secret) throw new Error("Paste the secret first");
    MSRVerify.setStatus("Tap the card on the back of the phone…");
    await needNfc().write({ records: [{ recordType: "text",
      data: "msr-4096:" + secret }] });
    MSRVerify.setStatus("Secret written to card.");
  } catch (e) { MSRVerify.setStatus("Error: " + e.message, true); }
};
el("go").onclick = async () => {
  try {
    const reader = needNfc();
    MSRVerify.setStatus("Tap the card on the back of the phone…");
    await reader.scan();
    reader.onreading = async (event) => {
      try {
        for (const rec of event.message.records) {
          if (rec.recordType !== "text") continue;
          const text = new TextDecoder().decode(rec.data);
          if (!text.startsWith("msr-4096:")) continue;
          el("secret").value = text.slice(9);
          await MSRVerify.showCode();
          MSRVerify.setStatus("Card read, code is ready.");
          return;
        }
        MSRVerify.setStatus("No MSR 4096 secret found on card", true);
      } catch (e) { MSRVerify.setStatus("Error: " + e.message, true); }
    };
    reader.onreadingerror = () =>
      MSRVerify.setStatus("Card could not be read, tap again", true);
  } catch (e) { MSRVerify.setStatus("Error: " + e.message, true); }
};
