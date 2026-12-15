// The only file that can send something, and only on the person's click: one share, checked just before it leaves (DECISIONS 036 and 056).
import { validerPartage } from './anonyme.js';

/** The relay's address. Empty: nothing can be sent. When it is set, the security rule in index.html must name it too (tests/envoi.test.mjs). */
export const RELAIS = '';
/** 'ouvert': shares are sent. 'essai': on this computer's preview, everything but the sending. 'bientot': step 4 says so and shows no form. */
export const etatEnvoi = (hote, relais = RELAIS) => (relais ? 'ouvert' : /^(127\.0\.0\.1|localhost)$/.test(hote) ? 'essai' : 'bientot');
/** True once the relay has written the line. No cookie, no address of the page: only the fields shown. */
export async function envoyer(partage, relais = RELAIS) {
  const s = validerPartage(partage);
  if (!s || !relais) return false;
  try { return (await fetch(relais, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(s), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' })).status === 201; } catch { return false; }
}
