// Which plan a statement belongs to, and the rows of a public-sector one. Pure: no DOM, no network. We have never seen a real RREGOP or
// RRPE statement: nothing is assumed about its columns, and the person always checks the result.
import { montantsDe } from './releve.js';

const MARQUES = { rregop: /\bRREGOP\b|employés du gouvernement et des organismes publics/i, rrpe: /\bRRPE\b|personnel d[’']encadrement/i, rrq: /\bR\.?R\.?Q\b|rentes du qu[ée]bec/i, ccq: /\bCCQ\b|commission de la construction/i };
/** 'rrq', 'rregop', 'rrpe', 'ccq', or null when the statement names none or several: the person is then asked. */
export function regimeDe(lignes) {
  const texte = lignes.map((l) => l.cellules.map(({ t }) => t).join(' ')).join('\n'), vus = Object.keys(MARQUES).filter((k) => MARQUES[k].test(texte));
  if (vus.length === 1) return vus[0];
  return !vus.length && /revenus? de travail/i.test(texte) ? 'rrq' : null;
}
/** Rows "year, amounts". → { annees: [{year, montants}], colonnes: [title or ''], cotisation: the one column titled as contributions, or -1, doublons } */
export function lirePublic(lignes, derniere) {
  const rangs = [], titres = [], doublons = [];
  for (const { cellules: c } of lignes) {
    const an = c.length && /^(?:19|20)\d\d$/.test(c[0].t.trim()) ? +c[0].t : 0;
    if (an >= 1966 && an <= derniere) {
      const m = c.slice(1).flatMap((x) => (montantsDe(x.t) ?? []).map((v) => ({ v, x: (x.x + (x.x2 ?? x.x)) / 2 })));
      if (m.length) { if (rangs.some((r) => r.year === an)) doublons.push(an); else rangs.push({ year: an, m }); }
    } else if (!rangs.length && c.length > 1 && !c.some((x) => montantsDe(x.t))) titres.push(c);
  }
  const compte = {};
  for (const r of rangs) compte[r.m.length] = (compte[r.m.length] ?? 0) + 1;
  const n = +(Object.entries(compte).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0), modele = rangs.find((r) => r.m.length === n);
  const colonnes = Array.from({ length: n }, (_, i) => titres.map((l) => l.map((h) => ({ t: h.t, d: Math.abs((h.x + (h.x2 ?? h.x)) / 2 - modele.m[i].x) })).sort((a, b) => a.d - b.d)[0].t).join(' '));
  const cot = colonnes.map((s, i) => (/cotisation/i.test(s) ? i : -1)).filter((i) => i >= 0);
  // a row with another number of amounts is told, never guessed
  return { annees: rangs.filter((r) => r.m.length === n).map((r) => ({ year: r.year, montants: r.m.map((x) => x.v) })).sort((a, b) => a.year - b.year), ecartees: rangs.filter((r) => r.m.length !== n).map((r) => r.year), colonnes, cotisation: cot.length === 1 ? cot[0] : -1, doublons };
}
