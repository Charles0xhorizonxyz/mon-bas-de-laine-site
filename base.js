// The summary of the public database (DECISIONS 036 and 056): figures any reader can recompute from partages.csv. Pure: no DOM, no network.
// Used by the site's database page and by tools/rapport.mjs, the data repository's daily report.

const mediane = (l) => { if (!l.length) return null; const t = [...l].sort((a, b) => a - b), m = t.length >> 1; return t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2; };
/** Below this many shares a group is not shown on its own, so no one can be picked out of a small group. */
export const SEUIL = 5;
export const TRAVAUX_BASE = ['bureau', 'sante', 'education', 'construction', 'usine', 'commerce', 'autonome', 'autre'];
export const SOURCES_BASE = ['pdf', 'corrige', 'main', 'ancien'];

/** Totals and medians: overall, by decade the contributions started, by kind of work. Pensions received and expected are never mixed. */
export function resumer(lignes) {
  const groupe = (l) => {
    const rentes = (s) => l.filter((x) => x.rente !== null && x.situation === s).map((x) => x.rente), recues = rentes('rente'), prevues = rentes('travail');
    return { n: l.length, cotise: l.reduce((a, x) => a + x.cotise, 0), valeur: l.reduce((a, x) => a + x.valeur, 0),
      medCotise: mediane(l.map((x) => x.cotise)), medValeur: mediane(l.map((x) => x.valeur)), nRente: recues.length, medRente: mediane(recues), nPrevue: prevues.length, medPrevue: mediane(prevues) };
  };
  const decennies = [...new Set(lignes.map((x) => x.decennie))].sort((a, b) => a - b)
    .map((d) => ({ decennie: d, ...groupe(lignes.filter((x) => x.decennie === d)) })).filter((g) => g.n >= SEUIL);
  const travaux = TRAVAUX_BASE.map((k) => ({ travail: k, ...groupe(lignes.filter((x) => x.travail === k)) })).filter((g) => g.n >= SEUIL);
  const sources = SOURCES_BASE.map((k) => ({ source: k, n: lignes.filter((x) => x.source === k).length })).filter((g) => g.n);
  return { tous: groupe(lignes), decennies, travaux, sources };
}
/** The name of the downloaded file: monbasdelaineBD-YYYY.MM.DD.csv, the day of the download. */
export const nomFichierBase = (d = new Date()) => `monbasdelaineBD-${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}.csv`;
