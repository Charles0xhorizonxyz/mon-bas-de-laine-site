// What the first version of the site (0.0.1.0) kept: one state with several people, in the browser or inside its backup files. Here each
// person becomes a report. Pure: no DOM, no storage, no network. Everything goes through rapports.js, which rebuilds it field by field.
import { anneesDeRente } from './valeur.js';
import { nettoyerListe, nomPropre, memeNom } from './rapports.js';

const SANS_NOM = { moi: 'Moi', famille: 'Famille', ami: 'Ami ou amie', decede: 'Personne décédée' };
const gens = (o) => (Array.isArray(o?.profils) ? o.profils.slice(0, 200) : Array.isArray(o?.entrees) ? [{ ...o, nom: '', lien: 'moi' }] : null);
const nomDe = (p) => nomPropre(typeof p?.nom === 'string' ? p.nom : '') || SANS_NOM[p?.lien] || 'Sans nom';

/**
 * The reports of an old state, or null when it is not one. The pension is asked again: the old version did not know the age it started at.
 * Its yearly amounts are kept only where the person had changed our estimate. Invented examples are left out.
 */
export function rapportsAnciens(o, D) {
  const P = gens(o);
  if (!P) return null;
  const noms = [], l = [];
  for (const p of P) {
    if (!p || typeof p !== 'object' || p.demo === true || !Array.isArray(p.entrees)) continue;
    const ans = new Map();
    for (const e of p.entrees.slice(0, 200)) if (Number.isInteger(e?.year)) ans.set(e.year, Number.isFinite(e.earnings) ? (ans.get(e.year) ?? 0) + e.earnings : ans.get(e.year) ?? null); // two employers: one year
    if (!ans.size) continue;
    let nom = nomDe(p);
    for (let n = 2; noms.some((x) => memeNom(x, nom)); n++) nom = `${nomDe(p).slice(0, 50)} (${n})`;
    noms.push(nom);
    const lignes = [...ans].map(([year, earnings]) => ({ year, earnings })), r = p.rente, recues = {};
    const estimees = r?.debut && r?.montant > 0 ? anneesDeRente(r.debut, r.fin || new Date().toISOString().slice(0, 7), r.montant, D.indexation, D.cpi) ?? [] : [];
    for (const x of Array.isArray(p.prestations) ? p.prestations.slice(0, 100) : []) {
      const e = estimees.find((y) => y.year === x?.year);
      if (x?.year <= 2025 && Number.isFinite(x.amount) && x.amount > 0 && !(e && Math.abs(e.amount - x.amount) < 1)) recues[x.year] = x.amount;
    }
    l.push({ nom, date: '', donnees: { dossiers: { rrq: { lignes, avis: { ancien: true, raison: {}, ...(p.totalReleve > 0 ? { totaux: [{ montant: p.totalReleve, fort: true }] } : {}) }, confirme: lignes.every((x) => x.earnings !== null) } }, recoit: null, rente: null, recues } });
  }
  return nettoyerListe(l);
}
/** The old state without the person a report came from. null when nobody is left, or when it cannot be read. */
export function sansPersonne(o, nom) {
  const P = gens(o), base = nom.replace(/ \(\d+\)$/, '');
  const restent = (P ?? []).filter((p) => !memeNom(nomDe(p), nom) && !memeNom(nomDe(p), base));
  return restent.length && Array.isArray(o.profils) ? { ...o, profils: restent } : null;
}
