// An anonymous share (DECISIONS 036, 042, 056): the few rounded figures and broad answers a person may add to the public database, nothing else.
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

export const arrondirPas = (n, pas) => Math.round(n / pas) * pas;

/**
 * Build a share from the person's result. Returns null when there is nothing sound to share.
 * cotise and valeur: both halves, before any pension received. renteMensuelle: received (situation 'rente') or expected at 65 ('travail'); left out otherwise.
 */
export function construirePartage({ regime, premiereAnnee, cotise, valeur, annee, source, renteMensuelle = null, naissance = null, situation = null, travail = null }) {
  if (!REGIMES_PARTAGE.includes(regime) || !Number.isInteger(premiereAnnee) || !Number.isFinite(cotise) || !Number.isFinite(valeur)) return null;
  const rente = (situation === 'rente' || situation === 'travail') && Number.isFinite(renteMensuelle) && renteMensuelle > 0 ? Math.max(50, arrondirPas(renteMensuelle, 50)) : null;
  return validerPartage({ annee, regime, decennie: Math.floor(premiereAnnee / 10) * 10, cotise: arrondirPas(cotise, 1000), valeur: arrondirPas(valeur, 1000), rente, naissance, situation, travail, source });
}

/** Accept a share only if it holds exactly the allowed fields, each in range and rounded. Returns a clean copy or null. */
export function validerPartage(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const cles = Object.keys(o);
  if (cles.length !== CHAMPS_PARTAGE.length || !CHAMPS_PARTAGE.every((k) => cles.includes(k))) return null;
  const { annee, regime, decennie, cotise, valeur, rente, naissance, situation, travail, source } = o;
  const entier = (n, min, max, pas) => Number.isInteger(n) && n >= min && n <= max && n % pas === 0;
  if (!entier(annee, PARTAGE_ANNEE_MIN, 2100, 1) || !REGIMES_PARTAGE.includes(regime) || !entier(decennie, PARTAGE_DECENNIE_MIN, annee, 10)) return null;
  if (!entier(cotise, 1000, PARTAGE_COTISE_MAX, 1000) || !entier(valeur, 1000, PARTAGE_VALEUR_MAX, 1000)) return null;
  for (const k of ['naissance', 'situation', 'travail']) if (o[k] !== null && !CHOIX_PARTAGE[k].includes(o[k])) return null;
  if (!CHOIX_PARTAGE.source.includes(source)) return null;
  if (rente !== null && (!entier(rente, 50, PARTAGE_RENTE_MAX, 50) || !['rente', 'travail'].includes(situation))) return null;
  return { annee, regime, decennie, cotise, valeur, rente, naissance, situation, travail, source };
}

export const ENTETE_PARTAGE = CHAMPS_PARTAGE.join(',');
/** The public file: two opaque codes made by the relay (DECISIONS 065), then the share. id: one person or one report; empreinte: one statement. */
export const ENTETE_CSV = `id,empreinte,${ENTETE_PARTAGE}`;
export const CODE = /^[0-9a-f]{32}$/;
/** One CSV line; an empty cell for a question not answered. */
export const lignePartage = (s) => CHAMPS_PARTAGE.map((k) => (s[k] === null ? '' : String(s[k]))).join(',');
const lirePartage = (c) => { const mots = ['regime', 'situation', 'travail', 'source']; return validerPartage(Object.fromEntries(CHAMPS_PARTAGE.map((k, i) => [k, c[i] === '' ? null : mots.includes(k) ? c[i] : Number(c[i])]))); };
/** The lines of the public file, each with its codes; only valid ones. The file of before (without codes) is read too. */
export function lireLignes(csv) {
  const [tete, ...lignes] = csv.trim().split(/\r?\n/), avec = tete === ENTETE_CSV;
  if (!avec && tete !== ENTETE_PARTAGE) return [];
  return lignes.map((l) => {
    const c = l.split(','), n = CHAMPS_PARTAGE.length + (avec ? 2 : 0);
    if (c.length !== n || (avec && (!CODE.test(c[0]) || !CODE.test(c[1])))) return null;
    const partage = lirePartage(avec ? c.slice(2) : c);
    return partage && { id: avec ? c[0] : null, empreinte: avec ? c[1] : null, partage };
  }).filter(Boolean);
}
/** Read the CSV back: the shares only, keeping only valid lines. */
export const lirePartages = (csv) => lireLignes(csv).map((x) => x.partage);
/** The public file written back from its lines. */
export const ecrireLignes = (l) => `${ENTETE_CSV}\n${l.filter((x) => x.id).map((x) => `${x.id},${x.empreinte},${lignePartage(x.partage)}\n`).join('')}`;
