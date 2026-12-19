// An anonymous share (DECISIONS 036, 042, 056, 066): rounded figures, broad answers and the report's years, rounded, that a person may add to the public database, nothing else.
// The same rules run in the page (to show exactly what leaves), in the relay (to refuse anything else) and in the public report.

/** The only fields a share may hold, in the order of the CSV. */
export const CHAMPS_PARTAGE = ['annee', 'regime', 'decennie', 'cotise', 'valeur', 'rente', 'naissance', 'situation', 'travail', 'source'];
export const REGIMES_PARTAGE = ['rrq'];
/** The answers allowed. Broad groups on purpose: a precise job beside an amount could point to one person. */
export const CHOIX_PARTAGE = {
  naissance: [1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000], // 1930: before 1940; 2000: 2000 or later
  situation: ['travail', 'rente', 'autre'],
  travail: ['bureau', 'sante', 'education', 'construction', 'usine', 'commerce', 'autonome', 'autre'],
  source: ['pdf', 'corrige', 'main', 'ancien'],
};
// both halves counted: the most anyone can have paid from 1966 to 2025 is 154 497 $, worth 1 018 062 $ at the end of 2025
const PARTAGE_ANNEE_MIN = 2026, PARTAGE_DECENNIE_MIN = 1960, PARTAGE_COTISE_MAX = 250_000, PARTAGE_VALEUR_MAX = 2_000_000, PARTAGE_RENTE_MAX = 5_000;

export const arrondirPas = (n, pas) => Math.round(n / pas) * pas || 0; // never -0

/**
 * The report's year table, one line a year (DECISIONS 066): every column, in the order of the table. Earnings to the nearest 1 000 $; your share and the
 * employer's to 50 $ (so the total is to 100 $); every other amount to 100 $; rates and returns in percent, as published. Before the account starts, a
 * year has no value, return nor gain: those cells stay empty.
 */
export const CHAMPS_ANNEE = ['an', 'revenu', 'taux', 'cotisation', 'part_employeur', 'total_verse', 'dont_supplementaire', 'rente_recue', 'valeur_actuelle', 'rendement_fonds', 'rendement_cumule', 'gain', 'valeur_cumulee'];
const COMPTE = ['valeur_actuelle', 'rendement_fonds', 'rendement_cumule', 'gain', 'valeur_cumulee'], ANNEES_MAX = 100, AN_MIN = 1966;
const decimales = (n, d) => Math.round(n * 10 ** d) / 10 ** d || 0;
/** One year of the report, exact, made into its shared form. l: { an, revenu, taux, cotisation (your share), supp (of the total, additional plan), recu, actuelle, fonds, realise, gain, cumul }. */
export function anneePartage(l) {
  const moi = arrondirPas(l.cotisation ?? 0, 50), compte = Number.isFinite(l.fonds);
  return { an: l.an, revenu: arrondirPas(l.revenu ?? 0, 1000), taux: decimales(l.taux ?? 0, 3), cotisation: moi, part_employeur: moi, total_verse: 2 * moi, dont_supplementaire: arrondirPas(l.supp ?? 0, 100), rente_recue: arrondirPas(l.recu ?? 0, 100),
    valeur_actuelle: compte ? arrondirPas(l.actuelle, 100) : null, rendement_fonds: compte ? decimales(l.fonds, 2) : null, rendement_cumule: compte ? decimales(l.realise, 2) : null, gain: compte ? arrondirPas(l.gain, 100) : null, valeur_cumulee: compte ? arrondirPas(l.cumul, 100) : null };
}
/** One year, checked: exactly the fields, each in range and rounded. Returns a clean copy or null. */
export function validerAnnee(o, annee) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const cles = Object.keys(o);
  if (cles.length !== CHAMPS_ANNEE.length || !CHAMPS_ANNEE.every((k) => cles.includes(k))) return null;
  const pas = (n, min, max, p) => Number.isInteger(n) && n >= min && n <= max && n % p === 0, dec = (n, min, max, d) => typeof n === 'number' && n >= min && n <= max && decimales(n, d) === n;
  const { an, revenu, taux, cotisation, part_employeur, total_verse, dont_supplementaire, rente_recue } = o;
  if (!pas(an, AN_MIN, annee, 1) || !pas(revenu, 0, 300_000, 1000) || !dec(taux, 0, 20, 3) || !pas(cotisation, 0, 20_000, 50) || part_employeur !== cotisation || total_verse !== 2 * cotisation) return null;
  if (!pas(dont_supplementaire, 0, 40_000, 100) || !pas(rente_recue, 0, 100_000, 100)) return null;
  const vides = COMPTE.filter((k) => o[k] === null).length;
  if (vides === COMPTE.length) return { ...o };
  if (vides || !pas(o.valeur_actuelle, -2_000_000, 2_000_000, 100) || !pas(o.gain, -2_000_000, 2_000_000, 100) || !pas(o.valeur_cumulee, -2_000_000, 2_000_000, 100) || !dec(o.rendement_fonds, -100, 100, 2) || !dec(o.rendement_cumule, -100, 100, 2)) return null;
  return Object.fromEntries(CHAMPS_ANNEE.map((k) => [k, o[k]]));
}
/** The years of a share, checked: one a year, oldest first, at most 100. */
function validerAnnees(l, annee) {
  if (!Array.isArray(l) || l.length > ANNEES_MAX) return null;
  const v = l.map((x) => validerAnnee(x, annee));
  return v.every((x, i) => x && (i === 0 || x.an > v[i - 1].an)) ? v : null;
}

/**
 * Build a share from the person's result. Returns null when there is nothing sound to share.
 * cotise and valeur: both halves, before any pension received. renteMensuelle: received (situation 'rente') or expected at 65 ('travail'); left out otherwise.
 */
export function construirePartage({ regime, premiereAnnee, cotise, valeur, annee, source, renteMensuelle = null, naissance = null, situation = null, travail = null, annees = [] }) {
  if (!REGIMES_PARTAGE.includes(regime) || !Number.isInteger(premiereAnnee) || !Number.isFinite(cotise) || !Number.isFinite(valeur)) return null;
  const rente = (situation === 'rente' || situation === 'travail') && Number.isFinite(renteMensuelle) && renteMensuelle > 0 ? Math.max(50, arrondirPas(renteMensuelle, 50)) : null;
  return validerPartage({ annee, regime, decennie: Math.floor(premiereAnnee / 10) * 10, cotise: arrondirPas(cotise, 1000), valeur: arrondirPas(valeur, 1000), rente, naissance, situation, travail, source, annees: annees.map(anneePartage) });
}

/** Accept a share only if it holds exactly the allowed fields and its years, each in range and rounded. Returns a clean copy or null. */
export function validerPartage(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const cles = Object.keys(o);
  if (cles.length !== CHAMPS_PARTAGE.length + 1 || !CHAMPS_PARTAGE.every((k) => cles.includes(k)) || !cles.includes('annees')) return null;
  const { annee, regime, decennie, cotise, valeur, rente, naissance, situation, travail, source } = o;
  const entier = (n, min, max, pas) => Number.isInteger(n) && n >= min && n <= max && n % pas === 0;
  if (!entier(annee, PARTAGE_ANNEE_MIN, 2100, 1) || !REGIMES_PARTAGE.includes(regime) || !entier(decennie, PARTAGE_DECENNIE_MIN, annee, 10)) return null;
  if (!entier(cotise, 1000, PARTAGE_COTISE_MAX, 1000) || !entier(valeur, 1000, PARTAGE_VALEUR_MAX, 1000)) return null;
  for (const k of ['naissance', 'situation', 'travail']) if (o[k] !== null && !CHOIX_PARTAGE[k].includes(o[k])) return null;
  if (!CHOIX_PARTAGE.source.includes(source)) return null;
  if (rente !== null && (!entier(rente, 50, PARTAGE_RENTE_MAX, 50) || !['rente', 'travail'].includes(situation))) return null;
  const annees = validerAnnees(o.annees, annee);
  if (!annees) return null;
  return { annee, regime, decennie, cotise, valeur, rente, naissance, situation, travail, source, annees };
}

export const ENTETE_PARTAGE = CHAMPS_PARTAGE.join(',');
/** The file of 2026-12-17 to 2026-12-19: two opaque codes made by the relay (DECISIONS 065), then the share, one line per person. */
export const ENTETE_CSV_SANS_ANNEES = `id,empreinte,${ENTETE_PARTAGE}`;
/** The public file (DECISIONS 066): one line per person and year; the codes and the person's figures repeated on each of their lines. */
export const ENTETE_CSV = `${ENTETE_CSV_SANS_ANNEES},${CHAMPS_ANNEE.join(',')}`;
export const CODE = /^[0-9a-f]{32}$/;
const cellule = (v) => (v === null || v === undefined ? '' : String(v));
/** The person's part of a line; an empty cell for a question not answered. */
export const lignePartage = (s) => CHAMPS_PARTAGE.map((k) => cellule(s[k])).join(',');
const SANS_ANNEE = ','.repeat(CHAMPS_ANNEE.length - 1);
/** The lines of one person: one a year; a share of before, without its years, keeps one line with the year cells empty. */
export const textePersonne = ({ id, empreinte, partage }) => {
  const tete = `${id},${empreinte},${lignePartage(partage)}`;
  return partage.annees.length ? partage.annees.map((a) => `${tete},${CHAMPS_ANNEE.map((k) => cellule(a[k])).join(',')}`).join('\n') : `${tete},${SANS_ANNEE}`;
};
const MOTS = ['regime', 'situation', 'travail', 'source'], nombre = (c) => (c === '' ? null : Number(c));
const lirePersonne = (c) => Object.fromEntries(CHAMPS_PARTAGE.map((k, i) => [k, c[i] === '' ? null : MOTS.includes(k) ? c[i] : Number(c[i])]));
const lireAnnee = (c) => (c.every((x) => x === '') ? null : Object.fromEntries(CHAMPS_ANNEE.map((k, i) => [k, nombre(c[i])])));
/** The people of the public file, each with their codes and years; a person with any line not valid is left out. The files of before are read too. */
export function lireLignes(csv) {
  const [tete, ...lignes] = csv.trim().split(/\r?\n/), forme = tete === ENTETE_CSV ? 'annees' : tete === ENTETE_CSV_SANS_ANNEES ? 'codes' : tete === ENTETE_PARTAGE ? 'ancien' : null;
  if (!forme) return [];
  const np = CHAMPS_PARTAGE.length, n = np + (forme === 'ancien' ? 0 : 2) + (forme === 'annees' ? CHAMPS_ANNEE.length : 0), gens = [];
  for (const l of lignes) {
    const c = l.split(','), avec = forme !== 'ancien';
    if (c.length !== n || (avec && (!CODE.test(c[0]) || !CODE.test(c[1])))) { gens.push(null); continue; }
    const id = avec ? c[0] : null, empreinte = avec ? c[1] : null, p = c.slice(avec ? 2 : 0, (avec ? 2 : 0) + np), cle = p.join(','), annee = forme === 'annees' ? lireAnnee(c.slice(np + 2)) : null;
    const der = gens.at(-1);
    if (id && der && der.id === id) { if (der.cle !== cle || !annee) der.mauvais = true; else der.annees.push(annee); continue; } // the same person's next year
    gens.push({ id, empreinte, cle, personne: lirePersonne(p), annees: annee ? [annee] : [] });
  }
  return gens.filter((g) => g && !g.mauvais).map((g) => ({ id: g.id, empreinte: g.empreinte, partage: validerPartage({ ...g.personne, annees: g.annees }) })).filter((x) => x.partage);
}
/** Read the CSV back: the shares only, keeping only valid ones. */
export const lirePartages = (csv) => lireLignes(csv).map((x) => x.partage);
/**
 * The file as blocks of text, one per person, without checking each line again (the relay's work, kept quick on a large file). Only lines with codes are kept;
 * a file of before, without the year cells, gets them empty. → [{ id, empreinte, texte }]
 */
export function blocs(csv) {
  const [tete, ...lignes] = csv.trim().split(/\r?\n/), sans = tete === ENTETE_CSV_SANS_ANNEES;
  if (tete !== ENTETE_CSV && !sans) return [];
  const l = [];
  for (const x of lignes) {
    const id = x.slice(0, 32), empreinte = x.slice(33, 65);
    if (!CODE.test(id) || x[32] !== ',' || !CODE.test(empreinte)) continue;
    const texte = sans ? `${x},${SANS_ANNEE}` : x, der = l.at(-1);
    if (der && der.id === id) der.texte += `\n${texte}`; else l.push({ id, empreinte, texte });
  }
  return l;
}
/** Blocks written back as the public file. */
export const ecrireBlocs = (l) => `${ENTETE_CSV}\n${l.map((x) => `${x.texte}\n`).join('')}`;
/** The public file written back from its people. */
export const ecrireLignes = (l) => `${ENTETE_CSV}\n${l.filter((x) => x.id).map((x) => `${textePersonne(x)}\n`).join('')}`;
