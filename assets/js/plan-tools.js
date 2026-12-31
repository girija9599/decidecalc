/* ============================================================
   DecideCalc — SWP and loan prepayment maths
   Pure functions, no DOM: DC.planTools in the browser, module.exports in Node.
   ============================================================ */
(function (root) {
  'use strict';

  /* Month-end withdrawals from one lump-sum investment.
     o: corpus, monthly, annualReturn %, years, stepUp % a year, fund: equity | debt, slabRate % (debt) */
  function swp(o) {
    const growth = Math.pow(1 + o.annualReturn / 100, 1 / 12);
    const months = Math.round(o.years * 12);
    let units = o.corpus, nav = 1, want = o.monthly; // units bought at NAV 1, so cost per unit is 1
    let taken = 0, tax = 0, lasted = months, year = null;
    const rows = [];
    for (let m = 1; m <= months; m++) {
      if (!year) year = { year: rows.length + 1, start: units * nav, withdrawn: 0, st: 0, lt: 0 };
      nav *= growth;
      const pay = Math.min(want, units * nav);
      const sold = pay / nav;
      units -= sold;
      if (units * nav < 0.005) units = 0;
      taken += pay; year.withdrawn += pay;
      const gain = pay - sold;
      if (m <= 12) year.st += gain; else year.lt += gain;
      const short = pay < want - 0.005;
      if (m % 12 === 0 || m === months || short || units === 0) {
        year.end = units * nav;
        const gains = Math.max(0, year.st + year.lt);
        year.gain = year.st + year.lt;
        year.tax = 1.04 * (o.fund === 'debt' ? gains * (o.slabRate || 0) / 100
          : Math.max(0, year.st) * 0.20 + Math.max(0, year.lt - 125000) * 0.125);
        tax += year.tax; rows.push(year); year = null;
        want *= 1 + (o.stepUp || 0) / 100;
      }
      if (short || units === 0) { lasted = short ? m - 1 : m; break; }
    }
    return { rows: rows, withdrawn: taken, end: units * nav, tax: tax, lasted: lasted, months: months, survives: lasted >= months };
  }

  /* Highest first-year monthly withdrawal that still lasts the full period. */
  function swpMax(o) {
    let lo = 0, hi = o.corpus;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (swp(Object.assign({}, o, { monthly: mid })).survives) lo = mid; else hi = mid;
    }
    return Math.floor(lo);
  }

  function emi(p, rate, n) {
    const i = rate / 1200;
    return i ? p * i * Math.pow(1 + i, n) / (Math.pow(1 + i, n) - 1) : p / n;
  }

  /* o: balance, rate %, months, lump, lumpMonth, monthlyExtra, yearlyExtra, chargePct, mode: tenure | emi */
  function prepay(o) {
    const i = o.rate / 1200, startEmi = emi(o.balance, o.rate, o.months);
    let bal = o.balance, pay = startEmi, interest = 0, extra = 0, m = 0;
    const yearEnd = [];
    while (bal > 0.005 && m < o.months) {
      m++;
      const it = bal * i; interest += it;
      bal = bal + it - Math.min(pay, bal + it);
      let x = (o.monthlyExtra || 0) + (m % 12 === 0 ? o.yearlyExtra || 0 : 0) + (m === o.lumpMonth ? o.lump || 0 : 0);
      x = Math.min(x, bal);
      bal -= x; extra += x;
      if (o.mode === 'emi' && x > 0 && bal > 0.005 && m < o.months) pay = emi(bal, o.rate, o.months - m);
      if (m % 12 === 0) yearEnd.push(bal);
    }
    return { emi: startEmi, lastEmi: pay, months: m, interest: interest, extra: extra, charge: extra * (o.chargePct || 0) / 100, yearEnd: yearEnd };
  }

  const api = { swp: swp, swpMax: swpMax, emi: emi, prepay: prepay };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.DC = root.DC || {}; root.DC.planTools = api; }
})(typeof window !== 'undefined' ? window : this);
