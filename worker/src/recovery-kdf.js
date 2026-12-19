// Argon2id recovery phrase KDF. Ready in coder on recovery-protections-ready.
// Runtime note: Cloudflare Workers WebCrypto has no Argon2id. This module
// uses hash-wasm (WASM Argon2id) when available and bundled; if that import
// fails in the Worker runtime it falls back to PBKDF2-HMAC-SHA-512 with
// 600,000 iterations and reports algorithm 'pbkdf2-sha512-fallback'.
// It never fakes Argon2id. Deploy-time bundling must include hash-wasm.
import { normalizePhrase, parseCombinedLine } from './recovery-protections.js';
export const ARGON2_PARAMS = { memoryKiB: 65536, iterations: 3, parallelism: 1, hashLength: 32, saltLength: 16 };
export const PBKDF2_ITERATIONS = 600000;
const enc = new TextEncoder();
const b64 = (bytes) => btoa(String.fromCharCode(...bytes));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
async function loadArgon2() {
  try { return await import('hash-wasm'); } catch { return null; }
}
async function pbkdf2(phrase, salt, iterations = PBKDF2_ITERATIONS) {
  const key = await crypto.subtle.importKey('raw', enc.encode(phrase), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-512', salt, iterations }, key, 256);
  return new Uint8Array(bits);
}
export async function hashPhrase(phrase, salt = crypto.getRandomValues(new Uint8Array(ARGON2_PARAMS.saltLength))) {
  const clean = normalizePhrase(parseCombinedLine(phrase));
  const argon = await loadArgon2();
  if (argon?.argon2id) {
    const encoded = await argon.argon2id({ password: clean, salt, parallelism: ARGON2_PARAMS.parallelism, iterations: ARGON2_PARAMS.iterations, memorySize: ARGON2_PARAMS.memoryKiB, hashLength: ARGON2_PARAMS.hashLength, outputType: 'encoded' });
    return { algorithm: 'argon2id', hash: encoded, salt: b64(salt) };
  }
  const hash = await pbkdf2(clean, salt);
  return { algorithm: 'pbkdf2-sha512-fallback', hash: 'pbkdf2-sha512$' + PBKDF2_ITERATIONS + '$' + b64(salt) + '$' + b64(hash), salt: b64(salt) };
}
export async function verifyPhrase(phrase, stored) {
  const clean = normalizePhrase(parseCombinedLine(phrase));
  const value = typeof stored === 'string' ? stored : stored?.hash;
  if (!value) return { ok: false };
  if (value.startsWith('$argon2id$')) {
    const argon = await loadArgon2();
    if (!argon?.argon2Verify) return { ok: false, error: 'Argon2id runtime unavailable' };
    const ok = await argon.argon2Verify({ password: clean, hash: value });
    return { ok, algorithm: 'argon2id', needsRehash: false };
  }
  if (value.startsWith('pbkdf2-sha512$')) {
    const [, iter, saltB64, hashB64] = value.split('$');
    const derived = await pbkdf2(clean, unb64(saltB64), Number(iter));
    const ok = constantTimeEqual(derived, unb64(hashB64));
    if (!ok) return { ok: false, algorithm: 'pbkdf2-sha512' };
    const migrated = await hashPhrase(clean);
    return { ok: true, algorithm: 'pbkdf2-sha512', needsRehash: migrated.algorithm === 'argon2id', newHash: migrated };
  }
  return { ok: false, error: 'Unknown phrase hash format' };
}
export async function makeLegacyPbkdf2HashForTest(phrase, salt) {
  const clean = normalizePhrase(parseCombinedLine(phrase));
  const hash = await pbkdf2(clean, salt);
  return 'pbkdf2-sha512$' + PBKDF2_ITERATIONS + '$' + b64(salt) + '$' + b64(hash);
}
