// The only file that can send something, and only on the person's click: one share, or its withdrawal, checked just before it leaves (DECISIONS 036, 056, 065).
import { validerPartage } from './anonyme.js';
import { CLE } from './identite.js';

/** The relay's address. Empty: nothing can be sent. When it is set, the security rule in index.html must name it too (tests/envoi.test.mjs). */
export const RELAIS = 'https://mbl-relais.0xhorizon-tools.workers.dev';
/** 'essai': on this computer's preview, everything but the sending (the relay answers only the site). 'ouvert': shares are sent. 'bientot': no relay, step 3 says so and shows no form. */
export const etatEnvoi = (hote, relais = RELAIS) => (/^(127\.0\.0\.1|localhost)$/.test(hote) ? 'essai' : relais ? 'ouvert' : 'bientot');
/** The public database, read (never written) when its page opens. On this computer's preview: invented lines from maquette/, never published. */
export const ORIGINE_BASE = 'https://charles0xhorizonxyz.github.io', FICHIER_BASE = `${ORIGINE_BASE}/mon-bas-de-laine-donnees/partages.csv`;
export const baseInventee = (hote) => etatEnvoi(hote) === 'essai';
export const lireBase = (hote) => fetch(baseInventee(hote) ? '/maquette/partages-essai.csv' : FICHIER_BASE, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })
  .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.text(); });
const poster = (relais, corps) => fetch(relais, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
/**
 * Send one share with its two codes (made on the device, never the client number itself). choix: null, 'remplacer' or 'nouveau'.
 * → 'ajoute' (a new line), 'maj' (its line updated), 'meme' (the same statement is already there: ask the person), or false.
 * No cookie, no address of the page: only the fields shown.
 */
export async function envoyer({ partage, cle, empreinte, choix = null }, relais = RELAIS) {
  const s = validerPartage(partage);
  if (!s || !relais || !CLE.test(cle ?? '') || !CLE.test(empreinte ?? '') || ![null, 'remplacer', 'nouveau'].includes(choix)) return false;
  try { const r = (await poster(relais, { partage: s, cle, empreinte, ...(choix && { choix }) })).status; return r === 201 ? 'ajoute' : r === 200 ? 'maj' : r === 409 ? 'meme' : false; } catch { return false; }
}
/** Withdraw the share of this code. → true once it is gone (or was never there), false when it could not be done. */
export async function retirer(cle, relais = RELAIS) {
  if (!relais || !CLE.test(cle ?? '')) return false;
  try { const r = (await poster(relais, { retirer: cle })).status; return r === 200 || r === 404; } catch { return false; }
}
