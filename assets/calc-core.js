/* FINUFF free calculators: pure calculation core (no DOM, no network, no storage).
   Used by calculators/stress-test.html and calculators/savings-vs-card-debt.html and by the
   independent test file. Everything runs in the visitor's browser; nothing entered is sent anywhere. */
(function (root) {
  'use strict';

  /* ---------- input parsing and formatting ---------- */
  // Accepts "1,50,000", "₹ 1500", "12.5". Empty or invalid text gives NaN (never a silent 0).
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    if (v == null) return NaN;
    var t = String(v).replace(/[₹,\s]/g, '').replace(/^rs\.?/i, '');
    if (t === '' || !/^-?\d*\.?\d+$/.test(t)) return NaN;
    return parseFloat(t);
  }
  // Indian digit grouping (12,34,567). Rounds to whole rupees unless dp is given.
  function inr(n, dp) {
    if (n == null || !isFinite(n)) return '—';
    var neg = n < 0; n = Math.abs(n);
    var s = n.toFixed(dp || 0), parts = s.split('.'), x = parts[0], last3 = x.slice(-3), rest = x.slice(0, -3);
    if (rest) last3 = ',' + last3;
    var g = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + last3;
    return (neg ? '−' : '') + '₹' + g + (parts[1] ? '.' + parts[1] : '');
  }
  function months(n) {
    if (n == null || !isFinite(n)) return '—';
    var r = Math.round(n * 10) / 10;
    return r + (r === 1 ? ' month' : ' months');
  }
  var MAX_AMOUNT = 1e11; // ₹10,000 crore: anything above is treated as a typing mistake, not a result

  function needAmount(name, v, errs, opts) {
    opts = opts || {};
    if (isNaN(v)) { errs[name] = opts.optional ? null : 'Enter a number'; return false; }
    if (v < 0) { errs[name] = 'Cannot be negative'; return false; }
    if (v > MAX_AMOUNT) { errs[name] = 'That looks too large. Check the number of digits'; return false; }
    return true;
  }
  function needPct(name, v, errs, max) {
    if (isNaN(v)) { errs[name] = 'Enter a number'; return false; }
    if (v < 0) { errs[name] = 'Cannot be negative'; return false; }
    if (v > max) { errs[name] = 'Enter a value between 0 and ' + max; return false; }
    return true;
  }
  function needInt(name, v, errs, min, max) {
    if (isNaN(v)) { errs[name] = 'Enter a number'; return false; }
    if (v < min || v > max || Math.floor(v) !== v) { errs[name] = 'Enter a whole number from ' + min + ' to ' + max; return false; }
    return true;
  }

  /* ---------- 1. Household Financial Stress Test ----------
     Inputs you enter (facts):    income, essentials, emi, savings
     Assumptions (hypothetical):  incomeDropPct, essentialsRisePct, shock, durationMonths
     Model (monthly, no interest, no tax, no inflation beyond the assumed rise):
       outflow(base)    = essentials + emi
       outflow(stress)  = essentials x (1 + rise) + emi
       income(stress)   = income x (1 - drop)
       month 0          : balance = savings - shock            (one-off shock is paid at the start)
       months 1..D      : balance += income(stress) - outflow(stress)
       after month D    : balance += income - outflow(base)     (stress ends, normal life resumes)
     Reported: first month the balance goes below zero, the lowest balance, the shortfall,
     the balance at the end of the stress period and how long savings last if the stress never ends. */
  function stress(raw) {
    var errs = {}, i = {
      income: num(raw.income), essentials: num(raw.essentials), emi: num(raw.emi), savings: num(raw.savings),
      incomeDropPct: num(raw.incomeDropPct), essentialsRisePct: num(raw.essentialsRisePct), shock: num(raw.shock), durationMonths: num(raw.durationMonths)
    };
    var ok = true;
    ok = needAmount('income', i.income, errs) && ok;
    ok = needAmount('essentials', i.essentials, errs) && ok;
    ok = needAmount('emi', i.emi, errs) && ok;
    ok = needAmount('savings', i.savings, errs) && ok;
    ok = needPct('incomeDropPct', i.incomeDropPct, errs, 100) && ok;
    ok = needPct('essentialsRisePct', i.essentialsRisePct, errs, 300) && ok;
    ok = needAmount('shock', i.shock, errs) && ok;
    ok = needInt('durationMonths', i.durationMonths, errs, 1, 36) && ok;
    if (!ok) return { ok: false, errors: errs };

    var base = {
      outflow: i.essentials + i.emi,
      net: i.income - (i.essentials + i.emi),
      savingsRate: i.income > 0 ? (i.income - i.essentials - i.emi) / i.income : null,
      emiShare: i.income > 0 ? i.emi / i.income : null,
      coverageMonths: (i.essentials + i.emi) > 0 ? i.savings / (i.essentials + i.emi) : null
    };
    var st = {
      income: i.income * (1 - i.incomeDropPct / 100),
      outflow: i.essentials * (1 + i.essentialsRisePct / 100) + i.emi
    };
    st.net = st.income - st.outflow;

    var D = i.durationMonths, H = Math.min(36, Math.max(D + 6, 12));
    var series = [i.savings - i.shock]; // index = month
    var runsOutMonth = series[0] < 0 ? 0 : null, minBal = series[0], minMonth = 0;
    for (var m = 1; m <= H; m++) {
      var net = m <= D ? st.net : base.net;
      var b = series[m - 1] + net;
      series.push(b);
      if (b < minBal) { minBal = b; minMonth = m; }
      if (runsOutMonth === null && b < 0) runsOutMonth = m;
    }
    var baseline = [i.savings]; for (var k = 1; k <= H; k++) baseline.push(baseline[k - 1] + base.net);

    // figures for the stress period only (months 0..D): the chart can run longer and, when the normal budget is itself in deficit, dip lower afterwards
    var inP = series.slice(0, D + 1), lowP = Math.min.apply(null, inP);
    var afterShock = i.savings - i.shock, lasts;
    if (afterShock < 0) lasts = 0;
    else if (st.net >= 0) lasts = Infinity;
    else lasts = afterShock / -st.net;

    return {
      ok: true, inputs: i, base: base, stress: st, horizon: H,
      series: series, baselineSeries: baseline,
      balanceAtEnd: series[D], lowestBalance: minBal, lowestMonth: minMonth,
      lowestInPeriod: lowP, shortfallInPeriod: Math.max(0, -lowP),
      runsOutMonth: runsOutMonth, shortfall: Math.max(0, -minBal),
      survivesPeriod: runsOutMonth === null || runsOutMonth > D,
      lastsIfContinues: lasts,
      baselineDeficit: base.net < 0,
      incomeLossMonthly: i.income - st.income, extraEssentialsMonthly: i.essentials * i.essentialsRisePct / 100
    };
  }

  /* ---------- 2. Should I use savings to reduce credit-card debt? ----------
     Inputs you enter: savings, debt (the balance you CARRY, not one you pay in full by the due date),
       aprPct (card interest, per year), expenses (essential monthly spend), reserveMonths (the emergency
       reserve you want to keep), yieldPct (what your savings earn per year; an assumption, not guaranteed),
       repay (the amount you are considering), horizon (months).
     Model (monthly compounding, no further spending, no further card payments, no fees, no tax):
       keep savings : debt  = D x (1 + apr/12)^H        savings = S x (1 + yield/12)^H
       repay P now  : debt  = (D - P)(1 + apr/12)^H     savings = (S - P)(1 + yield/12)^H
       interest saved = P x ((1 + apr/12)^H - 1)        yield forgone = P x ((1 + yield/12)^H - 1)
       net advantage of repaying = interest saved - yield forgone
     The card interest is a contractual cost if the balance is carried; the savings yield is an
     assumption. The calculator never recommends spending the emergency reserve. */
  function debt(raw) {
    var errs = {}, i = {
      savings: num(raw.savings), debt: num(raw.debt), aprPct: num(raw.aprPct), expenses: num(raw.expenses),
      reserveMonths: num(raw.reserveMonths), yieldPct: num(raw.yieldPct), repay: num(raw.repay), horizon: num(raw.horizon)
    };
    var ok = true;
    ok = needAmount('savings', i.savings, errs) && ok;
    ok = needAmount('debt', i.debt, errs) && ok;
    ok = needPct('aprPct', i.aprPct, errs, 120) && ok;
    ok = needAmount('expenses', i.expenses, errs) && ok;
    ok = needPct('reserveMonths', i.reserveMonths, errs, 24) && ok;
    ok = needPct('yieldPct', i.yieldPct, errs, 60) && ok;
    ok = needInt('horizon', i.horizon, errs, 1, 60) && ok;
    if (ok && isNaN(i.repay)) { errs.repay = null; return { ok: false, errors: errs, needRepay: true, suggestion: suggest(i) }; }
    if (ok) {
      if (i.repay < 0) { errs.repay = 'Cannot be negative'; ok = false; }
      else if (i.repay > i.debt + 1e-9) { errs.repay = 'More than the card balance (' + inr(i.debt) + ')'; ok = false; }
      else if (i.repay > i.savings + 1e-9) { errs.repay = 'More than your savings (' + inr(i.savings) + ')'; ok = false; }
    }
    if (!ok) return { ok: false, errors: errs };

    var rm = i.aprPct / 1200, ym = i.yieldPct / 1200, H = i.horizon;
    var gf = Math.pow(1 + rm, H), sf = Math.pow(1 + ym, H);
    var P = i.repay, S = i.savings, D = i.debt;
    var keep = { debt: D * gf, savings: S * sf }; keep.net = keep.savings - keep.debt;
    var rep = { debt: (D - P) * gf, savings: (S - P) * sf }; rep.net = rep.savings - rep.debt;
    var interestSaved = P * (gf - 1), yieldForgone = P * (sf - 1);
    var reserveTarget = i.expenses * i.reserveMonths, savingsAfter = S - P;
    var series = { keep: [], repay: [] };
    for (var t = 0; t <= H; t++) {
      var g = Math.pow(1 + rm, t), s = Math.pow(1 + ym, t);
      series.keep.push(S * s - D * g); series.repay.push((S - P) * s - (D - P) * g);
    }
    var sug = suggest(i);
    return {
      ok: true, inputs: i, keep: keep, repay: rep,
      interestSaved: interestSaved, yieldForgone: yieldForgone, netAdvantage: interestSaved - yieldForgone,
      reserveTarget: reserveTarget, savingsAfter: savingsAfter,
      coverageAfterMonths: i.expenses > 0 ? savingsAfter / i.expenses : null,
      coverageBeforeMonths: i.expenses > 0 ? S / i.expenses : null,
      reserveGap: Math.max(0, reserveTarget - savingsAfter),
      breaksReserve: P > 0 && reserveTarget > 0 && savingsAfter < reserveTarget - 1e-9,
      maxRepayKeepingReserve: sug,
      rateNotHigher: i.aprPct <= i.yieldPct,
      noDebt: D === 0, noSavings: S === 0,
      series: series, horizon: H, debtAfterRepay: D - P
    };
  }
  function suggest(i) {
    if (isNaN(i.savings) || isNaN(i.debt) || isNaN(i.expenses) || isNaN(i.reserveMonths)) return null;
    return Math.min(i.debt, Math.max(0, i.savings - i.expenses * i.reserveMonths));
  }

  root.FinCalc = { num: num, inr: inr, months: months, stress: stress, debt: debt, suggest: suggest, MAX_AMOUNT: MAX_AMOUNT };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.FinCalc;
})(typeof window !== 'undefined' ? window : this);
