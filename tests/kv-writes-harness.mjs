// Counts KV puts+deletes per flow against an in-memory KV + Durable Object.
// BEFORE (audited from pre-change code, put+delete): signup 10 (11 with phone),
// recovery re-register 9, first-signin 6, login 9, failed login verify 3,
// recovery phrase (options+recover, 1 old session) 10, failed recovery 5,
// me/devices/audit 1 each, refresh 6, revoke 3, logout 2, health/username 0.
// AFTER expectations are asserted below.
import worker, { RateLimiter } from '../worker/src/index.js';
const store = new Map(); let puts = 0, dels = 0;
const kv = {
  async get(k) { return store.has(k) ? store.get(k) : null; },
  async put(k, v) { puts++; store.set(k, v); },
  async delete(k) { dels++; store.delete(k); },
  async list({ prefix }) { return { keys: [...store.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })) }; }
};
const dos = new Map();
const RATE_LIMITER = {
  idFromName(n) { return n; },
  get(id) {
    if (!dos.has(id)) { const m = new Map(); dos.set(id, new RateLimiter({ storage: {
      async get(k) { return m.get(k); }, async put(k, v) { m.set(k, v); }, async delete(k) { m.delete(k); } } })); }
    const inst = dos.get(id); return { fetch: (u, o) => inst.fetch(new Request(u, o)) };
  }
};
const env = { MSR96_KV: kv, RATE_LIMITER };
const enc = new TextEncoder();
const b64u = b => Buffer.from(b).toString('base64url');
async function hashHex(s) { const d = await crypto.subtle.digest('SHA-256', enc.encode(s)); return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join(''); }
async function recHash(phrase) { const salt = b64u(crypto.getRandomValues(new Uint8Array(16)));
  const k = await crypto.subtle.importKey('raw', enc.encode(phrase), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: Buffer.from(salt, 'base64url'), iterations: 100000, hash: 'SHA-256' }, k, 256);
  return salt + ':' + b64u(new Uint8Array(b)); }
function seed(k, v) { store.set(k, JSON.stringify(v)); }
async function call(name, path, { method = 'GET', body, token } = {}, expected) {
  puts = 0; dels = 0;
  const headers = { 'cf-connecting-ip': '203.0.113.9', 'user-agent': 'harness', 'content-type': 'application/json' };
  if (token) headers.authorization = 'Bearer ' + token;
  const r = await worker.fetch(new Request('https://auth.example' + path, { method, headers, body: body ? JSON.stringify(body) : undefined }), env);
  const j = await r.json().catch(() => ({})); const writes = puts + dels;
  console.log(name + ': status=' + r.status + ' kvWrites=' + writes + ' (puts=' + puts + ' deletes=' + dels + ') expected=' + expected);
  if (writes !== expected) { console.error('FAIL ' + name, j); process.exit(1); }
  return j;
}
const phrase = 'amber-arrow-atlas-breeze-cinder-cobalt-comet-copper-delta-ember-falcon-forest';
async function mkUser(u, extra = {}) { const user = { username: u, email: u + '@example.com', name: u, phone: '', tier: 'free', credentials: [{ id: 'cred-' + u, method: 'passkey', counter: 1 }], sessionHashes: [], recoveryHash: await recHash(phrase), createdAt: new Date().toISOString(), ...extra }; seed('user:' + u, user); return user; }
await mkUser('alice');
await call('health', '/health', {}, 0);
await call('check-username', '/check-username?username=newuser1', {}, 0);
await call('signup register/options', '/auth/register/options', { method: 'POST', body: { username: 'newuser1', email: 'newuser1@example.com', name: 'New' } }, 0);
const lo = await call('login/options', '/auth/login/options', { method: 'POST', body: { username: 'alice' } }, 0);
await call('login/verify bad credential (audit only)', '/auth/login/verify', { method: 'POST', body: { challengeId: lo.challengeId, credential: { id: 'nope', response: {} } } }, 1);
await call('recovery/options', '/auth/recovery/options', { method: 'POST', body: { username: 'alice' } }, 0);
// authenticated read-only endpoints: 0 writes
const tok = 'test-token-alice'; const h = await hashHex(tok);
seed('session:' + h, { username: 'alice', cred: 'cred-alice', ua: await hashHex('harness'), exp: Date.now() + 3e6 });
await call('me', '/auth/me', { token: tok }, 0);
await call('devices', '/auth/devices', { token: tok }, 0);
await call('audit list', '/auth/audit', { token: tok }, 0);
const refreshed = await call('refresh (delete old + session/user/audit)', '/auth/refresh', { method: 'POST', body: {}, token: tok }, 4);
await call('devices/revoke (user+audit)', '/auth/devices/revoke', { method: 'POST', body: { credentialId: 'cred-alice' }, token: refreshed.session_token }, 2);
await call('logout (delete session+audit)', '/auth/logout', { method: 'POST', body: {}, token: refreshed.session_token }, 2);
// first-signin success: session+user+audit in makeSession = 3
await mkUser('bob', { codeHash: await recHash('MSR96-TESTCODE'), codeExp: Date.now() + 3e6 });
await call('first-signin', '/auth/first-signin', { method: 'POST', body: { username: 'bob', code: 'MSR96-TESTCODE' } }, 3);
// recovery phrase success, 1 old session, no prior failures: delete session + 3 = 4
const oldTok = 'old-token-carol'; const oldH = await hashHex(oldTok);
await mkUser('carol', { sessionHashes: [oldH] });
seed('session:' + oldH, { username: 'carol', exp: Date.now() + 3e6 });
await call('recovery phrase (1 old session)', '/auth/recover', { method: 'POST', body: { identifier: 'carol', recoveryPhrase: phrase } }, 4);
if (store.has('session:' + oldH)) { console.error('FAIL old session not revoked'); process.exit(1); }
const auditRec = JSON.parse(store.get('audit:carol') || '[]').map(a => a.e);
if (!auditRec.includes('recovery_used_old_keys_revoked_notification') || !auditRec.includes('session_created')) { console.error('FAIL audit events', auditRec); process.exit(1); }
// failed recovery: rl counter + audit only = 2
await mkUser('dave');
await call('recovery failed phrase (rl+audit)', '/auth/recover', { method: 'POST', body: { identifier: 'dave', recoveryPhrase: 'wrong-phrase' } }, 2);
console.log('KV WRITES HARNESS: ALL PASS');

