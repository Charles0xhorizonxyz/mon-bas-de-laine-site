// How many years of pension the contributions are worth (docs/PENSION.md). RRQ base plan on both sides. Pure: no DOM, no network.
import { picture, bilan, indexationDe } from './valeur.js';

/**
 * The monthly base pension at 65 earned so far: 25 % of average earnings, each year brought up to date with the ceilings (average of the last five over
 * that year's). The period runs from 18 to 65, 47 years, less the 15 % lowest: a sum over 39.95 years, years without earnings counting as zero.
 * null when nothing counts, or when earnings start in 1966: the person was then perhaps over 18, and their period is shorter by an unknown number of years.
 */
export function renteEstimee(lignes, rates) {
  const ok = lignes.filter((x) => Number.isFinite(x.earnings) && x.earnings > 0), cinq = rates.slice(-5).reduce((a, r) => a + r.mga, 0) / 5;
  if (!ok.length || Math.min(...ok.map((x) => x.year)) <= 1966) return null;
  const v = ok.map((x) => { const r = rates.find((k) => k.year === x.year); return r && x.earnings > r.exemption ? (Math.min(x.earnings, r.mga) / r.mga) * cinq : 0; }).sort((a, b) => b - a);
  const N = 47 * 0.85;
  const somme = v.reduce((a, x, i) => a + x * Math.max(0, Math.min(1, N - i)), 0);
  return somme > 0 ? (0.25 * somme) / N / 12 : null;
}
/**
 * The monthly pension of someone already retired, from the Act (R-9, sections 101, 116.1, 116.2, 116.4, 119 and 120.1, read 2026-12-13), base plan only.
 * debut: 'AAAA-MM', age: in whole years that month, taken as the month of the birthday. → { initial, actuel } or null.
 * Not known, so not counted: months with family benefits or disability, supplements for work after the start, the small additional part since 2019.
 * The half percent a month before 2014, either way, is not in today's text of the Act: to confirm.
 */
export function renteCommencee(lignes, D, debut, age, jusquaAn) {
  const [an, mois] = debut.split('-').map(Number), fin = an * 12 + mois - 1, dep = Math.max(1966 * 12, fin - (age - 18) * 12); // months since year 0, fin not included
  const mga = (y) => D.rates.find((k) => k.year === y)?.mga, n = an >= 1999 ? 5 : an === 1998 ? 4 : 3;
  const derniers = Array.from({ length: n }, (_, i) => mga(an - i)).filter((x) => x > 0);
  if (!derniers.length || fin <= dep) return null;
  const moyen = derniers.reduce((a, x) => a + x, 0) / derniers.length, parMois = [];
  for (let m = dep; m < fin; m++) {
    const y = Math.floor(m / 12), k = D.rates.find((x) => x.year === y), e = lignes.find((x) => x.year === y)?.earnings;
    parMois.push(k && e > k.exemption ? (Math.min(e, k.mga) / k.mga) * (moyen / 12) : 0);
  }
  const retire = Math.max(0, Math.min(Math.ceil(parMois.length * 0.15), parMois.length - 120));
  const G = parMois.sort((a, b) => a - b).slice(retire).reduce((a, x) => a + x, 0), base = (0.25 * G) / Math.max(120, parMois.length - retire);
  if (!(base > 0)) return null;
  const ecart = (age - 65) * 12, coef = an >= 2016 ? 0.1 : an === 2015 ? 0.06 : an === 2014 ? 0.03 : 0, max = (0.25 * moyen) / 12;
  const taux = ecart < 0 ? 0.5 + coef * Math.min(1, base / max) : an >= 2014 ? 0.7 : 0.5;
  const initial = base * (1 + (ecart * taux) / 100);
  let actuel = initial;
  for (let y = an + 1; y <= jusquaAn; y++) actuel *= 1 + (indexationDe(y, D.indexation, D.cpi) ?? 0) / 100;
  return { initial, actuel };
}
/**
 * Real returns (above inflation), the age the money must last to, and the retirement share of base benefits. Sources in docs/PENSION.md.
 * fonds: the RRQ base fund's expected return, net of fees, 2.3 % to 2027 then 4.3 %; 3.9 % a year gives the same payments over 23 years.
 */
export const HYP = { fonds: 3.9, retraite: 0.86, obligations: 1.87, jusqua: 88, long: 120 };
/** Years left to live in Quebec by age, 2025, later improvement included, average of men and women (valuation at 31 December 2024, table 23). */
const RESTE = [[60, 27.3], [65, 22.65], [70, 18.25], [75, 14.2], [80, 10.55], [90, 5.05]];
export function anneesRestantes(age) {
  const k = RESTE.findIndex(([a]) => a >= age);
  if (k <= 0) return k ? RESTE.at(-1)[1] : RESTE[0][1];
  const [a, x] = RESTE[k - 1], [b, y] = RESTE[k];
  return x + ((y - x) * (age - a)) / (b - a);
}
/** The level monthly payment, kept up with prices, that uses up a sum in so many years while the rest keeps earning the real return (percent). */
export function versement(valeur, reel, ans) {
  const q = 1 + reel / 100;
  return (reel === 0 ? valeur / ans : (valeur * Math.log(q)) / (1 - q ** -ans)) / 12;
}
/**
 * The contributions paid out as an RRSP would, down to nothing, beside the RRQ pension.
 * Pension not started: value to the last published year, paid from 65; pension at 65 estimated.
 * Started: what is really left today (contributions and their returns, less the pensions received and their returns), paid from now on; own pension of today.
 * recue: { prestations, mensuel, age } when the pension has started, age being that at the end of the last published year; or null.
 * fonds, obligations: to the age the money must last to. long: the expected return, but lasting to 120.
 */
export function commeReer(lignes, D, RET, part, recue) {
  const mensuel = recue ? recue.mensuel : renteEstimee(lignes, D.rates);
  if (!(mensuel > 0)) return null;
  const p = picture(lignes.filter((x) => Number.isFinite(x.earnings)), D.rates, RET, part, D.cpi, 2025).base;
  if (!(p.value > 0)) return null;
  const age = recue?.age ?? 65, jusqua = recue ? Math.round(age + anneesRestantes(age)) : HYP.jusqua;
  const valeur = recue ? bilan(p.value, recue.prestations, RET.base, p.end).solde : p.value, v = Math.max(0, valeur);
  return { valeur, mensuel, jusqua, fin: p.end, fonds: versement(v, HYP.fonds, jusqua - age), obligations: versement(v, HYP.obligations, jusqua - age), long: versement(v, HYP.fonds, HYP.long - age) };
}
