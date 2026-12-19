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
{ const env=makeEnv(); await seed(env); const r=await recover(env, PHRASE.replaceAll('-',' ')); assert(r.status===200 && r.body.username==='harnessuser' && r.body.profile && r.body.profile.username==='harnessuser' && r.body.one_time_code && r.body.recovery_phrase, 'recovery success response has username, profile.username, code and phrase'); const fs=await import('node:fs'); const src=fs.readFileSync(new URL('../js/signin-page.js', import.meta.url),'utf8'); assert(src.includes('(j.profile||j).username') && !src.includes('encodeURIComponent(j.profile'), 'frontend recovery rendering is null-safe for profile'); assert(src.includes("step2Group.forEach(function (el) { el.style.display = 'none'; });"), 'return login hides add-device buttons'); assert(src.includes('Cannot read properties'), 'raw JS errors are mapped to friendly text'); } { async function firstSignin(code){ const env=makeEnv(); await seed(env); const u=JSON.parse(await env.MSR96_KV.get('user:harnessuser')); u.codeHash=await recHash('MSR96-FAKE1234'); u.codeExp=Date.now()+3600000; await env.MSR96_KV.put('user:harnessuser',JSON.stringify(u)); const req=new Request('https://worker.test/auth/first-signin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({identifier:'harnessuser',code})}); const res=await worker.fetch(req,env); return {status:res.status,body:await res.json()}; } let r=await firstSignin('One-time code: MSR96-FAKE1234 | Recovery phrase: alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima'); assert(r.status===200,'first login combined line paste extracts code (status '+r.status+')'); r=await firstSignin('MSR96-FAKE1234'); assert(r.status===200,'first login code-only paste works'); r=await firstSignin('  One-time code:   msr96-fake1234   |   Recovery phrase:   ALPHA BRAVO  '); assert(r.status===200,'first login lowercase prefix and extra spaces works'); r=await firstSignin('One-time code: MSR96-WRONG123 | Recovery phrase: alpha bravo'); assert(r.status===401,'first login wrong code in combined line rejected 401'); const env=makeEnv(); await seed(env); const rr=await recover(env,'  One-time code:   msr96-fake1234   |   Recovery phrase:   '+PHRASE.replaceAll('-',' ').toUpperCase()+'  '); assert(rr.status===200,'recovery combined line uppercase phrase and extra spaces verifies'); } { const fs=await import('node:fs'); const src=fs.readFileSync(new URL('../js/signin-page.js', import.meta.url),'utf8'); assert(src.includes('recoveryAddDevice')&&src.includes('recoveryAddFingerprint')&&src.includes('recoveryStatus'),'recovery panel has Add device/Add fingerprint buttons and in-panel status'); assert(src.includes('Recover first: enter your username')&&src.includes("addEventListener('click',function(){addRecoveryPasskey(recoveryState"),'recovery buttons have listeners and prerequisite message'); assert(src.includes('Opening fingerprint prompt')&&src.includes('function showRecoverySuccess'),'recovery buttons give immediate prompt feedback and success rendering exists'); } { const fs=await import('node:fs'); const src=fs.readFileSync(new URL('../js/dashboard-page.js', import.meta.url),'utf8'); assert(src.includes('signOutNow')&&src.includes('startSignOut')&&src.includes("addEventListener('click'"),'dashboard sign out button has listener'); assert(src.includes("sessionStorage.removeItem('msr4096_session')")&&src.includes('/auth/logout'),'sign out clears session and calls worker logout'); assert(src.includes("window.location.href='signin.html?mode=return'")&&src.includes('Signing out...'),'sign out shows feedback and redirects to sign in'); assert(src.includes('copyReferral')&&src.includes('shareReferral'),'dashboard referral buttons wired'); const env=makeEnv(); await seed(env); const req=new Request('https://worker.test/auth/logout',{method:'POST',headers:{authorization:'Bearer fake-token'}}); const res=await worker.fetch(req,env); assert(res.status===200,'worker logout endpoint responds 200'); } console.log('ALL RECOVERY HARNESS TESTS PASSED');































































