// Pure maths of Mon bas de laine (docs/METHOD.md). No DOM, no network, no date. Amounts in dollars, rates in percent.
const pos = (x) => Math.max(0, x);
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);

/** Contributions of one year from its earnings and its official row. null when there is no row or earnings are unusable. */
export function contribution(earnings, row) {
  if (!row || !isNum(earnings) || earnings < 0) return null;
  if (![row.baseEmployee, row.baseSelf, row.mga, row.exemption].every(isNum)) return null;
  const cot = pos(Math.min(earnings, row.mga) - row.exemption);
  const second = isNum(row.mga2) ? pos(Math.min(earnings, row.mga2) - row.mga) : 0;
  const part = (base, supp, supp2) => ({
    base: (cot * base) / 100,
    supp: (cot * (supp || 0) + second * (supp2 || 0)) / 100,
  });
  const e = part(row.baseEmployee, row.suppEmployee, row.supp2Employee);
  const s = part(row.baseSelf, row.suppSelf, row.supp2Self);
  return { base: { employee: e.base, self: s.base }, supp: { employee: e.supp, self: s.supp }, cotisables: cot, second };
}

/** share: 'employee' (the person), 'both' (with the employer's equal share), 'self' (self-employed). */
export function amountFor(part, share) {
  if (share === 'self') return part.self;
  return share === 'both' ? part.employee * 2 : part.employee;
}

/** Growth of money paid during year y, to the end of year T (half a year of return in year y). null when a return is missing. */
export function growthFactor(returns, y, T) {
  if (!isNum(y) || !isNum(T) || T < y) return null;
  const byYear = new Map(returns.filter((r) => isNum(r.pct)).map((r) => [r.year, r.pct]));
  let f = 1;
  for (let k = y; k <= T; k++) {
    if (!byYear.has(k)) return null; // a missing year is never a zero return
    const p = byYear.get(k) / 100;
    f *= k === y ? 1 + p / 2 : 1 + p;
  }
  return f;
}

/** Last year with a published return, or null. */
export function lastYear(returns) {
  const ys = returns.filter((r) => isNum(r.pct)).map((r) => r.year);
  return ys.length ? Math.max(...ys) : null;
}

/** Value of yearly payments. Payments whose chain of returns is broken go to `uncounted`, never to `value`. */
export function valueOf(items, returns, end) {
  const rows = [];
  let value = 0, counted = 0, uncounted = 0;
  for (const it of items) {
    if (!isNum(it.amount) || it.amount < 0) { rows.push({ ...it, factor: null, value: null }); continue; }
    if (it.amount === 0) { rows.push({ ...it, factor: null, value: 0 }); continue; }
    const factor = growthFactor(returns, it.year, end);
    if (factor === null) { uncounted += it.amount; rows.push({ ...it, factor: null, value: null }); continue; }
    const v = it.amount * factor;
    value += v; counted += it.amount;
    rows.push({ ...it, factor, value: v });
  }
  return { value, counted, uncounted, rows };
}

/** Same buying power at year T. null when an index is missing. */
export function inTodaysDollars(amount, year, T, cpi) {
  const a = cpi.find((c) => c.year === year)?.index, b = cpi.find((c) => c.year === T)?.index;
  return isNum(amount) && isNum(a) && isNum(b) && a > 0 ? (amount * b) / a : null;
}

/**
 * The whole picture. entries: [{year, earnings}]. Base and additional are kept apart to the end, each valued at its own
 * fund's last published year (they can differ). `missing` lists years that could not be used.
 */
export function picture(entries, rates, returns, share, cpi, endYear) {
  const items = { base: [], supp: [] }, missing = [], years = [];
  for (const e of entries) {
    const row = rates.find((r) => r.year === e.year);
    const c = contribution(e.earnings, row);
    if (!c) { missing.push(e.year); continue; }
    const base = amountFor(c.base, share), supp = amountFor(c.supp, share);
    items.base.push({ year: e.year, amount: base });
    items.supp.push({ year: e.year, amount: supp });
    years.push({ year: e.year, earnings: e.earnings, base, supp, row, cotisables: c.cotisables, second: c.second });
  }
  const endB = lastYear(returns.base), endS = lastYear(returns.supp);
  const base = valueOf(items.base, returns.base, endB ?? -1);
  const supp = valueOf(items.supp, returns.supp, endS ?? -1);
  const paid = years.reduce((a, y) => a + y.base + y.supp, 0);
  let paidReal = 0, realMissing = 0;
  for (const y of years) {
    const v = inTodaysDollars(y.base + y.supp, y.year, endYear, cpi);
    if (v === null) realMissing += y.base + y.supp; else paidReal += v;
  }
  return { base: { ...base, end: endB }, supp: { ...supp, end: endS }, paid, paidReal, realMissing, missing, years };
}

/** The longest unbroken run of published returns that ends at the last published year: {debut, fin}, or null. */
export function periodeContinue(returns) {
  const fin = lastYear(returns);
  if (fin === null) return null;
  const ok = new Set(returns.filter((r) => isNum(r.pct)).map((r) => r.year));
  let debut = fin;
  while (ok.has(debut - 1)) debut--;
  return { debut, fin };
}

/** Average contributions of a group, from `debut`: yearly payments. The published average holds both shares. */
export function paiementsMoyens(moyenne, groupe, debut, share) {
  return moyenne.filter((r) => r.year >= debut && isNum(r[groupe])).map((r) => ({ year: r.year, amount: share === 'both' ? r[groupe] : r[groupe] / 2 }));
}

/** RREGOP, employee share, for a salary equal to the RRQ maximum: rate times (salary minus 25% of that maximum). */
export function paiementsRregop(taux, rates, fin) {
  return taux.filter((t) => t.year <= fin).flatMap((t) => {
    const mga = rates.find((r) => r.year === t.year)?.mga;
    return isNum(mga) && isNum(t.pct) ? [{ year: t.year, amount: (0.75 * mga * t.pct) / 100 }] : [];
  });
}

/** Sum, in the dollars of year T, of the payments that were counted. */
export function pouvoirAchat(items, T, cpi) {
  let s = 0;
  for (const i of items) { const v = inTodaysDollars(i.amount, i.year, T, cpi); if (v === null) return null; s += v; }
  return s;
}

/** Increase of pensions in January of year y, percent: the published rate, else the price rise of the year before (an estimate). null when unknown. */
export function indexationDe(y, indexation, cpi) {
  const p = indexation.find((r) => r.year === y);
  if (p && isNum(p.pct)) return p.pct;
  const a = cpi.find((c) => c.year === y - 2)?.index, b = cpi.find((c) => c.year === y - 1)?.index;
  return isNum(a) && isNum(b) && a > 0 ? Math.max(0, (b / a - 1) * 100) : null;
}

/**
 * Benefits per year from one monthly amount, as paid in the last month. debut and fin: 'AAAA-MM', both included. Going back, each
 * January's increase is taken off (none when it is not known yet). null when the dates or the amount cannot be used.
 */
export function anneesDeRente(debut, fin, mensuel, indexation, cpi) {
  const lu = (m) => { const x = /^(\d{4})-(\d{2})$/.exec(m ?? ''); return x && +x[2] >= 1 && +x[2] <= 12 && +x[1] >= 1966 ? { a: +x[1], m: +x[2] } : null; };
  const d = lu(debut), f = lu(fin);
  if (!d || !f || !isNum(mensuel) || mensuel <= 0 || d.a * 12 + d.m > f.a * 12 + f.m) return null;
  const r = [];
  let montant = mensuel;
  for (let y = f.a; y >= d.a; y--) {
    const mois = (y === f.a ? f.m : 12) - (y === d.a ? d.m : 1) + 1;
    r.unshift({ year: y, amount: Math.round(montant * mois * 100) / 100 });
    if (y > d.a) { montant /= 1 + (indexationDe(y, indexation, cpi) ?? 0) / 100; }
  }
  return r;
}

/** Contributions' what-if value, less what the benefits already received would be worth with the same returns. */
export function bilan(valeurCotisations, prestations, returns, end) {
  const v = valueOf(prestations.filter((x) => isNum(x.year) && x.year >= 1966 && isNum(x.amount) && x.amount >= 0), returns, end ?? -1);
  return { recu: v.counted, valeurRecue: v.value, nonCompte: v.uncounted, solde: valeurCotisations - v.value };
}

/** Compares a statement's total with our own sums. → [{cle, somme, ecart}] (ecart in percent of the statement), nearest first. */
export function rapprocher(total, entries, rates) {
  if (!isNum(total) || total <= 0) return [];
  const s = { base: 0, baseSupp: 0, deux: 0 };
  for (const e of entries) {
    const c = contribution(e.earnings, rates.find((r) => r.year === e.year));
    if (c) { s.base += c.base.employee; s.baseSupp += c.base.employee + c.supp.employee; s.deux += 2 * (c.base.employee + c.supp.employee); }
  }
  return Object.entries(s).map(([cle, somme]) => ({ cle, somme, ecart: ((somme - total) / total) * 100 })).sort((a, b) => Math.abs(a.ecart) - Math.abs(b.ecart));
}

/** How one year's amount grows: each year's published return, the part applied (half in its own year) and the running value. null when a return is missing. */
export function etapes(amount, returns, y, T) {
  if (!isNum(amount) || growthFactor(returns, y, T) === null) return null;
  const r = [];
  let v = amount;
  for (let k = y; k <= T; k++) {
    const pct = returns.find((x) => x.year === k).pct, applique = k === y ? pct / 2 : pct;
    v *= 1 + applique / 100;
    r.push({ year: k, pct, applique, valeur: v });
  }
  return r;
}
