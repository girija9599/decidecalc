'use strict';
// Run: node --test tests/india-tools.test.js
const test = require('node:test');
const assert = require('node:assert');
const T = require('../assets/js/india-tax.js');
const P = require('../assets/js/plan-tools.js');
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= (tol || 1), a + ' vs ' + b);
const sale = o => T.capitalGainTax(Object.assign({ regime: 'new', otherIncome: 1500000 }, o));

test('income tax: hand-worked slabs, rebate and marginal relief', () => {
  assert.equal(T.incomeTax('new', 1200000), 0);
  assert.equal(T.incomeTax('new', 1210000), 10400);
  assert.equal(T.incomeTax('new', 1600000), 124800);
  assert.equal(T.incomeTax('old', 500000), 0);
  assert.equal(T.incomeTax('old', 1000000), 117000);
  assert.equal(T.incomeTax('new', 5100000), 1227200);
});
test('mixed-income tax equals plain tax when there are no gains', () => {
  for (const r of ['new', 'old']) for (let x = 0; x < 7e7; x += 137770) assert.equal(T.taxWithGains(r, x, {}), T.incomeTax(r, x), r + x);
});
test('in-hand salary, ₹15 lakh CTC', () => {
  const s = T.salary({ ctc: 1500000, basicPct: 50, gratuityInCtc: true, pf: 'cap', ptState: 'mh' });
  near(s.gross, 1427942); assert.equal(s.new.tax, 86260); near(s.new.monthly, 108607);
});
test('equity: long-term over ₹1.25 lakh at 12.5%, short-term at 20%', () => {
  const lt = sale({ asset: 'equity', buyDate: '2024-06-10', sellDate: '2026-08-10', buy: 500000, sell: 900000 });
  assert.equal(lt.longTerm, true); assert.equal(lt.tax, 35750); // (4,00,000 - 1,25,000) x 12.5% x 1.04
  const st = sale({ asset: 'equity', buyDate: '2026-04-10', sellDate: '2026-08-10', buy: 500000, sell: 600000 });
  assert.equal(st.tax, 20800);
  assert.equal(sale({ asset: 'equity', buyDate: '2025-08-10', sellDate: '2026-08-10', buy: 1, sell: 2 }).longTerm, false);
  assert.equal(sale({ asset: 'equity', buyDate: '2025-08-10', sellDate: '2026-08-11', buy: 1, sell: 2 }).longTerm, true);
});
test('31 January 2018 value replaces cost, but never creates a loss', () => {
  assert.equal(T.capitalGain({ asset: 'equity', buyDate: '2016-01-01', sellDate: '2026-08-01', buy: 100, sell: 300, fmv2018: 250 }).gain, 50);
  assert.equal(T.capitalGain({ asset: 'equity', buyDate: '2016-01-01', sellDate: '2026-08-01', buy: 100, sell: 200, fmv2018: 250 }).gain, 0);
});
test('property: cheaper of 12.5% flat and 20% indexed', () => {
  const a = sale({ asset: 'property', buyDate: '2012-06-01', sellDate: '2026-09-01', buy: 4000000, sell: 9000000 });
  near(a.indexed, 1320000); assert.equal(a.method, 'indexed');
  // Total income 65 lakh, so 10% surcharge. Tax on ₹15 lakh alone is 1,09,200.
  assert.equal(a.taxFlat, Math.round((105000 + 625000) * 1.1 * 1.04 / 10) * 10 - 109200);
  assert.equal(a.taxIndexed, Math.round((105000 + 264000) * 1.1 * 1.04 / 10) * 10 - 109200);
  const b = sale({ asset: 'property', buyDate: '2024-08-01', sellDate: '2026-09-01', buy: 4000000, sell: 5000000 });
  assert.equal(b.indexed, null); assert.equal(b.tax, 130000);
});
test('debt fund bought after 1 April 2023 is always short-term', () => {
  const d = sale({ asset: 'debt', buyDate: '2023-05-01', sellDate: '2026-09-01', buy: 500000, sell: 600000 });
  assert.equal(d.method, 'slab'); assert.equal(d.tax, 15600);
});
test('unused basic exemption absorbs gains; new-regime rebate does not', () => {
  assert.equal(sale({ otherIncome: 300000, asset: 'equity', buyDate: '2026-04-10', sellDate: '2026-08-10', buy: 0, sell: 200000 }).tax, 20800);
  assert.equal(T.taxWithGains('new', 1100000, { st20: 200000 }), 93600); // 50,000 + 40,000, rebate lost above 12 lakh
});
test('advance tax: instalments, interest, exemptions', () => {
  const o = { regime: 'new', income: 1600000, tds: 0, type: 'normal', paid: [0, 0, 0, 0, 0], filingMonths: 4 };
  const r = T.advanceTax(o);
  assert.equal(r.net, 124800);
  near(r.instalmentInterest, 124800 * (0.15 * .03 + 0.45 * .03 + 0.75 * .03 + .01), .01);
  near(r.yearEndInterest, 4992, .01);
  assert.equal(T.advanceTax({ ...o, type: 'senior' }).due, false);
  near(T.advanceTax({ ...o, type: 'presumptive' }).instalmentInterest, 1248, .01);
  assert.equal(T.advanceTax({ ...o, tds: 115000 }).due, false);
  assert.equal(T.advanceTax({ ...o, paid: [14976, 29952, 48672, 31200, 0] }).instalmentInterest, 0); // 12%, 36%, 75%, 100%
});
test('gain made in January does not create interest for earlier instalments', () => {
  const r = T.advanceTax({ regime: 'new', income: 1200000, gains: { st20: 500000 }, gainFrom: 3, tds: 0, type: 'normal', paid: [0, 0, 0, 0, 0], filingMonths: 0 });
  assert.equal(r.rows[2].interest, 0); assert.ok(r.rows[3].interest > 0);
});
test('ITR form', () => {
  const b = { resident: 'resident', over50: false, houses: 1, business: 'none', gains: 'none', special: false };
  assert.equal(T.itrForm(b).form, 'ITR-1');
  assert.equal(T.itrForm({ ...b, houses: 3 }).form, 'ITR-2');
  assert.equal(T.itrForm({ ...b, gains: 'other' }).form, 'ITR-2');
  assert.equal(T.itrForm({ ...b, business: 'presumptive' }).form, 'ITR-4');
  assert.equal(T.itrForm({ ...b, business: 'presumptive', over50: true }).form, 'ITR-3');
  assert.equal(T.itrForm({ ...b, business: 'regular' }).form, 'ITR-3');
  assert.equal(T.itrForm({ ...b, resident: 'nri' }).form, 'ITR-2');
});
test('SWP agrees with the annuity formula', () => {
  const o = { corpus: 5000000, monthly: 30000, annualReturn: 9, years: 20, stepUp: 0, fund: 'equity' };
  const i = Math.pow(1.09, 1 / 12) - 1, n = 240;
  near(P.swp(o).end, 5000000 * Math.pow(1 + i, n) - 30000 * (Math.pow(1 + i, n) - 1) / i, 5);
  near(P.swpMax(o), 5000000 * i / (1 - Math.pow(1 + i, -n)), 2);
  assert.equal(P.swp({ ...o, annualReturn: 0, corpus: 100000, monthly: 10000, years: 5 }).lasted, 10);
});
test('prepayment agrees with closed-form balances', () => {
  const o = { balance: 5000000, rate: 8.5, months: 240, lump: 0, lumpMonth: 1, mode: 'tenure' };
  const b = P.prepay(o); near(b.emi, 43391, 1); assert.equal(b.months, 240); near(b.interest, b.emi * 240 - 5000000, 1);
  const q = P.prepay({ ...o, lump: 500000, lumpMonth: 12, mode: 'emi' });
  const i = 8.5 / 1200, bal = 5000000 * Math.pow(1 + i, 12) - b.emi * (Math.pow(1 + i, 12) - 1) / i - 500000;
  assert.equal(q.months, 240); near(q.lastEmi, P.emi(bal, 8.5, 228), .01);
  const t = P.prepay({ ...o, lump: 500000, lumpMonth: 12 });
  near(t.months, 12 + Math.ceil(-Math.log(1 - bal * i / b.emi) / Math.log(1 + i)), 0);
  assert.ok(t.interest < q.interest);
});
