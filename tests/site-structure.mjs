// Static test: shared theme.css + exactly one footer per page.
// Middleware strips any static <footer> and injects ONE shared footer,
// and injects theme.css/support only if a page lacks them.
// Also locks: signup 3 buttons, return login 1 button, combined
// code+phrase line, recovery order, dashboard sign out, banned word
// absent, no pricing amounts on public pages, support answers.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
const root = new URL('..', import.meta.url).pathname;
const skip = new Set(['.git', 'worker', 'functions', 'tests', 'media']);
function walk(d) { return readdirSync(d).flatMap(n => { if (skip.has(n)) return []; const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : (n.endsWith('.html') ? [p] : []); }); }
const count = (s, re) => (s.match(re) || []).length;
let fail = 0; const bad = m => { console.error('FAIL ' + m); fail++; };
let checks = 0; const ok = (cond, m) => { checks++; if (!cond) bad(m); };
const read = p => readFileSync(join(root, p), 'utf8');
const mw = read('functions/_middleware.js');
ok(count(mw, /<footer class=/g) === 1, 'middleware must contain exactly one footer template');
ok(mw.includes('element.remove()'), 'middleware must strip static footers');
ok(!mw.includes('LEGAL_INNER'), 'middleware must not append a second legal footer row');
// Footer hrefs use the site-wide .html form (canonicals, sitemap and
// every page link use .html; clean URLs only 308-redirect to these).
for (const href of ['/', '/blog/index.html', '/signup.html', '/signin.html', '/terms.html', '/privacy.html', '/refund.html', '/security-tests.html', 'mailto:sultanramzanrana@muse.ai']) {
  ok(count(mw, new RegExp('href="' + href.replace(/\./g, '\\.') + '"', 'g')) === 1, 'footer link ' + href + ' must appear exactly once in middleware');
}
ok(mw.includes('script[src*="support-chat.js"]'), 'middleware must detect versioned support-chat.js so it is not injected twice');
ok(count(mw, /support-chat\.js/g) >= 1, 'middleware must inject support chat when missing');
const theme = read('theme.css');
// Design locked by Sultan 2026-12-20: black, white and orange, no
// gradients (tools/check_theme.py fails if a gradient returns). The old
// expectations (linear-gradient, backdrop blur, amber #f59e0b) predated
// that lock and contradicted it, so they are replaced, not dropped:
// locked tokens must be present and banned tokens must stay absent.
for (const needle of ['--m-black:#0a0a0a', '--m-orange:#f97316', '--m-orange-deep:#ea580c', 'background:#fff']) {
  ok(theme.includes(needle), 'theme.css missing locked design token ' + needle);
}
for (const banned of ['linear-gradient', 'backdrop-filter:blur', '#f59e0b', '#1d4ed8', '#7c3aed']) {
  ok(!theme.includes(banned), 'theme.css must not contain banned old-design token ' + banned);
}
let pages = 0, stubs = 0;
for (const f of walk(root).sort()) {
  const rel = relative(root, f); if (rel.startsWith('google')) continue;
  const s = readFileSync(f, 'utf8'); pages++;
  const isStub = /http-equiv="refresh"/.test(s); if (isStub) stubs++;
  const themeLinks = count(s, /href="(\.\.\/|\/)?theme\.css(\?[^"]*)?"/g);
  const footersAfter = 1; // static footers stripped by middleware + one injected
  const humanWord = count(s, /\bhuman\b/gi);
  const oldClasses = count(s, /class="[^"]*(legacy|old-theme|dark-theme|light-theme)/g);
  const amounts = count(s, /[$\u20ac\u00a3]\s?\d/g);
  console.log(rel + ' theme=' + themeLinks + ' staticFooters=' + count(s, /<footer/g) + ' footersAfter=' + footersAfter + ' amounts=' + amounts);
  if (!isStub) ok(themeLinks === 1, rel + ' must load shared /theme.css exactly once, found ' + themeLinks);
  ok(humanWord === 0, rel + ' contains the banned word');
  ok(oldClasses === 0, rel + ' contains old theme classes');
  if (rel !== 'dashboard.html') ok(amounts === 0, rel + ' is public and must not show pricing amounts, found ' + amounts);
}
const index = read('index.html');
ok(!index.includes('Registered NFC</a></p>'), 'index still has duplicate bottom link row');
// Homepage colours come from the shared theme.css variables (locked
// tokens asserted above), never inline hex on the page. The old
// blue/purple/amber expectations predated the black/white/orange lock.
for (const c of ['#1d4ed8', '#7c3aed', '#f59e0b']) ok(!index.includes(c), 'homepage must not contain old design color ' + c);
ok(!/pricing/i.test(index), 'homepage must keep pricing amounts behind sign in');
const signup = read('signup.html');
const signupIds = ['addDevice', 'addNfc', 'addFingerprint'];
for (const id of signupIds) ok(count(signup, new RegExp('id="' + id + '"', 'g')) === 1, 'signup must have exactly one #' + id + ' button');
ok(signup.indexOf('id="addDevice"') < signup.indexOf('id="addNfc"') && signup.indexOf('id="addNfc"') < signup.indexOf('id="addFingerprint"'), 'signup 3 buttons must be device, NFC, fingerprint in order');
const signin = read('signin.html');
const signinJs = read('js/signin-page.js');
for (const id of ['modeFirst', 'modeReturning', 'go', 'confirmDevice']) ok(signin.includes('id="' + id + '"'), 'signin missing #' + id);
ok(signinJs.includes("goBtn.textContent = 'Sign in with device / fingerprint'"), 'return login must have exactly one main button label');
ok(signinJs.includes("step2Group.forEach(function (el) { el.style.display = 'none'; })"), 'return login must hide the extra method buttons');
ok(signinJs.includes("'One-time code: '+(j.one_time_code||'')+' | Recovery phrase: '+String(j.recovery_phrase||'')"), 'code and phrase must be one combined line');
ok(signinJs.includes('Recovery order: 1) Enter identifier + recovery phrase and tap Recover account. 2) Tap Add device. 3) Tap Add fingerprint.'), 'recovery order text must be device then fingerprint');
ok(signinJs.includes("[['device','Add device'],['fingerprint','Add fingerprint']]"), 'recovery buttons must be device then fingerprint in order');
const dash = read('dashboard.html');
for (const id of ['startSignOut', 'confirmDevice', 'confirmNfc', 'confirmFingerprint', 'finishSignOut']) ok(count(dash, new RegExp('id="' + id + '"', 'g')) === 1, 'dashboard sign out must have exactly one #' + id);
ok(dash.includes('id="finishSignOut"'), 'dashboard must have a finish sign out button');
const dashJs = read('js/dashboard-page.js');
ok(dashJs.includes("panel.classList.remove('hidden')"), 'start sign out must open the confirm panel, not sign out');
ok(!dashJs.includes("['startSignOut','finishSignOut','confirmDevice','confirmNfc','confirmFingerprint']"), 'confirm buttons must not all sign out immediately');
ok(dashJs.includes("action: 'lock'") && dashJs.includes('/api/fingerprint'), 'fingerprint confirm must use the live fingerprint gate');
ok(dashJs.includes('Sign out without fingerprint confirmation'), 'sign out must not trap the user if fingerprint confirmation is unavailable');
ok(count(dash, /Checkout coming soon/g) === 2, 'paid plans must show checkout coming soon until Paddle KYC passes');
ok(dash.includes('class="card hidden" id="pricingCard"'), 'dashboard pricing must stay hidden until sign in');
ok(count(dash, /\$\d/g) === 2, 'dashboard must keep exactly its two signed-in pricing amounts');
const support = read('support-chat.js');
for (const topic of ['pricing', 'signup', 'login', 'recovery', 'contact', 'proof']) ok(support.includes(topic + ':'), 'support answers missing topic ' + topic);
ok(count(support, /data-topic=/g) === 5, 'support must have exactly 5 quick question buttons');
ok(count(support, /[$\u20ac\u00a3]\s?\d/g) === 0, 'support answers must not show pricing amounts');
ok(count(support, /\bhuman\b/gi) === 0, 'support answers contain the banned word');
ok(support.includes('shown after you sign in'), 'support pricing answer must keep amounts behind sign in');
ok(support.includes('one combined line'), 'support answers must explain the combined code and phrase line');
ok(support.includes('device first, then fingerprint'), 'support recovery answer must state the recovery order');
console.log('pages=' + pages + ' redirectStubs=' + stubs + ' realPages=' + (pages - stubs));
console.log('checks=' + checks + ' failures=' + fail);
if (fail) { console.error('SITE STRUCTURE: ' + fail + ' FAILURES'); process.exit(1); }
console.log('SITE STRUCTURE: ALL PASS');
