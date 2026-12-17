// The codes that keep one person to one line in the public database (DECISIONS 065). Everything here runs on the person's device:
// the client number is read from the statement, turned into a code by a deliberately slow hash, and never kept nor sent as such.
// The relay then turns each code into another one with its secret key; only that result is public.

const SEL = 'monbasdelaine.org/partage/1', TOURS = 600_000; // about half a second here, very costly for anyone trying every possible number
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

/**
 * The Retraite Québec client number on a statement ("Numéro de client : CL# #### ####"), as CL and 9 digits, or null.
 * With text, it follows its label. Drawn as shapes, only the digits are read: the header line of three groups of 1, 4 and 4 digits, first page.
 */
export function numeroClient(lignes) {
  const page = (lignes ?? []).filter((l) => l.page === lignes[0]?.page), texte = (l) => l.cellules.map((c) => c.t).join(' ');
  for (const l of page) {
    const m = /num[ée]ro\s+de\s+client\s*:?\s*C\s*L\s*(\d)\s*(\d{4})\s*(\d{4})(?!\d)/i.exec(texte(l));
    if (m) return `CL${m[1]}${m[2]}${m[3]}`;
  }
  for (const l of page.slice(0, 12)) {
    const chiffres = texte(l).replace(/[^\d\s]/g, ' ').trim().replace(/\s+/g, ' ');
    if (/^\d \d{4} \d{4}$/.test(chiffres)) return `CL${chiffres.replace(/ /g, '')}`;
  }
  return null;
}
/** The code of a client number: PBKDF2-SHA256, 600 000 rounds, 32 bytes in hexadecimal. */
export async function cleDe(numero) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(numero.toUpperCase()), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(SEL), iterations: TOURS }, k, 256));
}
/** Without a client number: a code drawn at random, which belongs to one report. */
export const cleAleatoire = () => hex(crypto.getRandomValues(new Uint8Array(32)));
/** The fingerprint of a statement: the years and earnings read, in a fixed form. It tells a share of the same statement, not a person. */
export async function empreinteDe(lignes) {
  const t = `rrq|${[...lignes].sort((a, b) => a.year - b.year).map((x) => `${x.year}:${x.earnings === null ? '' : Math.round(x.earnings * 100)}`).join(',')}`;
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
}
export const CLE = /^[0-9a-f]{64}$/;
/**
 * The year of birth on a statement ("Date de naissance : 31 octobre 1950"), or null. Drawn as shapes, only the digits are read: a header line of a day and a year,
 * the year at least 16 years before now (the statement's own date, also a day and a year, is recent). Only its decade is ever used.
 */
export function anneeNaissance(lignes, cetAn = new Date().getFullYear()) {
  const page = (lignes ?? []).filter((l) => l.page === lignes[0]?.page), texte = (l) => l.cellules.map((c) => c.t).join(' ');
  for (const l of page) { const m = /naissance\s*:?\s*\d{1,2}(?:er)?\s+\p{L}+\s+(\d{4})/iu.exec(texte(l)); if (m) return +m[1]; }
  for (const l of page.slice(0, 12)) {
    const m = /^\d{1,2} (\d{4})$/.exec(texte(l).replace(/[^\d\s]/g, ' ').trim().replace(/\s+/g, ' '));
    if (m && +m[1] >= 1900 && +m[1] <= cetAn - 16) return +m[1];
  }
  return null;
}
/** The decade asked in a share: 1930 stands for before 1940, 2000 for 2000 or later. */
export const decennieDe = (an) => (an ? Math.min(2000, Math.max(1930, Math.floor(an / 10) * 10)) : null);
