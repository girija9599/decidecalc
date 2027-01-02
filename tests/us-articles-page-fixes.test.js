const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

for (const slug of ['emergency-cash-calculator', 'gold-value-calculator', 'oil-price-to-gas-price-calculator']) {
  test(`${slug} emits one FAQPage from its visible FAQ wording`, () => {
    const page = read(`calculators/${slug}.html`);
    assert.equal((page.match(/'@type': 'FAQPage'/g) || []).length, 1);
    assert.match(page, /querySelectorAll\('\.faq-static'\)/);
    assert.match(page, /querySelector\('summary'\)\.textContent\.trim\(\)/);
    assert.match(page, /querySelector\('\.faq-a'\)\.textContent\.trim\(\)/);
    assert.equal((page.match(/<details class="faq-static">/g) || []).length >= 4, true);
  });
}

test('bank source uses a concise linked insurer name', () => {
  const page = read('calculators/emergency-cash-calculator.html');
  for (const name of ['FDIC', 'FSCS', 'DICGC', 'EU deposit guarantee schemes']) assert.ok(page.includes(`label: '${name}'`));
  assert.match(page, /source\.href = rule\.sourceUrl/);
  assert.match(page, /source\.textContent = rule\.label/);
  assert.doesNotMatch(page, /'Source: ' \+ rule\.sourceUrl/);
});

test('gold result names its selected weight unit in both result modes', () => {
  const page = read('calculators/gold-value-calculator.html');
  assert.match(page, /weightUnits\[byId\('weightUnit'\)\.value\]/);
  assert.doesNotMatch(page, /' selected units × '/);
  assert.match(page, /'tola', 'tolas'/);
  assert.match(page, /'gram', 'grams'/);
});
