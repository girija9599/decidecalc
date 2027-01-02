const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const overtimePage = read('calculators/overtime-calculator.html');
const salaryPage = read('calculators/salary-to-hourly-calculator.html');

function qualifiedPremium(rate, regular, overtime, weeks) {
  return .5 * rate * Math.min(overtime, Math.max(0, regular + overtime - 40)) * weeks;
}
function deduction(premium, magi, joint = false, reported = premium) {
  const cap = joint ? 25000 : 12500, threshold = joint ? 300000 : 150000;
  return Math.max(0, Math.min(premium, reported, cap) - Math.floor(Math.max(0, magi - threshold) / 1000) * 100);
}

test('both tools have US canonical, alternates, schema setup, listings and sitemap', () => {
  for (const slug of ['overtime-calculator', 'salary-to-hourly-calculator']) {
    const page = read(`calculators/${slug}.html`), url = `https://www.decidecalc.com/calculators/${slug}`;
    assert.ok(read('assets/js/tools.js').includes(`slug: '${slug}'`));
    assert.ok(read('sitemap.xml').includes(`<loc>${url}</loc>`));
    assert.ok(read('tools/index.html').includes(`/calculators/${slug}`));
    assert.ok(read('categories/finance/index.html').includes(`/calculators/${slug}`));
    assert.ok(page.includes(`<link rel="canonical" href="${url}">`));
    assert.ok(page.includes(`hreflang="en-US" href="${url}"`));
    assert.ok(page.includes(`hreflang="x-default" href="${url}"`));
    assert.ok(page.includes(`slug: '${slug}'`));
    assert.ok(page.includes('data.offers.priceCurrency = \'USD\''));
    const faqCount = (page.match(/<details class="faq-static">/g) || []).length;
    assert.ok(faqCount >= 4 && faqCount <= 6, `${slug} FAQ count ${faqCount}`);
    assert.equal((page.match(/pagead\/js\/adsbygoogle\.js/g) || []).length, 1);
    assert.equal((page.match(/assets\/js\/ads\.js\?v=/g) || []).length, 1);
    assert.doesNotMatch(page, /UNVERIFIED|\b(?:localStorage|sessionStorage|sendBeacon|fetch\(|XMLHttpRequest)\b/);
  }
  assert.match(read('sw.js'), /decidecalc-v74/);
});

test('weekly gross pay and qualified half-time premium', () => {
  const rate = 25, regular = 40, overtime = 10, weeks = 50;
  assert.equal(rate * regular + rate * 1.5 * overtime, 1375);
  assert.equal(qualifiedPremium(rate, regular, overtime, weeks), 6250);
  assert.equal(deduction(6250, 100000) * .22, 1375);
  assert.equal(qualifiedPremium(25, 30, 5, 50), 0, 'hours below 40 are not qualifying FLSA overtime');
  assert.equal(qualifiedPremium(25, 38, 10, 50), 5000, 'only hours over 40 count');
  assert.match(overtimePage, /Math\.min\(overtime,Math\.max\(0,regular\+overtime-40\)\)/);
});

test('single filer cap and whole-$1000 MAGI phaseout', () => {
  assert.equal(deduction(15000, 160000), 11500);
  assert.equal(deduction(15000, 150999), 12500);
  assert.equal(deduction(15000, 151000), 12400);
  assert.equal(deduction(35000, 310000, true), 24000);
  assert.equal(deduction(10000, 100000, false, 4000), 4000, 'reported amount caps modeled 2026+ deduction');
  assert.match(overtimePage, /Math\.floor\(Math\.max\(0,magi-threshold\)\/1000\)\*100/);
  assert.match(overtimePage, /W-2 Box 12 Code TT/);
  assert.match(overtimePage, /Social Security or Medicare/);
});

test('salary↔hourly conversion and pay-period equivalents', () => {
  assert.equal((60000 / (40 * 52)).toFixed(2), '28.85');
  assert.equal(25 * 40 * 52, 52000);
  assert.equal(60000 / 24, 2500);
  assert.equal(60000 / 12, 5000);
  assert.match(salaryPage, /Array\.from\(\{ length: 8 \}/);
  assert.match(salaryPage, /const hourly = 15 \+ index \* 5/);
  assert.match(salaryPage, /id="rBiweekly"/);
  assert.match(salaryPage, /id="rSemi"/);
  assert.match(salaryPage, /id="rMonthly"/);
});
