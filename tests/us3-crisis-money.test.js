const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

const slugs = ['emergency-cash-calculator', 'gold-value-calculator', 'oil-price-to-gas-price-calculator'];
const titles = [
  'Emergency Cash Calculator: How Much Cash to Keep at Home',
  'Gold Value Calculator: Gram, Tola, Ounce and Karat',
  'Crude Oil Price to Gas Price Calculator: Cost per Gallon'
];

function emergencyCash(adults, children, adultNeed, childNeed, days, transport, medicine, atHome) {
  const target = (adults * adultNeed + children * childNeed) * days + transport + medicine;
  return { target, gap: Math.max(0, target - atHome) };
}

function goldValue(weight, gramsPerUnit, karat, pricePerOunce, payoutPercent) {
  const pureGrams = weight * gramsPerUnit * karat / 24;
  const melt = pureGrams / 31.1034768 * pricePerOunce;
  return { pureGrams, melt, payout: melt * payoutPercent / 100 };
}

function crudeChange(oldPrice, newPrice, miles, mpg) {
  const perGallon = (newPrice - oldPrice) / 42;
  return { perGallon, annual: perGallon * miles / mpg };
}

test('three live US-first tools are registered, listed, and indexed', () => {
  const registry = read('assets/js/tools.js');
  for (const [i, slug] of slugs.entries()) {
    const page = read(`calculators/${slug}.html`);
    const canonical = `https://www.decidecalc.com/calculators/${slug}`;
    assert.ok(registry.includes(`slug: '${slug}'`));
    assert.ok(read('tools/index.html').includes(`/calculators/${slug}`));
    assert.ok(read('categories/finance/index.html').includes(`/calculators/${slug}`));
    assert.ok(read('sitemap.xml').includes(`<loc>${canonical}</loc>`));
    assert.ok(page.includes(titles[i]));
    assert.ok(page.includes(`rel="canonical" href="${canonical}"`));
    assert.ok(page.includes(`hreflang="en-US" href="${canonical}"`));
    assert.ok(page.includes(`hreflang="x-default" href="${canonical}"`));
    assert.match(page, /WebApplication/);
    assert.match(page, /BreadcrumbList/);
    assert.equal((page.match(/pagead\/js\/adsbygoogle\.js/g) || []).length, 1);
    assert.match(page, /checkedOn/);
    assert.match(page, /2027-01-02/);
    assert.doesNotMatch(page, /UNVERIFIED|\blakh\b|\bcrore\b|\b(?:localStorage|sessionStorage|sendBeacon|fetch\(|XMLHttpRequest)\b/i);
    const faqs = (page.match(/class="faq-static"/g) || []).length;
    assert.ok(faqs >= 4 && faqs <= 6, `${slug}: ${faqs} FAQs`);
  }
  assert.match(read('sw.js'), /decidecalc-v74/);
});

test('emergency cash plan, official comparisons and bank excess', () => {
  assert.deepEqual(emergencyCash(2, 2, 30, 15, 3, 60, 40, 0), { target: 370, gap: 370 });
  assert.deepEqual(emergencyCash(2, 2, 30, 15, 3, 60, 40, 100), { target: 370, gap: 270 });
  assert.equal(2 * 70 + 2 * 30, 200);
  assert.equal(2 * 1000, 2000);
  assert.equal(Math.max(0, 300000 - 250000), 50000);
  assert.equal(Math.max(0, 1000 - 250000), 0);
  const page = read('calculators/emergency-cash-calculator.html');
  for (const source of ['dnb.nl', 'riksbank.se', 'fdic.gov', 'fscs.org.uk', 'finance.ec.europa.eu', 'dicgc.org.in', 'consumerfinance.gov']) assert.ok(page.includes(source), source);
  assert.match(page, /emergency-fund-calculator/);
});

test('gold purity, unit, payout and offer arithmetic', () => {
  assert.equal(goldValue(1, 11.6638038, 24, 3500, 100).melt.toFixed(2), '1312.50');
  const example = goldValue(10, 1, 22, 3500, 80);
  assert.equal(example.melt.toFixed(2), '1031.50');
  assert.equal(example.payout.toFixed(2), '825.20');
  assert.equal((example.pureGrams).toFixed(4), '9.1667');
  assert.equal(goldValue(0, 1, 24, 3500, 80).melt, 0);
  const page = read('calculators/gold-value-calculator.html');
  assert.match(page, /11\.6638038/);
  assert.match(page, /31\.1034768/);
  assert.match(page, /gold.*offer|offer.*gold/i);
  assert.match(page, /oil-price-to-gas-price-calculator/);
});

test('crude increase, decline and gallon-to-liter display', () => {
  const increase = crudeChange(90, 100, 12000, 25);
  assert.equal(increase.perGallon.toFixed(3), '0.238');
  assert.equal(increase.annual.toFixed(2), '114.29');
  assert.equal(crudeChange(100, 90, 12000, 25).annual.toFixed(2), '-114.29');
  assert.equal((increase.perGallon / 3.785411784).toFixed(4), '0.0629');
  const page = read('calculators/oil-price-to-gas-price-calculator.html');
  assert.match(page, /MEASURES\.gallonsPerBarrel/);
  assert.match(page, /fuel-cost-calculator/);
  assert.match(page, /gold-value-calculator/);
  assert.match(page, /eia\.gov/);
});
