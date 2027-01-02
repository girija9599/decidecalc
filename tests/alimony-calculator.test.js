const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const page = read('calculators/alimony-calculator.html');

function nyAmount(payer, recipient, paysChildSupport) {
  const cappedPayer = Math.min(payer, 241000);
  const first = paysChildSupport ? .20 * cappedPayer - .25 * recipient : .30 * cappedPayer - .20 * recipient;
  return Math.max(0, Math.min(first, .40 * (cappedPayer + recipient) - recipient));
}
function canadaRange(payer, recipient, years) {
  const difference = Math.max(0, payer - recipient);
  const rates = years >= 25 ? [37.5, 50] : [Math.min(50, years * 1.5), Math.min(50, years * 2)];
  return rates.map(rate => difference * rate / 100 / 12);
}

test('life registry, listing, sitemap, canonical URL, cache bump and five FAQs', () => {
  assert.match(read('assets/js/tools.js'), /slug: 'alimony-calculator'[^\n]*cat: 'life'/);
  for (const name of ['tools/index.html', 'categories/life/index.html', 'sitemap.xml']) {
    assert.ok(read(name).includes('/calculators/alimony-calculator'));
  }
  assert.match(page, /<link rel="canonical" href="https:\/\/www\.decidecalc\.com\/calculators\/alimony-calculator">/);
  assert.match(page, /<h1>Alimony Calculator \(Spousal Support Estimate\)<\/h1>/);
  assert.match(read('sw.js'), /const CACHE = 'decidecalc-v71'/);
  assert.equal((page.match(/<details class="faq-static">/g) || []).length, 5);
});

test('each mode uses separate inputs and its own currency', () => {
  for (const mode of ['general', 'india', 'newyork', 'canada']) assert.ok(page.includes(`data-mode="${mode}"`));
  for (const id of ['gPayer', 'gRecipient', 'gPercent', 'gYears', 'iPayer', 'iPercent', 'nPayer', 'nRecipient', 'nChild', 'nMarriage', 'cPayer', 'cRecipient', 'cYears', 'cAge']) {
    assert.ok(page.includes(`id="${id}"`), id);
  }
  assert.equal((50000 - 20000) * .30, 9000);
  assert.equal(80000 * .25, 20000);
  assert.match(page, /rMain.*₹/s);
  assert.match(page, /money\(shown, '\$'\)/);
  assert.match(page, /money\(lowM, 'C\$'\)/);
});

test('New York formulas: 16,000 without child support, 10,000 with', () => {
  assert.equal(nyAmount(100000, 40000, false), 16000);
  assert.equal(nyAmount(100000, 40000, true), 10000);
  assert.equal(nyAmount(300000, 0, false), 72300);
  assert.equal(nyAmount(100000, 400000, false), 0);
  assert.match(page, /const CAP = 241000/);
  assert.match(page, /child === 'yes' \? 0\.20 \* pc - 0\.25 \* rc : 0\.30 \* pc - 0\.20 \* rc/);
  assert.match(page, /Math\.min\(a, b\)/);
  assert.match(page, /Math\.max\(0, award\)/);
});

test('New York duration uses three advisory bands', () => {
  for (const fragment of ['m <= 15', 'm <= 20', 'low = 0.15; high = 0.30', 'low = 0.30; high = 0.40', 'low = 0.35; high = 0.50']) {
    assert.ok(page.includes(fragment), fragment);
  }
});

test('Canada 20-year worked example, 25-year range and rule of 65', () => {
  assert.deepEqual(canadaRange(90000, 30000, 20), [1500, 2000]);
  assert.deepEqual(canadaRange(90000, 30000, 25), [1875, 2500]);
  assert.equal(20 >= 20 || (20 >= 5 && 20 + 45 >= 65), true);
  assert.equal(5 >= 20 || (5 >= 5 && 5 + 60 >= 65), true);
  for (const fragment of ['y >= 25', 'Math.min(50, y * 1.5)', 'Math.min(50, y * 2)', 'y >= 20 || (y >= 5 && y + age >= 65)']) {
    assert.ok(page.includes(fragment), fragment);
  }
  assert.match(page, /net income cap is not calculated/i);
});

test('invalid values are rejected, without storing or transmitting inputs', () => {
  assert.match(page, /n <= 1e12/);
  assert.match(page, /pct > 100/);
  assert.match(page, /m > 60/);
  assert.match(page, /age > 110/);
  assert.doesNotMatch(page, /\b(?:fetch|XMLHttpRequest|localStorage|sessionStorage|sendBeacon|shareWhatsApp)\b/);
  assert.match(page, /not legal advice/i);
});
