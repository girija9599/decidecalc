const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');

function currency(defaultCode, savedCode) {
  const store = savedCode ? { dc_currency: savedCode } : {};
  const window = { DC: { currencyDefault: defaultCode } };
  vm.runInNewContext(read('assets/js/dc-currency.js'), {
    window,
    localStorage: { getItem: (key) => store[key] || null, setItem: (key, value) => { store[key] = value; } }
  });
  return window.DC.emiCore.get().c;
}

test('only the three US pages choose USD without a saved currency', () => {
  for (const slug of ['mortgage-calculator', 'take-home-pay-calculator', 'sales-tax-calculator']) {
    const page = read(`calculators/${slug}.html`);
    assert.match(page, /DC\.currencyDefault = 'USD';<\/script>\s*<script src="\/assets\/js\/dc-currency\.js\?v=20260913-8"/);
  }
  assert.equal(currency('USD'), 'USD');
  assert.equal(currency('USD', 'EUR'), 'EUR');
  assert.equal(currency(undefined), 'INR');
  assert.doesNotMatch(read('calculators/emi-calculator.html'), /DC\.currencyDefault/);
});

test('take-home-pay schema FAQs match visible FAQ questions', () => {
  const page = read('calculators/take-home-pay-calculator.html');
  const visible = [...page.matchAll(/<details class="faq-static"><summary>([^<]+)<\/summary>/g)].map(m => m[1]);
  const data = [...page.matchAll(/\{ q: '([^']+)'/g)].map(m => m[1]);
  assert.deepEqual(data, visible);
  assert.equal(visible.length, 6);
  assert.doesNotMatch(page.slice(page.indexOf('DC.page ='), page.indexOf('DC.initCalcPage()')), /monthly payment|amortization/i);
});

test('overtime wording describes deduction and employment-valid SSN', () => {
  const page = read('calculators/overtime-calculator.html');
  assert.match(page, /<meta name="description" content="[^"]*no tax on overtime/i);
  assert.match(page, /<h2>"No tax on overtime": what it really means<\/h2>/);
  assert.match(page, /<summary>Is "no tax on overtime" a full exemption\?<\/summary>/);
  assert.match(page, /Social Security number (?:that is )?valid for employment/);
  assert.match(page, /deduction, not a full exemption/);
});

test('footer uses live registry count with 138-tool fallback', () => {
  assert.match(read('assets/js/layout.js'), /View All ' \+ \(DC\.tools \? DC\.tools\.length : 138\) \+ ' Tools/);
  assert.match(read('sw.js'), /decidecalc-v74/);
});
