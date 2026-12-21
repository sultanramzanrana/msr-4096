// Dual-domain harness: CORS echo, per-origin RP issuance, WebAuthn RP-hash
// verification, legacy vs new-domain credential filtering, recovery re-enroll.
// Local only: in-memory KV + Durable Object mock, synthetic ES256 credentials.
import worker, { RateLimiter } from '../worker/src/index.js';

let pass = 0, fail = 0;
function assert(cond, label) {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.error('FAIL:', label); }
}

const store = new Map();
const kv = {
  async get(k) { return store.has(k) ? store.get(k) : null; },
  async put(k, v) { store.set(k, v); },
  async delete(k) { store.delete(k); },
  async list({ prefix }) { return { keys: [...store.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })) }; }
};
const dos = new Map();
const RATE_LIMITER = {
  idFromName(n) { return n; },
  get(id) {
    if (!dos.has(id)) {
      const m = new Map();
      dos.set(id, new RateLimiter({ storage: {
        async get(k) { return m.get(k); },
        async put(k, v) { m.set(k, v); },
        async delete(k) { m.delete(k); }
      } }));
    }
    const inst = dos.get(id);
    return { fetch: (u, o) => inst.fetch(new Request(u, o)) };
  }
};
const env = { MSR96_KV: kv, RATE_LIMITER };
const enc = new TextEncoder();
const b64u = b => Buffer.from(b).toString('base64url');
const sha = async d => new Uint8Array(await crypto.subtle.digest('SHA-256', typeof d === 'string' ? enc.encode(d) : d));
async function hashHex(s) { return [...await sha(s)].map(x => x.toString(16).padStart(2, '0')).join(''); }

async function call(path, { method = 'POST', body, origin } = {}) {
  const headers = { 'cf-connecting-ip': '203.0.113.9', 'user-agent': 'harness', 'content-type': 'application/json' };
  if (origin) headers.origin = origin;
  const r = await worker.fetch(new Request('https://auth.example' + path, {
    method, headers, body: body ? JSON.stringify(body) : undefined
  }), env);
  return { status: r.status, headers: r.headers, body: await r.json().catch(() => ({})) };
}

// --- minimal CBOR encoder (maps, text, bytes, ints) ---
function head(major, n) {
  if (n < 24) return [major << 5 | n];
  if (n < 256) return [major << 5 | 24, n];
  return [major << 5 | 25, n >> 8, n & 255];
}
function cbor(v) {
  if (v instanceof Uint8Array) return [...head(2, v.length), ...v];
  if (typeof v === 'string') { const b = enc.encode(v); return [...head(3, b.length), ...b]; }
  if (typeof v === 'number') return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (v instanceof Map) {
    let out = head(5, v.size);
    for (const [k, val] of v) out = [...out, ...cbor(k), ...cbor(val)];
    return out;
  }
  throw new Error('cbor encode unsupported');
}

async function makeCredential() {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', kp.publicKey);
  const cose = new Uint8Array(cbor(new Map([
    [1, 2], [3, -7], [-1, 1],
    [-2, new Uint8Array(Buffer.from(jwk.x, 'base64url'))],
    [-3, new Uint8Array(Buffer.from(jwk.y, 'base64url'))]
  ])));
  return { kp, cose, credId: crypto.getRandomValues(new Uint8Array(16)) };
}
function clientData(type, challenge, origin) {
  return enc.encode(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
}
async function attestation(cred, rp) {
  const rpHash = await sha(rp);
  const ad = new Uint8Array(37 + 16 + 2 + cred.credId.length + cred.cose.length);
  ad.set(rpHash, 0); ad[32] = 0x45; // UP + UV + AT
  ad.set(new Uint8Array(16), 37);
  ad[53] = cred.credId.length >> 8; ad[54] = cred.credId.length & 255;
  ad.set(cred.credId, 55); ad.set(cred.cose, 55 + cred.credId.length);
  return new Uint8Array(cbor(new Map([['fmt', 'none'], ['attStmt', new Map()], ['authData', ad]])));
}
function derSig(raw) {
  const part = b => { let i = 0; while (i < b.length - 1 && b[i] === 0) i++; let v = [...b.slice(i)]; if (v[0] & 0x80) v = [0, ...v]; return [2, v.length, ...v]; };
  const body = [...part(raw.slice(0, 32)), ...part(raw.slice(32))];
  return new Uint8Array([0x30, body.length, ...body]);
}
async function assertion(cred, rp, cd, counter = 1) {
  const ad = new Uint8Array(37);
  ad.set(await sha(rp), 0); ad[32] = 0x05; // UP + UV
  ad[36] = counter;
  const signed = new Uint8Array(ad.length + 32);
  signed.set(ad, 0); signed.set(await sha(cd), ad.length);
  const raw = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, cred.kp.privateKey, signed));
  return { authenticatorData: b64u(ad), signature: b64u(derSig(raw)) };
}
async function register(username, origin, { cdOrigin = origin, rpHash = null, recoveryToken = null } = {}) {
  const cred = await makeCredential();
  const rp = rpHash || (origin === 'https://msr-4096.pages.dev' ? 'msr-4096.pages.dev' : 'msr4096.com');
  const optBody = { username, email: username + '@example.com', name: username };
  if (recoveryToken) optBody.recovery_token = recoveryToken;
  const opt = await call('/auth/register/options', { body: optBody, origin });
  if (!opt.body.ok) return { opt, cred };
  const cd = clientData('webauthn.create', opt.body.publicKey.challenge, cdOrigin);
  const verify = await call('/auth/register/verify', {
    origin,
    body: { pendingId: opt.body.pendingId, credential: { id: b64u(cred.credId), response: {
      clientDataJSON: b64u(cd), attestationObject: b64u(await attestation(cred, rp)) } } }
  });
  return { opt, verify, cred };
}
async function login(username, origin, cred, { cdOrigin = origin, rpHash = null, counter = 1 } = {}) {
  const rp = rpHash || (origin === 'https://msr-4096.pages.dev' ? 'msr-4096.pages.dev' : 'msr4096.com');
  const opt = await call('/auth/login/options', { body: { username }, origin });
  if (!opt.body.ok) return { opt };
  const cd = clientData('webauthn.get', opt.body.publicKey.challenge, cdOrigin);
  const a = await assertion(cred, rp, cd, counter);
  const verify = await call('/auth/login/verify', {
    origin,
    body: { challengeId: opt.body.challengeId, credential: { id: b64u(cred.credId), response: {
      clientDataJSON: b64u(cd), ...a } } }
  });
  return { opt, verify };
}

const PAGES = 'https://msr-4096.pages.dev';
const APEX = 'https://msr4096.com';
const WWW = 'https://www.msr4096.com';

// --- CORS ---
for (const origin of [PAGES, APEX, WWW]) {
  const r = await call('/auth/login/options', { method: 'OPTIONS', origin });
  assert(r.headers.get('access-control-allow-origin') === origin, 'CORS OPTIONS echoes ' + origin);
}
{
  const r = await call('/auth/login/options', { method: 'OPTIONS', origin: 'https://evil.example' });
  assert(r.headers.get('access-control-allow-origin') === PAGES, 'CORS disallowed origin not echoed, legacy default');
  assert(r.headers.get('vary') === 'Origin', 'Vary: Origin present');
  const noOrigin = await call('/health', { method: 'GET' });
  assert(noOrigin.headers.get('access-control-allow-origin') === PAGES, 'CORS no origin keeps legacy default');
  const err = await call('/nope', { method: 'GET', origin: APEX });
  assert(err.status === 404 && err.headers.get('access-control-allow-origin') === APEX, 'CORS echoed on error response');
}

// --- RP issuance on register options ---
for (const [origin, rp] of [[PAGES, 'msr-4096.pages.dev'], [APEX, 'msr4096.com'], [WWW, 'msr4096.com']]) {
  const r = await call('/auth/register/options', { body: { username: 'rpcheck', email: 'rpcheck@example.com', name: 'RP' }, origin });
  assert(r.body.ok && r.body.publicKey.rp.id === rp, 'register rpId for ' + origin + ' = ' + rp);
}

// --- allowCredentials filtering: legacy (no rp) vs new-domain credential ---
store.set('user:filteruser', JSON.stringify({
  username: 'filteruser', email: 'filter@example.com', name: 'Filter', tier: 'free', sessionHashes: [],
  credentials: [{ id: 'legacy-cred', method: 'passkey', counter: 1 }, { id: 'new-cred', method: 'passkey', counter: 1, rp: 'msr4096.com' }]
}));
for (const [origin, rp, ids] of [
  [PAGES, 'msr-4096.pages.dev', ['legacy-cred']],
  [APEX, 'msr4096.com', ['new-cred']],
  [WWW, 'msr4096.com', ['new-cred']]
]) {
  const r = await call('/auth/login/options', { body: { username: 'filteruser' }, origin });
  const got = (r.body.publicKey.allowCredentials || []).map(c => c.id);
  assert(r.body.publicKey.rpId === rp && JSON.stringify(got) === JSON.stringify(ids),
    'login options ' + origin + ' rpId=' + rp + ' allowCredentials=' + ids.join(','));
}

// --- full register + login on new domain, rp recorded ---
{
  const { verify, cred } = await register('newdomainuser', APEX);
  assert(verify.status === 200 && verify.body.ok, 'register on msr4096.com succeeds');
  const stored = JSON.parse(store.get('user:newdomainuser'));
  assert(stored.credentials[0].rp === 'msr4096.com', 'new credential records rp msr4096.com');
  const l1 = await login('newdomainuser', APEX, cred, { counter: 1 });
  assert(l1.verify.status === 200 && l1.verify.body.ok, 'login on msr4096.com succeeds');
  const l2 = await login('newdomainuser', WWW, cred, { counter: 2 });
  assert(l2.verify.status === 200 && l2.verify.body.ok, 'login on www.msr4096.com succeeds (apex RP)');
  const l3 = await login('newdomainuser', PAGES, cred, { counter: 3 });
  assert(l3.verify.status === 401, 'new-domain credential rejected on pages.dev');
}

// --- legacy domain still works end to end, credential rejected on new domain ---
{
  const { verify, cred } = await register('legacyuser', PAGES);
  assert(verify.status === 200 && verify.body.ok, 'register on pages.dev succeeds');
  const stored = JSON.parse(store.get('user:legacyuser'));
  assert(stored.credentials[0].rp === 'msr-4096.pages.dev', 'pages.dev credential records legacy rp');
  const l1 = await login('legacyuser', PAGES, cred, { counter: 1 });
  assert(l1.verify.status === 200 && l1.verify.body.ok, 'login on pages.dev succeeds');
  const l2 = await login('legacyuser', APEX, cred, { counter: 2 });
  assert(l2.verify.status === 401, 'legacy credential rejected on msr4096.com');
}

// --- mismatched RP hash / origin binding rejected ---
{
  const badHash = await register('badhashuser', APEX, { rpHash: 'msr-4096.pages.dev' });
  assert(badHash.verify.status === 400 && /rpid/.test(badHash.verify.body.error || ''),
    'register with wrong RP hash rejected');
  const crossOrigin = await register('crossuser', APEX, { cdOrigin: PAGES, rpHash: 'msr-4096.pages.dev' });
  assert(crossOrigin.verify.status === 400 && /origin/.test(crossOrigin.verify.body.error || ''),
    'register clientData origin not matching pending RP rejected');
  const evil = await register('eviluser', APEX, { cdOrigin: 'https://evil.example' });
  assert(evil.verify.status === 400 && /origin/.test(evil.verify.body.error || ''),
    'register disallowed clientData origin rejected');
}

// --- recovery re-enrollment on new domain records rp ---
{
  const token = 'recovery-session-token';
  store.set('user:recoveruser', JSON.stringify({
    username: 'recoveruser', email: 'recover@example.com', name: 'Recover', tier: 'free',
    credentials: [{ id: 'old-legacy', method: 'passkey', counter: 1 }],
    sessionHashes: [await hashHex(token)]
  }));
  const { verify } = await register('recoveruser', APEX, { recoveryToken: token });
  assert(verify.status === 200 && verify.body.ok && verify.body.recovered === true,
    'recovery re-enrollment on msr4096.com succeeds');
  const stored = JSON.parse(store.get('user:recoveruser'));
  assert(stored.credentials.length === 2 && stored.credentials[1].rp === 'msr4096.com',
    'recovery credential records rp msr4096.com, legacy credential kept');
}

console.log('DUAL-DOMAIN HARNESS: ' + pass + ' pass, ' + fail + ' fail');
if (fail) process.exit(1);
