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
    MSRHuman.setStatus("Tap the card on the back of the phone…");
    await needNfc().write({ records: [{ recordType: "text",
      data: "msr-4096:" + secret }] });
    MSRHuman.setStatus("Secret written to card.");
  } catch (e) { MSRHuman.setStatus("Error: " + e.message, true); }
};
el("go").onclick = async () => {
  try {
    const reader = needNfc();
    MSRHuman.setStatus("Tap the card on the back of the phone…");
    await reader.scan();
    reader.onreading = async (event) => {
      try {
        for (const rec of event.message.records) {
          if (rec.recordType !== "text") continue;
          const text = new TextDecoder().decode(rec.data);
          if (!text.startsWith("msr-4096:")) continue;
          el("secret").value = text.slice(9);
          await MSRHuman.showCode();
          MSRHuman.setStatus("Card read, code is ready.");
          return;
        }
        MSRHuman.setStatus("No MSR 4096 secret found on card", true);
      } catch (e) { MSRHuman.setStatus("Error: " + e.message, true); }
    };
    reader.onreadingerror = () =>
      MSRHuman.setStatus("Card could not be read, tap again", true);
  } catch (e) { MSRHuman.setStatus("Error: " + e.message, true); }
};
