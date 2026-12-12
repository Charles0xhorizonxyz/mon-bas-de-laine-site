// An anonymous share (DECISIONS 036): the few rounded figures a person may send to the public database, nothing else.
// The same rules run in the page (to show exactly what leaves) and in the relay (to refuse anything else).

/** The only fields a share may hold, in the order of the CSV. */
export const CHAMPS_PARTAGE = ['annee', 'regime', 'decennie', 'cotise', 'valeur', 'rente'];
export const REGIMES_PARTAGE = ['rrq'];
const PARTAGE_ANNEE_MIN = 2026, PARTAGE_DECENNIE_MIN = 1960, PARTAGE_PLAFOND = 10_000_000, PARTAGE_RENTE_MAX = 10_000;

export const arrondirPas = (n, pas) => Math.round(n / pas) * pas;

/**
 * Build a share from the person's result. Returns null when there is nothing sound to share.
 * @param {{ regime: string, premiereAnnee: number, cotise: number, valeur: number, renteMensuelle?: number|null, annee: number }} r
 */
export function construirePartage({ regime, premiereAnnee, cotise, valeur, renteMensuelle = null, annee }) {
  if (!REGIMES_PARTAGE.includes(regime) || !Number.isInteger(premiereAnnee) || !Number.isFinite(cotise) || !Number.isFinite(valeur)) return null;
  const rente = Number.isFinite(renteMensuelle) && renteMensuelle > 0 ? arrondirPas(renteMensuelle, 50) : null;
  return validerPartage({ annee, regime, decennie: Math.floor(premiereAnnee / 10) * 10, cotise: arrondirPas(cotise, 1000), valeur: arrondirPas(valeur, 1000), rente });
}

/** Accept a share only if it holds exactly the allowed fields, each in range and rounded. Returns a clean copy or null. */
export function validerPartage(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const cles = Object.keys(o);
  if (cles.length !== CHAMPS_PARTAGE.length || !CHAMPS_PARTAGE.every((k) => cles.includes(k))) return null;
  const { annee, regime, decennie, cotise, valeur, rente } = o;
  const entier = (n, min, max, pas) => Number.isInteger(n) && n >= min && n <= max && n % pas === 0;
  if (!entier(annee, PARTAGE_ANNEE_MIN, 2100, 1)) return null;
  if (!REGIMES_PARTAGE.includes(regime)) return null;
  if (!entier(decennie, PARTAGE_DECENNIE_MIN, annee, 10)) return null;
  if (!entier(cotise, 0, PARTAGE_PLAFOND, 1000) || !entier(valeur, 0, PARTAGE_PLAFOND, 1000)) return null;
  if (rente !== null && !entier(rente, 50, PARTAGE_RENTE_MAX, 50)) return null;
  return { annee, regime, decennie, cotise, valeur, rente };
}

export const ENTETE_PARTAGE = CHAMPS_PARTAGE.join(',');
/** One CSV line; an empty cell for a pension not given. */
export const lignePartage = (s) => CHAMPS_PARTAGE.map((k) => (s[k] === null ? '' : String(s[k]))).join(',');
/** Read the CSV back, keeping only valid lines. */
export function lirePartages(csv) {
  const [tete, ...lignes] = csv.trim().split(/\r?\n/);
  if (tete !== ENTETE_PARTAGE) return [];
  return lignes.map((l) => {
    const c = l.split(',');
    if (c.length !== CHAMPS_PARTAGE.length) return null;
    const o = Object.fromEntries(CHAMPS_PARTAGE.map((k, i) => [k, k === 'regime' ? c[i] : c[i] === '' ? null : Number(c[i])]));
    return validerPartage(o);
  }).filter(Boolean);
}
