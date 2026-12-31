// scripts/enable-auto-ads.js — run: node scripts/enable-auto-ads.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const CLIENT = 'ca-pub-3027138458482943';
const TAG = '  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + CLIENT + '" crossorigin="anonymous"></script>';
const META = /<meta name="google-adsense-account" content="ca-pub-3027138458482943"\s*\/?>/;
// No ads on error, form, legal and template pages.
const SKIP = new Set(['404.html', '_tool-template.html', 'contact.html', 'privacy.html', 'terms.html', 'cookie-policy.html']);
let added = 0, already = 0, skipped = [], problem = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { walk(full); continue; }
    if (!e.name.endsWith('.html')) continue;
    const rel = path.relative(ROOT, full).split(path.sep).join('/');
    if (SKIP.has(rel)) { skipped.push(rel); continue; }
    const html = fs.readFileSync(full, 'utf8');
    if (html.includes('adsbygoogle.js')) { already++; continue; }
    if (!META.test(html)) { problem.push(rel); continue; }
    const eol = html.includes('\r\n') ? '\r\n' : '\n';
    fs.writeFileSync(full, html.replace(META, m => m + eol + TAG));
    added++;
  }
})(ROOT);
console.log({ added, already, skipped, problem });
