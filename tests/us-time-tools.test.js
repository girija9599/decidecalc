const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const slugs = ['work-hours-calculator', 'decimal-hours-converter', 'aht-calculator'];
const work = read('calculators/work-hours-calculator.html');
const decimal = read('calculators/decimal-hours-converter.html');
const aht = read('calculators/aht-calculator.html');

function parseClock(value) {
  const parts = value.split(':').map(Number);
  assert.ok(parts.length >= 2 && parts.length <= 3 && parts.every(Number.isInteger));
  return parts[0] * 3600 + parts[1] * 60 + (parts[2] || 0);
}
function shiftSeconds(start, end, breakMinutes) {
  const gross = (parseClock(end) - parseClock(start) + 86400) % 86400;
  if (breakMinutes * 60 > gross) throw Error('Break longer than shift');
  return gross - breakMinutes * 60;
}
function roundedSeconds(exactSeconds, intervalMinutes) {
  const unit = intervalMinutes * 60;
  return unit ? Math.floor((exactSeconds + unit / 2) / unit) * unit : exactSeconds;
}
function weeklyPay(seconds, rate, overtime) {
  const ordinary = Math.min(seconds, 40 * 3600), excess = Math.max(0, seconds - 40 * 3600);
  return rate * (ordinary + excess * (overtime ? 1.5 : 1)) / 3600;
}

test('all three pages have registry entries, canonical URLs, en-US alternates, sitemap and FAQs', () => {
  const registry = read('assets/js/tools.js'), sitemap = read('sitemap.xml');
  for (const slug of slugs) {
    const page = read(`calculators/${slug}.html`), url = `https://www.decidecalc.com/calculators/${slug}`;
    assert.ok(registry.includes(`slug: '${slug}'`));
    assert.ok(page.includes(`<link rel="canonical" href="${url}">`));
    assert.ok(page.includes(`hreflang="en-US" href="${url}"`));
    assert.ok(page.includes(`hreflang="x-default" href="${url}"`));
    assert.ok(sitemap.includes(`<loc>${url}</loc>`));
    assert.ok(read('tools/index.html').includes(`/calculators/${slug}`));
    assert.ok(read('categories/datetime/index.html').includes(`/calculators/${slug}`));
    assert.ok((page.match(/<details class="faq-static">/g) || []).length >= 4);
    assert.equal((page.match(/pagead\/js\/adsbygoogle\.js/g) || []).length, 1);
    assert.equal((page.match(/assets\/js\/ads\.js\?v=/g) || []).length, 1);
    assert.doesNotMatch(page, /\b(?:localStorage|sessionStorage|sendBeacon|fetch\(|XMLHttpRequest|shareWhatsApp)\b/);
  }
  assert.match(read('sw.js'), /decidecalc-v72/);
});

test('weekly shifts, overnight, exact decimals and pay', () => {
  assert.equal(shiftSeconds('09:00', '17:30', 30), 8 * 3600);
  assert.equal(shiftSeconds('22:00', '06:00', 30), 7 * 3600 + 30 * 60);
  assert.equal(weeklyPay(7.5 * 3600, 18, false), 135);
  assert.throws(() => shiftSeconds('09:00', '09:15', 16), /Break longer/);
  assert.match(work, /const exact = rows\.reduce/);
  assert.match(work, /const rounded = roundSeconds\(exact, interval\)/);
  assert.match(work, /const paidSeconds = interval \? rounded : exact/);
});

test('round weekly total once and apply overtime only above 40 when opted in', () => {
  const daily = [6 * 3600 + 120, 6 * 3600 + 120];
  assert.equal(roundedSeconds(daily.reduce((sum, value) => sum + value, 0), 5), 12 * 3600 + 5 * 60);
  assert.equal(roundedSeconds(daily[0], 5) + roundedSeconds(daily[1], 5), 12 * 3600);
  assert.equal(weeklyPay(42 * 3600, 18, true), 774);
  assert.equal(weeklyPay(42 * 3600, 18, false), 756);
  assert.match(work, /id="overtime"/);
  assert.match(work, /\$\('overtime'\)\.checked \? 1\.5 : 1/);
  assert.match(work, /California daily overtime rules are not calculated here/);
});

test('decimal hours examples, reverse direction and 1.999-minute carry', () => {
  for (const [hours, minutes] of [[1.50, 90], [2.25, 135], [3.75, 225]]) {
    assert.equal(Math.round(hours * 3600) / 60, minutes);
  }
  assert.equal((7 * 3600 + 45 * 60) / 3600, 7.75);
  const totalMinutes = Math.round(Math.round(1.999 * 3600) / 60);
  assert.equal(`${Math.floor(totalMinutes / 60)} h ${String(totalMinutes % 60).padStart(2, '0')} min`, '2 h 00 min');
  assert.match(decimal, /minutes >= 60/);
  assert.match(decimal, /minute <= 30/);
  assert.match(decimal, /minute \+ 30/);
  assert.match(decimal, /total \+= seconds/);
});

test('AHT target hours, actual task rate and call-center worked example', () => {
  const seconds = 120 * (4 * 60 + 30);
  assert.equal(seconds, 32400);
  assert.equal(seconds / 3600, 9);
  assert.equal((300 + 60 + 40) * 60 / 100, 4 * 60);
  assert.equal(10 * 3600 / 120, 300);
  assert.match(aht, /if \(!taskCount \|\| !target\) throw Error/);
  assert.match(aht, /if \(!calls\) throw Error/);
  assert.match(aht, /const duration = taskCount \* target/);
  assert.match(aht, /const difference = actual === null \? 0 : \(actual - expected\) \/ count/);
  assert.match(aht, /Log time truly worked according to your client's rules/);
});
