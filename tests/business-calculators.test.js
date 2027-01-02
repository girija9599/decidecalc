const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const marginPage = read('calculators/profit-margin-calculator.html');
const breakEvenPage = read('calculators/break-even-calculator.html');

function margin(cost, price) {
  if (!(cost > 0 && price > 0)) throw Error('positive cost and price required');
  return { profit: price - cost, margin: (price - cost) / price * 100, markup: (price - cost) / cost * 100 };
}
function targetMarginPrice(cost, percent) {
  if (!(cost > 0 && percent >= 0 && percent < 100)) throw Error('margin must be less than 100%');
  return cost / (1 - percent / 100);
}
function breakEven(fixed, price, variable, target = 0) {
  if (!(fixed >= 0 && target >= 0 && price > variable && variable >= 0)) throw Error('price must exceed variable cost');
  const units = Math.ceil((fixed + target) / (price - variable));
  return { units, sales: units * price, profit: units * (price - variable) - fixed };
}

test('new business pages have canonical URLs, US alternates, registry, sitemap and 4-6 FAQs', () => {
  for (const slug of ['profit-margin-calculator', 'break-even-calculator']) {
    const page = read(`calculators/${slug}.html`);
    const url = `https://www.decidecalc.com/calculators/${slug}`;
    assert.ok(read('assets/js/tools.js').includes(`slug: '${slug}'`));
    assert.ok(read('sitemap.xml').includes(`<loc>${url}</loc>`));
    assert.ok(page.includes(`<link rel="canonical" href="${url}">`));
    assert.ok(page.includes(`hreflang="en-US" href="${url}"`));
    assert.ok(page.includes(`hreflang="x-default" href="${url}"`));
    assert.ok(read('categories/business/index.html').includes(`/calculators/${slug}`));
    assert.ok(read('tools/index.html').includes(`/calculators/${slug}`));
    assert.ok(page.includes(`slug: '${slug}'`));
    assert.match(page, /assets\/js\/calc-page\.js/);
    const faqs = (page.match(/<details class="faq-static">/g) || []).length;
    assert.ok(faqs >= 4 && faqs <= 6, `${slug} has ${faqs} FAQs`);
    assert.equal((page.match(/pagead\/js\/adsbygoogle\.js/g) || []).length, 1);
    assert.equal((page.match(/\/assets\/js\/ads\.js\?v=/g) || []).length, 1);
    assert.doesNotMatch(page, /UNVERIFIED|\b(?:localStorage|sessionStorage|sendBeacon|fetch\(|XMLHttpRequest)\b/);
  }
  assert.match(read('sw.js'), /decidecalc-v71/);
});

test('cost 80 and price 100 gives 20% margin and 25% markup', () => {
  assert.deepEqual(margin(80, 100), { profit: 20, margin: 20, markup: 25 });
  assert.match(marginPage, /profit \/ price \* 100/);
  assert.match(marginPage, /profit \/ cost \* 100/);
});

test('cost 70 and target margin 30% gives selling price 100; 100% rejected', () => {
  assert.equal(targetMarginPrice(70, 30), 100);
  assert.throws(() => targetMarginPrice(70, 100));
  assert.match(marginPage, /margin >= 100/);
  assert.match(marginPage, /price = cost \/ \(1 - margin \/ 100\)/);
});

test('break-even 100000/(50-30) gives 5000 units and 250000 sales', () => {
  assert.deepEqual(breakEven(100000, 50, 30), { units: 5000, sales: 250000, profit: 0 });
  assert.deepEqual(breakEven(101, 50, 30), { units: 6, sales: 300, profit: 19 });
  assert.deepEqual(breakEven(100000, 50, 30, 100), { units: 5005, sales: 250250, profit: 100 });
  assert.throws(() => breakEven(100000, 30, 30));
  assert.throws(() => breakEven(100000, 20, 30));
  assert.match(breakEvenPage, /if \(price <= variable\) throw/);
  assert.match(breakEvenPage, /const units = \(fixed \+ contribution - 1n\) \/ contribution/);
});
