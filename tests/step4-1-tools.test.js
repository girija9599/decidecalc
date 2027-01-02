const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const NepaliDate = require('../assets/js/nepali-date-converter.umd.js');

const root = path.join(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const dateText = (ad) => [ad.year, String(ad.month + 1).padStart(2, '0'), String(ad.date).padStart(2, '0')].join('-');
const nepaliPage = read('calculators/nepali-date-converter.html');
const xirrPage = read('calculators/xirr-calculator.html');

test('both tools have pages, registry entries, canonical URLs and sitemap entries', () => {
  for (const slug of ['nepali-date-converter', 'xirr-calculator']) {
    const url = `https://www.decidecalc.com/calculators/${slug}`;
    assert.match(read('assets/js/tools.js'), new RegExp(`slug: '${slug}'`));
    assert.match(read(`calculators/${slug}.html`), new RegExp(`<link rel="canonical" href="${url}"`));
    assert.ok(read('sitemap.xml').includes(`<loc>${url}</loc>`));
    assert.ok(read('tools/index.html').includes(`/calculators/${slug}`));
  }
  assert.match(read('sw.js'), /decidecalc-v70/);
});

test('Bikram Sambat 1 Baisakh 2080 corresponds to 14 April 2023, both directions', () => {
  assert.equal(dateText(new NepaliDate(2080, 0, 1).getAD()), '2023-04-14');
  const bs = new NepaliDate(new Date(Date.UTC(2023, 3, 14))).getBS();
  assert.deepEqual([bs.year, bs.month, bs.date], [2080, 0, 1]);
});

test('calendar endpoints and month-by-month round trips', () => {
  assert.equal(dateText(new NepaliDate(2000, 0, 1).getAD()), '1943-04-14');
  assert.equal(dateText(new NepaliDate(2090, 11, 30).getAD()), '2034-04-13');
  for (let year = 2000; year <= 2090; year++) {
    for (let month = 0; month < 12; month++) {
      const ad = new NepaliDate(year, month, 1).getAD();
      const bs = new NepaliDate(new Date(Date.UTC(ad.year, ad.month, ad.date))).getBS();
      assert.deepEqual([bs.year, bs.month, bs.date], [year, month, 1]);
    }
  }
});

test('conversion page checks malformed, unsupported and invalid calendar dates', () => {
  assert.match(nepaliPage, /new ND\(y, m, d\)/);
  assert.match(nepaliPage, /d > length/);
  assert.match(nepaliPage, /value < FIRST_AD \|\| value > LAST_AD/);
  assert.match(nepaliPage, /date\.getFullYear\(\) !== y/);
  assert.match(nepaliPage, /if \(y === 2090 && m === 11\) return 30/);
  assert.match(nepaliPage, /<details class="faq-static">/);
});

test('XIRR one-year worked examples have 10% gain and 10% loss', () => {
  const start = Date.UTC(2025, 0, 1), end = Date.UTC(2026, 0, 1);
  const years = (end - start) / 86400000 / 365;
  assert.equal(years, 1);
  assert.equal(Math.round((Math.pow(1100 / 1000, 1 / years) - 1) * 10000) / 100, 10);
  assert.equal(Math.round((Math.pow(900 / 1000, 1 / years) - 1) * 10000) / 100, -10);
  assert.match(xirrPage, /function npvSign\(/);
  assert.match(xirrPage, /function solve\(/);
  assert.match(xirrPage, /Math\.expm1\(roots\[0\]\)/);
});

test('XIRR uses actual dates and rejects invalid and single-sign cash flows', () => {
  assert.match(xirrPage, /Date\.UTC\(parts\[0\], parts\[1\] - 1, parts\[2\]\)/);
  assert.match(xirrPage, /if \(terminalDate <= latest\)/);
  assert.match(xirrPage, /Include at least one negative investment and one positive receipt/);
  assert.match(xirrPage, /Enter a nonzero signed amount/);
  assert.match(xirrPage, /roots\.length > 1/);
});
