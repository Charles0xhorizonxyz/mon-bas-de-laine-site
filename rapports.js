// Named reports kept in this browser, and the one file that holds them all. Pure: no DOM, no network, no storage here.
// Everything read back is rebuilt field by field: a file can come from anywhere.
export const REGIMES = ['rrq', 'rregop', 'rrpe'];
/** Why a year is to be checked first; the words are in app.js, in both languages. */
export const RAISONS = ['ecartee', 'doublon', 'incertain', 'loin'];
export const FORMAT = 'mon-bas-de-laine', MAX = 100, MAX_RECUE = 60000; // a year of pension: twelve times the monthly limit
const an = (y) => Number.isInteger(y) && y >= 1966 && y <= 2100, montant = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x < 1e8;
const liste = (x) => (Array.isArray(x) ? x.slice(0, 200) : []), vide = () => ({ lignes: [], avis: { raison: {} }, confirme: false });
export const nomPropre = (n) => String(n ?? '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
export const memeNom = (a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }) === 0;

function nettoyerDossier(d) {
  const vues = new Set(), a = d?.avis ?? {}, r = vide();
  for (const x of liste(d?.lignes)) if (an(x?.year) && !vues.has(x.year)) { vues.add(x.year); r.lignes.push({ year: x.year, earnings: montant(x.earnings) ? x.earnings : null }); }
  r.lignes.sort((p, q) => p.year - q.year);
  if (!r.lignes.length) return r;
  for (const k of ['pdf', 'formes', 'corrige', 'ancien']) if (a[k] === true) r.avis[k] = true;
  if (Number.isInteger(a.rpc) && a.rpc > 0) r.avis.rpc = a.rpc;
  const notees = liste(a.notees).filter(an), totaux = liste(a.totaux).filter((x) => montant(x?.montant)).map((x) => ({ montant: x.montant, fort: x.fort === true }));
  if (notees.length) r.avis.notees = notees;
  if (totaux.length) r.avis.totaux = totaux;
  for (const y of vues) if (RAISONS.includes(a.raison?.[y])) r.avis.raison[y] = a.raison[y];
  r.confirme = d.confirme === true && r.lignes.some((x) => x.earnings !== null);
  return r;
}
/** The work of one person, safe to use, or null when there is nothing in it. */
export function nettoyer(x) {
  if (!x || typeof x !== 'object') return null;
  const dossiers = Object.fromEntries(REGIMES.map((k) => [k, nettoyerDossier(x.dossiers?.[k])]));
  if (!REGIMES.some((k) => dossiers[k].lignes.length)) return null;
  const r = x.rente, bonne = r && /^(19[67]\d|19[89]\d|20\d\d)-(0[1-9]|1[0-2])$/.test(r.debut) && (r.age === null ? r.tableau === true : Number.isInteger(r.age) && r.age >= 60 && r.age <= 72) && montant(r.montant) && r.montant > 0 && r.montant < 5000;
  const rente = x.recoit === 'oui' && bonne ? { debut: r.debut, age: r.age, montant: r.montant, estime: r.estime === true, ...(r.tableau === true ? { tableau: true } : {}) } : null;
  // yearly amounts from the slips; the key is there only when there are some, so that older reports stay identical
  const recues = x.recoit === 'non' ? [] : Object.entries(x.recues ?? {}).slice(0, 200).filter(([y, m]) => /^\d{4}$/.test(y) && an(+y) && montant(m) && m < MAX_RECUE);
  const code = x.code && /^[0-9a-f]{64}$/.test(x.code.cle) && ['client', 'rapport'].includes(x.code.source) ? { cle: x.code.cle, source: x.code.source } : null; // the anonymous code (065); the key is there only when there is one, so that older reports stay identical
  return { dossiers, recoit: rente ? 'oui' : x.recoit === 'non' ? 'non' : null, rente, ...(recues.length ? { recues: Object.fromEntries(recues) } : {}), partage: x.partage === true, ...(code ? { code } : {}), ...([1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000].includes(x.naissance) ? { naissance: x.naissance } : {}) };
}
/** Every report of a list that can be read: [{ nom, date, donnees }]. */
export function nettoyerListe(l) {
  const r = [];
  for (const x of liste(l)) {
    const nom = nomPropre(x?.nom), donnees = nettoyer(x?.donnees);
    if (nom && donnees && r.length < MAX && !r.some((y) => memeNom(y.nom, nom))) r.push({ nom, date: /^\d{4}-\d\d-\d\d$/.test(x.date) ? x.date : '', donnees });
  }
  return r;
}
/** One report put in the list: the one of that name is replaced, otherwise it is added at the top. */
export function ranger(l, rapport) {
  const i = l.findIndex((x) => memeNom(x.nom, rapport.nom));
  return i < 0 ? [rapport, ...l] : l.map((x, k) => (k === i ? rapport : x));
}
/** A file's reports added to those already here. Nothing here is replaced: another content under a known name gets a number. */
export function fusionner(ici, venus) {
  const r = [...ici], ajoutes = [];
  let pareils = 0, trop = 0;
  for (const x of venus) {
    const texte = JSON.stringify(x.donnees), base = x.nom;
    const pareil = (y) => JSON.stringify(y.donnees) === texte && (memeNom(y.nom, base) || (y.nom.startsWith(base.slice(0, 50)) && / \(\d+\)$/.test(y.nom)));
    if (r.some(pareil)) { pareils++; continue; }
    if (r.length >= MAX) { trop++; continue; }
    let nom = base;
    for (let n = 2; r.some((y) => memeNom(y.nom, nom)); n++) nom = `${base.slice(0, 50)} (${n})`;
    r.push({ ...x, nom }); ajoutes.push(nom);
  }
  return { liste: r, ajoutes, pareils, trop };
}
export const enFichier = (l) => ({ format: FORMAT, version: 1, rapports: l });
/** The reports of a parsed file, or null when it is not one of ours. */
export const duFichier = (x) => (x && x.format === FORMAT && Array.isArray(x.rapports) ? nettoyerListe(x.rapports) : null);
/** Average yearly return over a period: the same rate each year would give the same growth. null when a year is missing. */
export function rendementMoyen(rendements, de, a) {
  let f = 1;
  for (let y = de; y <= a; y++) { const r = rendements.find((x) => x.year === y); if (!r) return null; f *= 1 + r.pct / 100; }
  return a >= de ? (f ** (1 / (a - de + 1)) - 1) * 100 : null;
}
