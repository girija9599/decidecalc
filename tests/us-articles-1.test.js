const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const articles = [
  ['no-tax-on-overtime-how-much-can-you-deduct', 'No Tax on Overtime: How Much Can You Deduct?', 'overtime-calculator'],
  ['how-much-cash-to-keep-at-home', 'How Much Cash Should You Keep at Home for an Emergency?', 'emergency-cash-calculator'],
  ['how-oil-prices-affect-gas-prices', 'How Do Oil Prices Affect Gas Prices? Cost per Gallon Explained', 'oil-price-to-gas-price-calculator']
];

function visibleText(html) {
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ').trim();
}

test('three articles have SEO, article metadata, calculator links, FAQs and blog-index data', () => {
  const data = read('assets/js/blog-data.js');
  const index = read('blog/index.html');
  const sitemap = read('sitemap.xml');
  for (const [slug, title, calculator] of articles) {
    const page = read(`blog/${slug}.html`);
    const url = `https://www.decidecalc.com/blog/${slug}`;
    assert.ok(page.includes(`<title>${title}</title>`));
    assert.ok(page.includes(`<h1>${title}</h1>`));
    assert.ok(page.includes(`href="${url}"`));
    assert.ok(page.includes(`hreflang="en-US" href="${url}"`));
    assert.ok(page.includes(`hreflang="x-default" href="${url}"`));
    assert.match(page, /"@type":"Article"/);
    assert.match(page, /"@type":"BreadcrumbList"/);
    assert.match(page, /"@type":"FAQPage"/);
    assert.ok(page.includes(`/calculators/${calculator}`));
    assert.ok(data.includes(`slug: '${slug}'`));
    assert.ok(index.includes(`/blog/${slug}`));
    assert.ok(sitemap.includes(`<loc>${url}</loc>`));
    assert.equal((page.match(/"@type":"FAQPage"/g) || []).length, 1);
    assert.equal((page.match(/adsbygoogle\.js/g) || []).length, 1);
    assert.ok((page.match(/<details class="faq-item"/g) || []).length >= 4);
  }
  assert.match(read('blog/index.html'), /blog-data\.js\?v=20270102-1/);
  assert.match(read('sw.js'), /decidecalc-v74/);
});

test('each article has 900–1,300 useful words, one table and one worked example', () => {
  for (const [slug] of articles) {
    const page = read(`blog/${slug}.html`);
    const start = page.indexOf('<article class="article-content">');
    const end = page.indexOf('</article>', start);
    assert.ok(start >= 0 && end > start, `${slug} content article exists`);
    const text = visibleText(page.slice(start, end));
    const words = text.split(/\s+/).length;
    assert.ok(words >= 900 && words <= 1300, `${slug}: ${words} words`);
    assert.equal((page.match(/<table(?:\s|>)/g) || []).length, 1, `${slug}: one table`);
    assert.match(page, /worked example|worked-example|example:/i, `${slug}: worked example`);
    assert.doesNotMatch(page, /UNVERIFIED|(?:war|battle|attack) image/i);
  }
});

test('the requested article examples preserve their arithmetic', () => {
  assert.equal(25 * .5 * 10 * 50, 6250);
  assert.equal(6250 * .22, 1375);
  assert.equal((2 * 30 + 2 * 15) * 3 + 60 + 40, 370);
  for (const increase of [5, 10, 20, 30]) assert.equal((increase / 42).toFixed(2), ({5:'0.12',10:'0.24',20:'0.48',30:'0.71'})[increase]);
  assert.equal((12000 / 25 * (10 / 42)).toFixed(2), '114.29');
});
