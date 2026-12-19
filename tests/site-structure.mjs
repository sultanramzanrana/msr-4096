// Static audit: per-page theme.css, inline styles, footer count, legal links.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
const root = new URL('..', import.meta.url).pathname;
const skip = new Set(['.git', 'worker', 'functions', 'tests', 'media']);
function walk(d) { return readdirSync(d).flatMap(n => { if (skip.has(n)) return []; const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : (n.endsWith('.html') ? [p] : []); }); }
const count = (s, re) => (s.match(re) || []).length;
for (const f of walk(root).sort()) {
  const rel = relative(root, f); if (rel.startsWith('google')) continue;
  const s = readFileSync(f, 'utf8');
  const tail = s.slice(-3000);
  const tailLinks = count(tail, /href="\/(blogs|signin|signup|terms|privacy|refund|security-tests|human|verify)/g);
  console.log(rel + ' theme=' + count(s, /theme\.css/g) + ' styleBlocks=' + count(s, /<style/g) + ' footerTags=' + count(s, /<footer/g) + ' terms=' + count(s, /href="\/terms/g) + ' privacy=' + count(s, /href="\/privacy/g) + ' refund=' + count(s, /href="\/refund/g) + ' tailNavLinks=' + tailLinks + ' support=' + count(s, /support-chat/g) + ' humanWord=' + count(s, /\bhuman\b/gi));
}
const mw = readFileSync(join(root, 'functions/_middleware.js'), 'utf8');
console.log('middleware footerInject=' + count(mw, /<footer/g) + ' legalInner=' + count(mw, /LEGAL_INNER/g));
console.log('AUDIT DONE');

