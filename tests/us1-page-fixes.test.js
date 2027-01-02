const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (name) => fs.readFileSync(path.join(__dirname, '..', 'calculators', name + '.html'), 'utf8');

const usPages = ['mortgage-calculator', 'paycheck-calculator', 'take-home-pay-calculator', '401k-calculator', 'ira-calculator', 'student-loan-calculator', 'sales-tax-calculator', 'alimony-calculator'];

test('US calculator alternates use en-US and x-default with unchanged canonical URLs', () => {
  for (const slug of usPages) {
    const html = read(slug);
    const url = 'https://www.decidecalc.com/calculators/' + slug;
    assert.ok(html.includes('hreflang="en-US" href="' + url + '"'), slug);
    assert.ok(html.includes('hreflang="x-default" href="' + url + '"'), slug);
    assert.ok(html.includes('<link rel="canonical" href="' + url + '">'), slug);
    assert.ok(!html.includes('hreflang="en-IN"'), slug);
  }
});

test('general alimony defaults to dollars and formats AED with a space', () => {
  const html = read('alimony-calculator');
  assert.match(html, /<option value="\$" selected>\$<\/option>/);
  assert.match(html, /cur === 'AED' \? ' ' : ''/);
});

test('profit margin loss sign precedes symbol; business AED formats with a space', () => {
  const margin = read('profit-margin-calculator');
  const breakeven = read('break-even-calculator');
  assert.match(margin, /\(n < 0 \? '-' : ''\) \+ symbol/);
  assert.match(margin, /symbol === 'AED' \? ' ' : ''/);
  assert.match(breakeven, /sign \+ symbol \+ \(symbol === 'AED' \? ' ' : ''\)/);
});
