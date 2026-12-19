import worker, { RateLimiter } from '../worker/src/index.js';
const enc = new TextEncoder();
const b64u = b => Buffer.from(b).toString('base64url');
async function recHash(phrase) {
  const salt = b64u(crypto.getRandomValues(new Uint8Array(16)));
  const key = await crypto.subtle.importKey('raw', enc.encode(phrase), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: Buffer.from(salt, 'base64url'), iterations: 100000, hash: 'SHA-256' }, key, 256);
  return salt + ':' + b64u(new Uint8Array(bits));
}
function makeEnv() {
  const kv = new Map(); const dos = new Map();
  return {
    MSR96_KV: {
      get: async k => kv.has(k) ? kv.get(k) : null,
      put: async (k, v) => { kv.set(k, v); },
      delete: async k => { kv.delete(k); },
      list: async ({ prefix }) => ({ keys: [...kv.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })) })
    },
    RATE_LIMITER: {
      idFromName: n => n,
      get: n => {
        if (!dos.has(n)) { const store = new Map(); dos.set(n, new RateLimiter({ storage: { get: async k => store.get(k), put: async (k, v) => store.set(k, v), delete: async k => store.delete(k) } })); }
        return dos.get(n);
      }
    }
  };
}
const PHRASE = 'amber-arrow-atlas-breeze-cinder-cobalt-comet-copper-delta-ember-falcon-forest';
async function seed(env) {
  const user = { username: 'harnessuser', email: 'harness@example.com', name: 'Harness', phone: '', tier: 'free', created: new Date().toISOString(), credentials: [{ id: 'x', method: 'device' }], sessionHashes: [], recoveryHash: await recHash(PHRASE), codeHash: 'x' };
  await env.MSR96_KV.put('user:harnessuser', JSON.stringify(user));
}
async function recover(env, phrase, identifier = 'HarnessUser') {
  const req = new Request('https://worker.test/auth/recover', { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9', origin: 'https://msr-4096.pages.dev' }, body: JSON.stringify({ identifier, recovery_phrase: phrase }) });
  const res = await worker.fetch(req, env);
  return { status: res.status, body: await res.json() };
}
function assert(cond, label) { if (!cond) throw new Error('FAIL: ' + label); console.log('PASS:', label); }
for (const [label, variant] of [
  ['hyphen phrase verifies', PHRASE],
  ['space phrase verifies', PHRASE.replaceAll('-', ' ')],
  ['uppercase space phrase verifies', PHRASE.replaceAll('-', ' ').toUpperCase()],
  ['combined line paste verifies', 'One-time code: MSR96-ABCDEFG | Recovery phrase: ' + PHRASE.replaceAll('-', ' ')]
]) {
  const env = makeEnv(); await seed(env);
  const r = await recover(env, variant);
  assert(r.status === 200 && r.body.ok && r.body.recovery_phrase && r.body.recovery_phrase !== PHRASE, label + ' (rotated, status ' + r.status + ')');
}
{
  const env = makeEnv(); await seed(env);
  const r = await recover(env, 'amber-arrow-atlas-breeze-cinder-cobalt-comet-copper-delta-ember-falcon-wrong');
  assert(r.status === 401, 'wrong phrase rejected 401 (got ' + r.status + ')');
}
{
  const env = makeEnv(); await seed(env);
  for (let i = 0; i < 4; i++) await recover(env, 'wrong-phrase-' + i);
  const ok = await recover(env, PHRASE.replaceAll('-', ' '));
  assert(ok.status === 200, 'correct phrase after 4 wrong attempts succeeds');
  let last;
  for (let i = 0; i < 6; i++) last = await recover(env, 'wrong-again-' + i);
  assert(last.status === 429, 'rate limit resets on success then limits again at 429 (got ' + last.status + ')');
}
{ const env=makeEnv(); await seed(env); const r=await recover(env, PHRASE.replaceAll('-',' ')); assert(r.status===200 && r.body.username==='harnessuser' && r.body.profile && r.body.profile.username==='harnessuser' && r.body.one_time_code && r.body.recovery_phrase, 'recovery success response has username, profile.username, code and phrase'); const fs=await import('node:fs'); const src=fs.readFileSync(new URL('../js/signin-page.js', import.meta.url),'utf8'); assert(src.includes('(j.profile||j).username') && !src.includes('encodeURIComponent(j.profile'), 'frontend recovery rendering is null-safe for profile'); assert(src.includes("step2Group.forEach(function (el) { el.style.display = 'none'; });"), 'return login hides add-device buttons'); assert(src.includes('Cannot read properties'), 'raw JS errors are mapped to friendly text'); } console.log('ALL RECOVERY HARNESS TESTS PASSED');































































