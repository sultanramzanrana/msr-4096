// MSR 4096 human part — shared live presence-code logic.
"use strict";
const MSRHuman = (() => {
  const enc = new TextEncoder();
  function b64ToBytes(b64) {
    const bin = atob(b64.trim());
    return Uint8Array.from(bin, c => c.charCodeAt(0));
  }
  function bytesToB64(bytes) {
    let s = ""; bytes.forEach(b => s += String.fromCharCode(b));
    return btoa(s);
  }
  function hexToBytes(hex) {
    hex = hex.trim().toLowerCase();
    if (!/^[0-9a-f]*$/.test(hex) || hex.length % 2) throw new Error("Invalid challenge hex");
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
    return out;
  }
  async function presenceCode(secretBytes, action, challengeHex, windowSeconds, nowMs) {
    const counter = Math.floor((nowMs ?? Date.now()) / 1000 / windowSeconds);
    const head = enc.encode(`msr-4096-presence-v1|${action}|${counter}|`);
    const chal = hexToBytes(challengeHex);
    const msg = new Uint8Array(head.length + chal.length);
    msg.set(head); msg.set(chal, head.length);
    const key = await crypto.subtle.importKey("raw", secretBytes,
      { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
    const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
    let n = 0n;
    for (let i = 0; i < 8; i++) n = (n << 8n) | BigInt(sig[i]);
    return String(Number(n % 100000000n)).padStart(8, "0");
  }
  function secondsLeft(windowSeconds) {
    return windowSeconds - Math.floor(Date.now() / 1000) % windowSeconds;
  }
  // Reads the common form fields present on every page.
  function readForm() {
    const secretB64 = document.getElementById("secret").value.trim();
    if (!secretB64) throw new Error("Paste the human secret (secret_b64) first");
    return {
      secret: b64ToBytes(secretB64),
      action: document.getElementById("action").value,
      challenge: document.getElementById("challenge").value.trim(),
      windowSeconds: parseInt(document.getElementById("window").value, 10),
    };
  }
  async function showCode() {
    const f = readForm();
    const code = await presenceCode(f.secret, f.action, f.challenge, f.windowSeconds);
    document.getElementById("code").textContent = code;
    document.getElementById("expiry").textContent =
      `This code expires in ${secondsLeft(f.windowSeconds)} seconds`;
    return code;
  }
  function setStatus(msg, isError) {
    const el = document.getElementById("status");
    el.textContent = msg;
    el.style.color = isError ? "#c0392b" : "#1e8449";
  }
  function saveSecretLocally(key) {
    const v = document.getElementById("secret").value.trim();
    if (v) localStorage.setItem(key, v);
  }
  function loadSecretLocally(key) {
    const v = localStorage.getItem(key);
    if (v) document.getElementById("secret").value = v;
  }
  return { b64ToBytes, bytesToB64, hexToBytes, presenceCode, secondsLeft,
           readForm, showCode, setStatus, saveSecretLocally, loadSecretLocally };
})();
if (typeof module !== "undefined") module.exports = MSRHuman;
