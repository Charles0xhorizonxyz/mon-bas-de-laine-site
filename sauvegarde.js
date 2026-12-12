// A backup is the app itself with the person's data inside: one HTML file that opens without any server.
// Pure text functions: no DOM, no network.
const DEBUT = '<script id="donnees-perso" type="application/json">';
const FERME = '<' + '/script>';

/** parts: {css, code, hash, titre, icone}. donnees: the cleaned state. */
export function assembler(parts, donnees) {
  const json = JSON.stringify(donnees).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="fr-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src '${parts.hash}'; style-src 'unsafe-inline'; img-src data: blob:; form-action 'none'; base-uri 'none'">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex">
<title>${parts.titre}</title>
<link rel="icon" href="${parts.icone}">
<style id="style">${parts.css}</style>
</head>
<body>
${DEBUT}${json}${FERME}
<script id="code" type="module">${parts.code}${FERME}
</body>
</html>
`;
}

// An optional password the person chooses: AES-GCM 256 with a key derived by PBKDF2-SHA-256, all in the browser
// (Web Crypto). The password is never stored or sent; without it nobody, not even us, can read the data back.
const MDP_TOURS = 600000;
const versB64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function cleDuMot(mot, sel, tours) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(mot), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sel, iterations: tours, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
/** True for the locked form of the data. */
export const estChiffre = (x) => !!x && x.chiffre === 1 && typeof x.donnees === 'string' && typeof x.sel === 'string' && typeof x.iv === 'string';
/** The data locked with the password: {chiffre, methode, tours, sel, iv, donnees}. */
export async function chiffrer(donnees, mot) {
  const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cleDuMot(mot, sel, MDP_TOURS), new TextEncoder().encode(JSON.stringify(donnees)));
  return { chiffre: 1, methode: 'AES-GCM-256, PBKDF2-SHA-256', tours: MDP_TOURS, sel: versB64(sel), iv: versB64(iv), donnees: versB64(new Uint8Array(ct)) };
}
/** The data back, or null when the password is wrong or the file damaged. */
export async function dechiffrer(env, mot) {
  try {
    const tours = Number.isInteger(env.tours) && env.tours >= 100000 && env.tours <= 10000000 ? env.tours : MDP_TOURS;
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(env.iv) }, await cleDuMot(mot, deB64(env.sel), tours), deB64(env.donnees));
    return JSON.parse(new TextDecoder().decode(pt));
  } catch { return null; }
}

/** The data inside a backup file (or a bare JSON file), parsed but not yet cleaned. null when there is none. */
export function extraire(texte) {
  let t = texte;
  const i = texte.indexOf(DEBUT);
  if (i >= 0) {
    const j = texte.indexOf(FERME, i);
    if (j < 0) return null;
    t = texte.slice(i + DEBUT.length, j);
  }
  try { return JSON.parse(t); } catch { return null; }
}
