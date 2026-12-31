/* ============================================================
   DecideCalc — India salary, capital gains, advance tax and ITR-form engine
   Tax year 2026-27 (Income-tax Act, 2025, as amended by Finance Act 2026).
   Pure functions, no DOM: usable in the browser (DC.indiaTax) and in Node tests.
   Rates checked: 29 Dec 2026. Update RULES when a Budget or notification changes them.
   ============================================================ */
(function (root) {
  'use strict';

  const RULES = {
    taxYear: '2026-27',
    cess: 0.04,
    newRegime: {
      slabs: [[400000, 0], [800000, 0.05], [1200000, 0.10], [1600000, 0.15], [2000000, 0.20], [2400000, 0.25], [Infinity, 0.30]],
      standardDeduction: 75000,
      rebateLimit: 1200000, rebateMax: 60000, rebateMarginalRelief: true,
      surcharge: [[5000000, 0], [10000000, 0.10], [20000000, 0.15], [Infinity, 0.25]]
    },
    oldRegime: { // resident individual below 60
      slabs: [[250000, 0], [500000, 0.05], [1000000, 0.20], [Infinity, 0.30]],
      standardDeduction: 50000,
      rebateLimit: 500000, rebateMax: 12500, rebateMarginalRelief: false,
      surcharge: [[5000000, 0], [10000000, 0.10], [20000000, 0.15], [50000000, 0.25], [Infinity, 0.37]]
    },
    section123Limit: 150000,          // old 80C
    employerFundTaxFreeLimit: 750000, // employer PF + NPS + superannuation, per year
    pfRate: 0.12,
    pfWageCeiling: 25000,             // per month, from 17 Sep 2026
    gratuityRate: 15 / 26 / 12,       // 4.81% of wages
    esiWageCeiling: 21000,
    ptAnnualCap: 2500
  };

  function round10(n) { return Math.round(n / 10) * 10; }

  function slabTax(slabs, income) {
    let tax = 0, from = 0;
    for (let i = 0; i < slabs.length; i++) {
      if (income <= from) break;
      tax += (Math.min(income, slabs[i][0]) - from) * slabs[i][1];
      from = slabs[i][0];
    }
    return tax;
  }

  function taxPlusSurcharge(r, income) {
    const base = slabTax(r.slabs, income);
    let i = 0;
    while (income > r.surcharge[i][0]) i++;
    let total = base * (1 + r.surcharge[i][1]);
    if (i > 0) { // marginal relief at the threshold just crossed
      const limit = r.surcharge[i - 1][0];
      total = Math.min(total, slabTax(r.slabs, limit) * (1 + r.surcharge[i - 1][1]) + (income - limit));
    }
    return total;
  }

  /* Tax on total income taxed at normal rates (no capital gains), incl. cess. */
  function incomeTax(regime, totalIncome) {
    const r = regime === 'old' ? RULES.oldRegime : RULES.newRegime;
    const income = round10(Math.max(0, totalIncome));
    let tax = taxPlusSurcharge(r, income);
    if (income <= r.rebateLimit) tax = Math.max(0, tax - r.rebateMax);
    else if (r.rebateMarginalRelief) tax = Math.min(tax, income - r.rebateLimit);
    return round10(tax * (1 + RULES.cess));
  }

  /* Professional tax: returns a normal month's amount and the full-year total. */
  function professionalTax(state, monthlyGross, customMonthly) {
    let month = 0, year = 0;
    if (state === 'mh' || state === 'mh-f') {
      if (monthlyGross > 25000 || (state === 'mh' && monthlyGross > 10000)) { month = 200; year = 2500; } // Feb 300
      else if (state === 'mh' && monthlyGross > 7500) { month = 175; year = 2100; }
    } else if (state === 'ka') {
      if (monthlyGross >= 25000) { month = 200; year = 2500; } // Feb 300
    } else if (state === 'custom') {
      month = Math.max(0, customMonthly || 0);
      year = Math.min(RULES.ptAnnualCap, month * 12);
      month = Math.min(month, year);
    }
    return { month: month, year: year };
  }

  /* CTC to in-hand. All inputs are yearly rupees except basicPct (0-100) and ptCustom (monthly). */
  function salary(o) {
    const g = o.gratuityInCtc ? RULES.gratuityRate : 0;
    const fixed = o.ctc - (o.variable || 0) - (o.otherCosts || 0);
    const basic = o.ctc * o.basicPct / 100;
    // Labour-code wages: basic + DA, but never below half of remuneration.
    // Remuneration = fixed CTC less gratuity, and gratuity itself depends on wages, so solve for both.
    const wages = Math.max(basic, 0.5 * fixed / (1 + 0.5 * g));
    const gratuity = g * wages;
    const pfWage = o.pf === 'none' ? 0 : o.pf === 'full' ? wages / 12 : Math.min(wages / 12, RULES.pfWageCeiling);
    const pf = Math.round(pfWage * RULES.pfRate) * 12; // each side, per year
    const gross = fixed - gratuity - pf;
    const pt = professionalTax(o.ptState, gross / 12, o.ptCustom);
    const taxablePf = Math.max(0, pf - RULES.employerFundTaxFreeLimit);

    function forRegime(regime) {
      let deductions = regime === 'old' ? RULES.oldRegime.standardDeduction : RULES.newRegime.standardDeduction;
      if (regime === 'old') {
        deductions += pt.year + Math.min(RULES.section123Limit, pf + (o.extra123 || 0)) + (o.otherOldDeductions || 0);
      }
      const taxable = Math.max(0, gross + (o.variable || 0) + taxablePf - deductions);
      const taxFixed = incomeTax(regime, Math.max(0, gross + taxablePf - deductions));
      const tax = incomeTax(regime, taxable);
      return {
        deductions: deductions, taxable: taxable, tax: tax, taxFixed: taxFixed,
        monthly: (gross - pf - taxFixed) / 12 - pt.month,
        variableNet: (o.variable || 0) - (tax - taxFixed),
        yearly: gross + (o.variable || 0) - pf - pt.year - tax
      };
    }
    return {
      valid: o.ctc > 0 && fixed > 0 && gross >= basic,
      basic: basic, wages: wages, wagesRaised: wages > basic + 1, gratuity: gratuity,
      pf: pf, gross: gross, pt: pt, esiLikely: wages / 12 <= RULES.esiWageCeiling,
      'new': forRegime('new'), old: forRegime('old')
    };
  }

  /* ---------- Capital gains ---------- */
  const CII = { 2001: 100, 2002: 105, 2003: 109, 2004: 113, 2005: 117, 2006: 122, 2007: 129, 2008: 137, 2009: 148, 2010: 167, 2011: 184, 2012: 200, 2013: 220, 2014: 240, 2015: 254, 2016: 264, 2017: 272, 2018: 280, 2019: 289, 2020: 301, 2021: 317, 2022: 331, 2023: 348, 2024: 363, 2025: 376, 2026: 384 };
  const EQUITY_LTCG_FREE = 125000;

  function band(table, income) { let i = 0; while (income > table[i][0]) i++; return i; }

  /* Tax when part of the income is capital gains at special rates.
     g: { st20: listed-equity short-term, prop: property gain without indexation, propIndexed: the same gain with indexation,
          lt125: other long-term, eq125: listed-equity long-term (before the 1.25 lakh relief) }
     Property counts towards total income without indexation (for rebate and surcharge); indexation only limits the tax on it. */
  function taxWithGains(regime, slabIncome, g) {
    const r = regime === 'old' ? RULES.oldRegime : RULES.newRegime;
    const slab = round10(Math.max(0, slabIncome));
    const saved = (g.prop || 0) - (g.propIndexed || 0); // how much indexation removes
    const all = { prop: g.prop || 0, st20: g.st20 || 0, lt125: g.lt125 || 0, eq125: g.eq125 || 0 };
    const order = ['prop', 'st20', 'lt125', 'eq125'];

    function beforeCess(slabPart, gains) {
      const total = slabPart + order.reduce(function (t, k) { return t + gains[k]; }, 0);
      let spare = Math.max(0, r.slabs[0][0] - slabPart); // unused basic exemption (residents)
      const left = {};
      order.forEach(function (k) { const used = Math.min(spare, gains[k]); left[k] = gains[k] - used; spare -= used; });
      let slabT = slabTax(r.slabs, slabPart);
      let gainT = 0.20 * (Math.max(0, left.prop - saved) + left.st20) + 0.125 * left.lt125;
      const eqT = 0.125 * Math.max(0, left.eq125 - EQUITY_LTCG_FREE);
      if (total <= r.rebateLimit) {
        let rebate = r.rebateMax;
        const onSlab = Math.min(slabT, rebate); slabT -= onSlab; rebate -= onSlab;
        if (regime === 'old') gainT -= Math.min(gainT, rebate); // new regime: no rebate on special rates
      } else if (r.rebateMarginalRelief) {
        slabT -= Math.min(slabT, Math.max(0, slabT + gainT + eqT - (total - r.rebateLimit)));
      }
      const i = band(r.surcharge, total);
      let rate = r.surcharge[i][1];
      if (rate > 0.15) rate = Math.max(0.15, r.surcharge[band(r.surcharge, slabPart)][1]);
      let tax = slabT * (1 + rate) + (gainT + eqT) * (1 + Math.min(rate, 0.15));
      if (i > 0) {
        const limit = r.surcharge[i - 1][0];
        let cut = total - limit;
        const s2 = Math.max(0, slabPart - cut); cut -= slabPart - s2;
        const g2 = {};
        order.forEach(function (k) { const c = Math.min(cut, gains[k]); g2[k] = gains[k] - c; cut -= c; });
        tax = Math.min(tax, beforeCess(s2, g2) + (total - limit));
      }
      return tax;
    }
    return round10(beforeCess(slab, all) * (1 + RULES.cess));
  }

  function addMonths(iso, n) {
    const p = iso.split('-').map(Number), m = p[1] - 1 + n;
    return (p[0] + Math.floor(m / 12)) + '-' + String(m % 12 + 1).padStart(2, '0') + '-' + String(p[2]).padStart(2, '0');
  }
  function fyOf(iso) { const p = iso.split('-').map(Number); return p[1] >= 4 ? p[0] : p[0] - 1; }

  /* One sale. asset: equity | debt | property | gold | unlisted. Dates are YYYY-MM-DD. */
  function capitalGain(o) {
    const exp = o.expenses || 0, imp = o.improvement || 0;
    const specified = o.asset === 'debt' && o.buyDate >= '2023-04-01';
    const needMonths = o.asset === 'equity' ? 12 : 24;
    const longTerm = !specified && o.sellDate > addMonths(o.buyDate, needMonths);
    let cost = o.buy;
    if (o.asset === 'equity' && longTerm && o.buyDate < '2018-02-01' && o.fmv2018 > 0) cost = Math.max(o.buy, Math.min(o.fmv2018, o.sell));
    const gain = o.sell - exp - cost - imp;
    const out = { longTerm: longTerm, specified: specified, needMonths: needMonths, cost: cost, gain: gain, indexed: null };
    if (o.asset === 'property' && longTerm && o.buyDate < '2024-07-23') {
      const now = CII[fyOf(o.sellDate)] || CII[2026];
      const from = CII[Math.max(2001, fyOf(o.buyDate))];
      const impFrom = CII[Math.max(2001, o.improvementFY || fyOf(o.buyDate))] || from;
      out.indexedCost = cost * now / from + imp * now / impFrom;
      out.indexed = o.sell - exp - out.indexedCost;
    }
    return out;
  }

  /* Extra tax caused by the sale, on top of the tax on other income. */
  function capitalGainTax(o) {
    const c = capitalGain(o), g = Math.max(0, c.gain), other = o.otherIncome || 0, usedEq = o.otherEquityLtcg || 0;
    const base = taxWithGains(o.regime, other, { eq125: usedEq });
    const withSale = function (extra) {
      const x = { eq125: usedEq }; let slab = other;
      Object.keys(extra).forEach(function (k) { if (k === 'slab') slab += extra[k]; else x[k] = (x[k] || 0) + extra[k]; });
      return Math.max(0, taxWithGains(o.regime, slab, x) - base);
    };
    c.method = 'none'; c.tax = 0;
    if (g > 0) {
      if (o.asset === 'equity') { c.method = c.longTerm ? 'eq125' : 'st20'; c.tax = withSale(c.longTerm ? { eq125: g } : { st20: g }); }
      else if (!c.longTerm) { c.method = 'slab'; c.tax = withSale({ slab: g }); }
      else {
        c.method = 'lt125'; c.tax = c.taxFlat = withSale({ lt125: g });
        if (c.indexed !== null) {
          c.taxIndexed = withSale({ prop: g, propIndexed: c.indexed });
          if (c.taxIndexed < c.tax) { c.method = 'indexed'; c.tax = c.taxIndexed; }
        }
      }
    }
    return c;
  }

  /* ---------- Advance tax ---------- */
  const INSTALMENTS = [
    { date: '15 June 2026', share: 0.15, safe: 0.12, months: 3 },
    { date: '15 September 2026', share: 0.45, safe: 0.36, months: 3 },
    { date: '15 December 2026', share: 0.75, safe: 0.75, months: 3 },
    { date: '15 March 2027', share: 1, safe: 1, months: 1 }
  ];
  /* o: regime, income, gains {st20, lt125, eq125}, gainFrom (0-3 = first instalment due after the gain, 4 = after 15 March),
     tds, type: normal | senior | presumptive, paid [5 amounts; the fifth is 16-31 March], filingMonths (months from 1 April to filing) */
  function advanceTax(o) {
    const full = taxWithGains(o.regime, o.income, o.gains || {});
    const withoutGains = taxWithGains(o.regime, o.income, {});
    const net = Math.max(0, full - (o.tds || 0));
    const netEarly = Math.max(0, withoutGains - (o.tds || 0));
    const due = net >= 10000 && o.type !== 'senior';
    let paid = 0, interest = 0;
    const rows = INSTALMENTS.map(function (x, i) {
      const now = o.paid[i] || 0; paid += now;
      const skip = !due || (o.type === 'presumptive' && i < 3);
      const base = i >= (o.gainFrom || 0) ? net : netEarly;
      const target = skip ? 0 : base * x.share;
      const shortfall = Math.max(0, target - paid);
      const charge = !skip && paid < base * x.safe ? shortfall * 0.01 * x.months : 0;
      interest += charge;
      return { date: x.date, share: x.share, target: target, paid: paid, shortfall: shortfall, interest: charge };
    });
    const total = paid + (o.paid[4] || 0);
    const yearEnd = due && total < 0.9 * net ? (net - total) * 0.01 * (o.filingMonths || 0) : 0;
    return { tax: full, net: net, due: due, rows: rows, paid: total, balance: Math.max(0, net - total), instalmentInterest: interest, yearEndInterest: yearEnd };
  }

  /* ---------- Which ITR form (AY 2026-27) ---------- */
  function itrForm(o) {
    const blocks = [];
    if (o.resident !== 'resident') blocks.push('ITR-1 and ITR-4 are only for ordinarily resident individuals');
    if (o.over50) blocks.push('total income is above ₹50 lakh');
    if (o.houses > 2) blocks.push('you have more than two house properties');
    if (o.gains === 'other') blocks.push('you have capital gains beyond the small equity LTCG allowed in the simple forms');
    if (o.special) blocks.push('you ticked a condition that the simple forms do not accept');
    let form;
    if (o.business === 'regular') form = 'ITR-3';
    else if (o.business === 'presumptive') form = blocks.length ? 'ITR-3' : 'ITR-4';
    else form = blocks.length ? 'ITR-2' : 'ITR-1';
    return { form: form, reasons: blocks };
  }

  const api = {
    RULES: RULES, CII: CII, incomeTax: incomeTax, professionalTax: professionalTax, salary: salary,
    taxWithGains: taxWithGains, capitalGain: capitalGain, capitalGainTax: capitalGainTax, advanceTax: advanceTax, itrForm: itrForm
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.DC = root.DC || {}; root.DC.indiaTax = api; }
})(typeof window !== 'undefined' ? window : this);
