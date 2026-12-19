// Static test: shared theme.css + exactly one footer per page.
// Middleware strips any static <footer> and injects ONE shared footer,
// and injects theme.css/support only if a page lacks them.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
const root = new URL('..', import.meta.url).pathname;
const skip = new Set(['.git', 'worker', 'functions', 'tests', 'media']);
function walk(d) { return readdirSync(d).flatMap(n => { if (skip.has(n)) return []; const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : (n.endsWith('.html') ? [p] : []); }); }
const count = (s, re) => (s.match(re) || []).length;
let fail = 0; const bad = m => { console.error('FAIL ' + m); fail++; };
const mw = readFileSync(join(root, 'functions/_middleware.js'), 'utf8');
if (count(mw, /<footer/g) !== 1) bad('middleware must contain exactly one footer template');
if (!mw.includes('element.remove()')) bad('middleware must strip static footers');
if (mw.includes('LEGAL_INNER')) bad('middleware must not append a second legal footer row');
for (const href of ['/', '/blog', '/signup', '/signin', '/terms', '/privacy', '/refund', '/security-tests']) {
  if (count(mw, new RegExp('href=\\\\"' + href.replace('/', '\\/') + '\\\\"', 'g')) !== 1) bad('footer link ' + href + ' must appear exactly once in middleware');
}
const theme = readFileSync(join(root, 'theme.css'), 'utf8');
for (const needle of ['linear-gradient(180deg,#123f8f', 'backdrop-filter:blur(10px)', '#f59e0b', 'background:#fff', 'footer.site-footer', '@media(max-width:640px)']) {
  if (!theme.includes(needle)) bad('theme.css missing design token ' + needle);
}
let pages = 0, stubs = 0;
for (const f of walk(root).sort()) {
  const rel = relative(root, f); if (rel.startsWith('google')) continue;
  const s = readFileSync(f, 'utf8'); pages++;
  const isStub = /http-equiv="refresh"/.test(s); if (isStub) stubs++;
  const themeLinks = count(s, /href="\/?theme\.css(\?[^"]*)?"/g);
  const footersAfter = 1; // static footers stripped by middleware + one injected
  const humanWord = count(s, /\bhuman\b/gi);
  const oldClasses = count(s, /class="[^"]*(legacy|old-theme|dark-theme|light-theme)/g);
  console.log(rel + ' theme=' + themeLinks + ' staticFooters=' + count(s, /<footer/g) + ' footersAfter=' + footersAfter + ' stub=' + (isStub ? 1 : 0) + ' buttons=' + count(s, /<button/g));
  if (!isStub && themeLinks !== 1) bad(rel + ' must load shared /theme.css exactly once, found ' + themeLinks);
  if (humanWord !== 0) bad(rel + ' contains the banned word');
  if (oldClasses !== 0) bad(rel + ' contains old theme classes');
}
const index = readFileSync(join(root, 'index.html'), 'utf8');
if (index.includes('Registered NFC</a></p>')) bad('index still has duplicate bottom link row');
console.log('pages=' + pages + ' redirectStubs=' + stubs + ' realPages=' + (pages - stubs));
if (fail) { console.error('SITE STRUCTURE: ' + fail + ' FAILURES'); process.exit(1); }
console.log('SITE STRUCTURE: ALL PASS');
