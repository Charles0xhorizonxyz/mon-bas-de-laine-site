// Finds the year and the retirement pension paid (code C-4a) in a yearly tax slip, the relevé 2. Pure: no DOM, no network. The slip also holds a name
// and a social insurance number: nothing but the year and that amount comes out of here. Only the blank official form was seen, never a filled slip
// from Retraite Québec until 2026-12-15, when the founder's own slips from Mon dossier were read on this computer (layout and checks only, no figure shown):
// whatever is not clear is left for the person to type, never guessed.
import { MAX_RECUE } from './rapports.js';

const TITRE = /\bRL-2\b|revenus? de retraite et rentes|retirement and annuity income/i;
const CODE = /^C\s?[-–—]?\s?4\s?[-–—]?\s?a\b\s*:?\s*(.*)$/i, ANNEE = /^(?:ann[ée]e|year)\b\s*:?\s*(.*)$/i, AN = /^(?:19|20)\d\d$/;
const AUTRES = /^(?:REER|FERR)(?:-[ADF])?$|^(?:RAP|REEP|REPA|RPA|RPAC|RPDB|RPNA|RVER)$/;
const texteDe = (l) => l.cellules.map(({ t }) => t).join(' ');
// The slips from Mon dossier print only what was filled in: the form's own words, "RL-2" included, are not text. The code C-4a with an amount is enough.
export const estReleve2 = (lignes) => lignes.some((l) => TITRE.test(texteDe(l)) || montantLigne(l.cellules) > 0);

/** "8 123,45", and "8 123 45" as the form's boxes print it: cents set apart by a space. null for anything else. */
export function montantCase(t) {
  const m = /^(\d{1,3}(?:[ .,]?\d{3})*)(?:[ .,](\d\d))?$/.exec(t.replace(/\$/g, ' ').replace(/\s+/g, ' ').trim());
  return m && !/^\d{1,2} \d\d$/.test(m[0]) ? Number(`${m[1].replace(/\D/g, '')}.${m[2] ?? 0}`) : null;
}
/** The amount beside the code C-4a on a line: a number, null when something is there but not clear, undefined when the line is not about it. */
function montantLigne(cellules) {
  const k = cellules.findIndex(({ t }) => CODE.test(t));
  if (k < 0) return undefined;
  const c = [CODE.exec(cellules[k].t)[1], ...cellules.slice(k + 1).map(({ t }) => t)].map((t) => t.trim()).filter((t) => t && t !== '$');
  if (c.length && /\p{L}{3}/u.test(c[0])) return undefined; // "C-4a Paiement pour rente de retraite": the instructions, not the slip
  if (!c.length) return null;
  const v = montantCase(/^\d\d$/.test(c[1] ?? '') && !/[.,]\d\d$/.test(c[0]) ? `${c[0]} ${c[1]}` : c[0]);
  return v > 0 && v < MAX_RECUE ? v : null;
}
/** The years written on a page: those under or beside "Année" when there are some, otherwise every year that stands alone. */
function anneesDe(page, derniere) {
  const bon = (t) => AN.test(t) && +t >= 1966 && +t <= derniere, dites = [], seules = [];
  page.forEach((l, i) => l.cellules.forEach((c) => {
    if (bon(c.t)) seules.push({ i, year: +c.t });
    const m = ANNEE.exec(c.t);
    if (!m) return;
    if (bon(m[1])) { dites.push({ i, year: +m[1] }); return; }
    if (m[1]) return;
    for (const b of page.slice(i, i + 4)) {
      const p = b.cellules.filter((x) => bon(x.t) && Math.abs(x.x - c.x) < 80).sort((x, y) => Math.abs(x.x - c.x) - Math.abs(y.x - c.x))[0];
      if (p) { dites.push({ i, year: +p.t }); break; }
    }
  }));
  return dites.length ? dites : seules;
}
/**
 * lignes: from lireTextePdf. → { releve2, autre, annees: [{ year, montant, raison }] }
 * One file may hold several slips, or the same one several times. montant is null when it has to be typed; raison: 'absent' or 'plusieurs'.
 * autre: the slip comes from a savings or employer's plan, not from the RRQ.
 */
export function lireReleve2(lignes, derniere = 2100) {
  const pages = [...new Set(lignes.map((l) => l.page))].map((n) => lignes.filter((l) => l.page === n)), vus = new Map(), perdus = [];
  let autre = false;
  for (const page of pages) {
    const ans = anneesDe(page, derniere), distincts = [...new Set(ans.map((a) => a.year))], ms = page.map((l) => montantLigne(l.cellules));
    const noter = (y, v) => { if (!vus.has(y)) vus.set(y, new Set()); if (v > 0) vus.get(y).add(v); };
    if (ms.every((v) => v === undefined)) {
      if (ans.some((a) => page.slice(Math.max(0, a.i - 1), a.i + 4).some((l) => l.cellules.some(({ t }) => AUTRES.test(t) && l.cellules.length < 6)))) autre = true;
      else if (distincts.length === 1) noter(distincts[0]);
      continue;
    }
    ms.forEach((v, i) => {
      if (v === undefined) return;
      const y = ans.filter((a) => a.i <= i).at(-1)?.year ?? (distincts.length === 1 ? distincts[0] : null);
      if (y) noter(y, v); else perdus.push(v);
    });
  }
  if (vus.size === 1) for (const v of perdus) if (v > 0) [...vus.values()][0].add(v); // the year is on another page
  const annees = [...vus].map(([year, s]) => ({ year, montant: s.size === 1 ? [...s][0] : null, ...(s.size === 1 ? {} : { raison: s.size ? 'plusieurs' : 'absent' }) })).sort((a, b) => a.year - b.year);
  return { releve2: estReleve2(lignes), autre: autre && !annees.some((a) => a.montant), annees };
}
