const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('Nepali pages use the corrected calendar asset and clear public guidance', () => {
  const converter = read('calculators/nepali-date-converter.html');
  const difference = read('calculators/nepali-date-difference-calculator.html');
  for (const page of [converter, difference]) assert.match(page, /nepali-date-converter\.umd\.js\?v=20270102-1/);
  assert.doesNotMatch(converter, /UNVERIFIED|<code>\/assets\/js\/nepali-date-converter\.umd\.js<\/code>/);
  assert.match(converter, /second published calendar dataset/);
  assert.match(converter, /issuing office/);
});

test('alimony general currency symbols and mobile mode layout', () => {
  const page = read('calculators/alimony-calculator.html');
  for (const symbol of ['₹', '$', '£', '€', 'C$', 'A$', 'AED']) assert.ok(page.includes(`value="${symbol}"`));
  assert.match(page, /flex-wrap:wrap/);
  assert.match(page, /money\(amount, currency\)/);
  assert.doesNotMatch(page, /bot protection|not opened independently|should not be used until/i);
});

test('work-hours starts in 12-hour mode and accepts hour-only AM/PM input', () => {
  const page = read('calculators/work-hours-calculator.html');
  assert.match(page, /<option value="12" selected>/);
  assert.match(page, /value = '09:00 AM'/);
  assert.match(page, /value = '05:30 PM'/);
  const timePattern = /^(0?[1-9]|1[0-2])(?::([0-5]\d)(?::([0-5]\d))?)?\s*(AM|PM)$/i;
  for (const valid of ['9 AM', '9am', '5:30pm', '09:00 AM', '05:30 PM']) assert.ok(timePattern.test(valid), valid);
  assert.match(page, /\?::\(\[0-5\]\\d\)/);
});

test('AHT hides unused call-center result cards and reverse time accepts bare hours', () => {
  const aht = read('calculators/aht-calculator.html');
  const decimal = read('calculators/decimal-hours-converter.html');
  assert.match(aht, /id="varianceBox"/);
  assert.match(aht, /id="speedBox"/);
  assert.match(aht, /\$\('varianceBox'\)\.hidden = isCalls/);
  assert.match(aht, /\$\('speedBox'\)\.hidden = isCalls/);
  const reversePattern = /^(\d+)\s*(?::\s*(\d{1,2})|h(?:\s*(\d{1,2})\s*m?)?)?$/i;
  for (const valid of ['8h', '8', '8:00', '8h30m']) assert.ok(reversePattern.test(valid), valid);
  assert.match(decimal, /minutes >= 60/);
});
