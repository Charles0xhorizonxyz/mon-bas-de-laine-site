// The people a person keeps on this device. Pure functions: no DOM, no storage, no network.
export const REGIMES = ['rrq', 'public', 'ccq', 'autre', 'rpc'];
const texteCourt = (x) => (typeof x === 'string' ? x.replace(/[\u0000-\u001F]/g, ' ').trim().slice(0, 60) : '');
export const VOIES = ['web', 'poste', 'tel'];
const jourValide = (s) => typeof s === 'string' && /^(19|20)\d\d-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(`${s}T12:00:00Z`)) && new Date(`${s}T12:00:00Z`).toISOString().slice(0, 10) === s;
/** The day n working days after a day (weekends skipped, public holidays not known). null when the day is not one. */
export function apresJoursOuvrables(jour, n) {
  if (!jourValide(jour)) return null;
  const d = new Date(`${jour}T12:00:00Z`);
  for (let i = n; i > 0;) { d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() % 6 !== 0) i--; }
  return d.toISOString().slice(0, 10);
}
const PARTS = ['employee', 'both', 'self'];

export function nouveauProfil(id, nom, lien = 'moi') {
  return { id, nom: texteCourt(nom), lien: lienValide(lien), regimes: {}, coches: {}, demandes: {}, entrees: [], prestations: [], rente: null, totalReleve: null, part: 'employee', demo: false };
}
export const LIENS = ['moi', 'famille', 'ami', 'decede'];
function lienValide(l) { return LIENS.includes(l) ? l : 'moi'; }

/** Keep only what we know, from any file: nothing else in it can reach the page. null when it is not a profile. */
export function nettoyerProfil(p) {
  if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !/^[\w-]{1,40}$/.test(p.id)) return null;
  const q = nouveauProfil(p.id, p.nom, p.lien);
  for (const k of REGIMES) if (typeof p.regimes?.[k] === 'boolean') q.regimes[k] = p.regimes[k];
  for (const [k, v] of Object.entries(p.coches ?? {})) if (/^[a-z]{1,8}-\d{1,2}$/.test(k) && v === true) q.coches[k] = true;
  for (const k of REGIMES) {
    const d = p.demandes?.[k], x = {};
    if (VOIES.includes(d?.voie)) x.voie = d.voie;
    if (jourValide(d?.le)) x.le = d.le;
    if (d?.recu === true) x.recu = true;
    if (Object.keys(x).length) q.demandes[k] = x;
  }
  if (Array.isArray(p.entrees)) {
    q.entrees = p.entrees.slice(0, 120).filter((e) => e && typeof e === 'object').map((e) => ({
      year: Number.isInteger(e.year) && e.year >= 1900 && e.year <= 2100 ? e.year : null,
      earnings: typeof e.earnings === 'number' && Number.isFinite(e.earnings) && e.earnings >= 0 ? e.earnings : null,
      ...(typeof e.lu === 'number' && Number.isFinite(e.lu) && e.lu >= 0 ? { lu: e.lu } : {}),
    }));
  }
  const positif = (x) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : null), mois = (m) => (typeof m === 'string' && /^(19|20)\d\d-(0[1-9]|1[0-2])$/.test(m) ? m : '');
  if (Array.isArray(p.prestations)) q.prestations = p.prestations.slice(0, 80).filter((e) => e && typeof e === 'object').map((e) => ({ year: Number.isInteger(e.year) && e.year >= 1900 && e.year <= 2100 ? e.year : null, amount: positif(e.amount) }));
  if (p.rente && typeof p.rente === 'object') q.rente = { debut: mois(p.rente.debut), fin: mois(p.rente.fin), montant: positif(p.rente.montant) };
  q.totalReleve = positif(p.totalReleve);
  if (PARTS.includes(p.part)) q.part = p.part;
  q.demo = p.demo === true;
  return q;
}

/** Whole saved state, cleaned. null when nothing usable. Reads the first version too (one unnamed person). */
export function nettoyerEtat(o, idDe) {
  if (!o || typeof o !== 'object') return null;
  if (Array.isArray(o.profils)) {
    const vus = new Set(), profils = [];
    for (const p of o.profils.slice(0, 200)) { const q = nettoyerProfil(p); if (q && !vus.has(q.id)) { vus.add(q.id); profils.push(q); } }
    if (!profils.length) return null;
    return { v: 2, actif: vus.has(o.actif) ? o.actif : profils[0].id, profils };
  }
  if (Array.isArray(o.entrees)) {
    const q = nettoyerProfil({ ...o, id: idDe(), nom: '', lien: 'moi' });
    return q && { v: 2, actif: q.id, profils: [q] };
  }
  return null;
}

/** Add the people of a backup. Nothing is ever lost: the same person with other content comes in as a second one. */
export function fusionner(etat, autre, idDe, suffixe) {
  const profils = etat.profils.slice();
  let ajoutes = 0;
  for (const p of autre.profils) {
    const meme = profils.find((x) => x.id === p.id);
    if (!meme) { profils.push(p); ajoutes++; continue; }
    if (JSON.stringify(nettoyerProfil(meme)) === JSON.stringify(nettoyerProfil(p))) continue;
    const nom = `${p.nom} ${suffixe}`.trim().slice(0, 60), cle = (x) => JSON.stringify({ ...nettoyerProfil(x), id: '', nom: '' });
    if (profils.some((x) => x.id !== p.id && x.nom === nom && cle(x) === cle(p))) continue; // this same backup was opened before
    profils.push({ ...p, id: idDe(), nom });
    ajoutes++;
  }
  return { etat: { ...etat, profils }, ajoutes };
}

const plat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** People whose name or relation label contains the words looked for, accents and case aside. */
export function chercher(profils, mots, libelle) {
  const m = plat(mots).trim().split(/\s+/).filter(Boolean);
  return profils.filter((p) => { const t = plat(`${p.nom} ${libelle(p)}`); return m.every((x) => t.includes(x)); });
}

/** A person with nothing entered is not worth keeping when a backup arrives. */
export const estVide = (p) => !p.nom && !p.entrees.length && !p.prestations.length && !Object.keys(p.regimes).length && !Object.keys(p.coches).length && !Object.keys(p.demandes).length;
