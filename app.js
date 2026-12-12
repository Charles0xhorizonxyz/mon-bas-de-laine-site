import { FR } from './strings.js';
import { EN } from './strings-en.js';
import { DONNEES } from './donnees.js';
import { LOGO, ICONE } from './logo.js';
import { picture, valueOf, inTodaysDollars, periodeContinue, paiementsMoyens, paiementsRregop, pouvoirAchat, etapes, anneesDeRente, bilan, rapprocher } from './valeur.js';
import { LIENS, nouveauProfil, nettoyerEtat, fusionner, chercher, estVide, VOIES, apresJoursOuvrables } from './profils.js';
import { assembler, extraire, chiffrer, dechiffrer, estChiffre } from './sauvegarde.js';
import { lireTextePdf } from './pdf.js';
import { lireReleve, masquer, douteux } from './releve.js';
import { construirePartage } from './anonyme.js';

// French at every opening (founder, 2026-12-03); English on request, for this visit only. The catch phrase stays in French.
let S = FR, LANGUE = 'fr';
const LOC = () => (LANGUE === 'en' ? 'en-CA' : 'fr-CA'), A = () => (LANGUE === 'en' ? 'to' : 'à');
const FIN = 2025;
// Who is behind the tool, and where the code is. Empty: shown without a link until the founder gives the address.
const INITIATIVE = { nom: '0xhorizon', site: 'https://0xhorizon.xyz' }, DEPOT = 'https://github.com/Charles0xhorizonxyz/mon-bas-de-laine-site';
// the 0xHorizon relay that adds an anonymous share to the public database (DECISIONS 036); empty until it is online
const RELAIS = '';
const lienExterne = (u, txt) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${txt}</a>`;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const argent = (x) => new Intl.NumberFormat(LOC(), { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 }).format(x);
const pct = (x, n = 1) => `${new Intl.NumberFormat(LOC(), { minimumFractionDigits: n, maximumFractionDigits: n }).format(x)}${LANGUE === 'en' ? '' : ' '}%`;
const periode = (a) => (a.length ? `${Math.min(...a)} ${A()} ${Math.max(...a)}` : '');
const idDe = () => `p${[...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('')}`;

// ---------- state: on this device only, nothing is ever sent ----------
const CLE = 'mon-bas-de-laine';
const FICHIER = !!$('#donnees-perso'); // this page is a backup opened from disk
let modifie = false;
let verrou = null, mdp = ''; // a backup locked with a password, waiting for it; the password chosen in this visit (memory only)
function etatVide() { const p = nouveauProfil(idDe(), '', 'moi'); return { v: 2, actif: p.id, profils: [p] }; }
function charger() {
  try {
    const t = FICHIER ? $('#donnees-perso').textContent : localStorage.getItem(CLE);
    const brut = t && JSON.parse(t);
    if (FICHIER && estChiffre(brut)) { verrou = brut; return etatVide(); }
    return (brut && nettoyerEtat(brut, idDe)) || etatVide();
  } catch { return etatVide(); }
}
let etat = charger();
function garder() {
  if (FICHIER) { modifie = true; $('#modifie').hidden = false; marquer(); return; }
  try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch { /* private mode */ }
  marquer();
}
addEventListener('beforeunload', (e) => { if (FICHIER && modifie) e.preventDefault(); });
const moi = () => etat.profils.find((p) => p.id === etat.actif) ?? etat.profils[0];
const nomDe = (p) => p.nom || (p.lien === 'moi' ? S.personnes.liens.moi : S.personnes.sansNom);

// ---------- figures ----------
const sur = (s) => s.filter((r) => ['lu', 'recoupe', 'concordant', 'reprise'].includes(r.status));
const RET = { base: sur(DONNEES.returns.base), supp: sur(DONNEES.returns.supp), rregop: sur(DONNEES.returns.rregop), rrpe: DONNEES.returns.rrpe, ccq: DONNEES.returns.ccq };
function calcul(p) {
  const r = picture(p.entrees, DONNEES.rates, RET, p.part, DONNEES.cpi, FIN);
  const comptes = r.base.rows.filter((x) => x.factor !== null);
  return { p: r, reel: pouvoirAchat(comptes, FIN, DONNEES.cpi), cot: r.years.reduce((a, y) => a + y.base, 0), annees: comptes.map((x) => x.year) };
}
const demoEntrees = () => Array.from({ length: FIN - 1992 + 1 }, (_, i) => ({ year: 1992 + i, earnings: 21000 + 1300 * i }));

// ---------- shell ----------
document.body.insertAdjacentHTML('afterbegin', `<a class="skip" href="#contenu" id="skip"></a>
<header><div class="haut"><a class="marque" href="#1"><span class="logo">${LOGO}</span><span class="nom">${S.app}<small class="devise" lang="fr">${FR.devise}</small></span></a><nav class="droite" id="menu"><span class="badge" id="modifie" hidden></span><a class="menu-lien" id="m-plus" href="#plus"></a><a class="menu-lien" id="m-apropos" href="#apropos"></a><button class="langue" id="langue"></button></nav></div></header>
<main id="contenu" tabindex="-1"></main><footer id="pied"></footer>
<dialog id="dialogue"></dialog><div id="bulle" role="status"></div>`);
function textes() {
  document.documentElement.lang = LOC();
  $('#skip').textContent = S.skip; $('#modifie').textContent = S.enregistrer.modifie; $('#menu').setAttribute('aria-label', S.etapes.menu);
  $('#m-plus').textContent = S.plus.nav; $('#m-apropos').textContent = S.apropos.nav;
  $('#pied').innerHTML = `<p><b>${S.prive}</b></p><p>${S.footer(INITIATIVE.site ? lienExterne(INITIATIVE.site, INITIATIVE.nom) : INITIATIVE.nom)}</p>`;
  const autre = LANGUE === 'en' ? 'fr' : 'en', b = $('#langue');
  b.textContent = autre === 'en' ? 'English' : 'Français'; b.lang = autre; b.setAttribute('aria-label', autre === 'en' ? 'Show this site in English' : 'Afficher le site en français');
}
textes();
$('#langue').onclick = () => { LANGUE = LANGUE === 'en' ? 'fr' : 'en'; S = LANGUE === 'en' ? EN : FR; textes(); rendre(false); $('#langue').focus(); };
// racine: the page; main: the open step's body inside it, where each step draws itself
const racine = $('#contenu'), dialogue = $('#dialogue');
let main = racine;
if (!FICHIER) $('link[rel=icon]').href = ICONE;
const bouton = (id, f) => { $(`#${id}`).onclick = f; };

{ let avant = scrollY; addEventListener('scroll', () => { const y = scrollY, h = $('header'); if (y < avant || y < h.offsetHeight) h.classList.remove('replie'); else if (y > avant + 4 && !h.contains(document.activeElement)) h.classList.add('replie'); avant = y; }, { passive: true }); }
$('#skip').onclick = (e) => { e.preventDefault(); racine.focus(); };

function ouvrir(titre, html) {
  dialogue.innerHTML = `<div class="tete"><h2>${titre}</h2><button class="lien" id="fermer">${S.fermer}</button></div>${html}`;
  if (!dialogue.open) dialogue.showModal();
  bouton('fermer', () => dialogue.close());
}

// ---------- steps ----------
const NB = 6;
const tete = (i) => `<p class="etape-n">${S.etapes.n(i, NB)}</p><h1>${S.etapes.titres[i - 1]}</h1>${etat.profils.length > 1 ? `<p class="doux">${S.etapes.dossier} <b>${esc(nomDe(moi()))}</b> · <a href="#5">${S.etapes.changer}</a></p>` : ''}`;
const piedEtape = () => '';

// ---------- step 5: name, save, share, the other files ----------
function pageEnregistrer() {
  const t = S.enregistrer, P = S.personnes, p = moi();
  main.innerHTML = `${tete(5)}<p><b>${S.prive}</b></p>
    <section class="carte"><h2>${t.dossier}</h2><label for="nom"><b>${P.nom}</b></label><input type="text" id="nom" maxlength="60" autocomplete="off" value="${esc(p.nom)}"><p class="doux">${t.nomTxt}</p>
      <h3>${t.boutons}</h3><div class="rang"><button class="btn" id="b-enregistrer">${S.actions.enregistrer}</button></div></section>
    <section class="carte"><h2>${t.dossiers}</h2><p>${t.dossiersTxt}</p><label for="cherche"><b>${P.chercher}</b></label><input type="text" id="cherche" autocomplete="off"><div id="liste-p"></div><div class="rang"><button class="btn sec" id="b-ajouter">${t.nouveau}</button></div></section>${piedEtape(5)}`;
  $('#nom').oninput = () => { p.nom = $('#nom').value.trim().slice(0, 60); garder(); rendreDossiers(); };
  bouton('b-enregistrer', ouvrirEnregistrer);
  bouton('b-ajouter', () => { const n = nouveauProfil(idDe(), '', etat.profils.some((x) => x.lien === 'moi') ? 'famille' : 'moi'); etat.profils.push(n); etat.actif = n.id; garder(); location.hash = '#1'; });
  $('#cherche').oninput = rendreDossiers;
  rendreDossiers();
}
function rendreDossiers() {
  const t = S.personnes, z = $('#liste-p');
  if (!z) return;
  const l = chercher(etat.profils, $('#cherche').value, (p) => nomDe(p));
  z.innerHTML = l.length ? l.map((p) => {
    const r = p.entrees.length ? calcul(p) : null, val = r && r.annees.length ? ` · ${argent(r.p.base.value)} (${periode(r.annees)})` : '';
    return `<div class="carte compact"><b>${esc(nomDe(p))}</b> <span class="doux">${t.annees(p.entrees.length)}${val}${p.id === etat.actif ? ` · ${t.active}` : ''}${p.demo ? ` · ${S.demoBadge}` : ''}</span><div class="rang">${p.id === etat.actif ? '' : `<button class="lien" data-o="${p.id}">${t.ouvrir}</button>`}<button class="lien" data-x="${p.id}">${t.retirer}</button></div></div>`;
  }).join('') : `<p>${t.aucune}</p>`;
  $$('[data-o]', z).forEach((b) => { b.onclick = () => { etat.actif = b.dataset.o; garder(); rendre(false); }; });
  $$('[data-x]', z).forEach((b) => { b.onclick = () => {
    const p = etat.profils.find((x) => x.id === b.dataset.x);
    ouvrir(t.retirer, `<p>${esc(t.confirmer(nomDe(p)))}</p><div class="rang"><button class="btn" id="oui">${t.retirer}</button><button class="btn sec" id="non">${t.garder}</button></div>`);
    bouton('non', () => dialogue.close());
    bouton('oui', () => { etat.profils = etat.profils.filter((x) => x.id !== p.id); if (!etat.profils.length) etat = etatVide(); if (!etat.profils.some((x) => x.id === etat.actif)) etat.actif = etat.profils[0].id; garder(); dialogue.close(); rendre(false); });
  }; });
}

// ---------- save ----------
let morceaux = null;
async function parties() {
  if (morceaux) return morceaux;
  if (FICHIER) {
    morceaux = { css: $('#style').textContent, code: $('#code').textContent, hash: $('meta[http-equiv]').content.match(/sha256-[A-Za-z0-9+/=]+/)[0], titre: S.app, icone: ICONE };
  } else {
    const { GABARIT } = await import('./gabarit.js');
    morceaux = { ...GABARIT, titre: S.app, icone: ICONE };
  }
  return morceaux;
}
const nomFichier = () => `mon-bas-de-laine-${new Date().toLocaleDateString('sv-SE')}.html`;
function telecharger(blob, nom) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nom; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
async function faireFichier(mot = '') { return new Blob([assembler(await parties(), mot ? await chiffrer(etat, mot) : etat)], { type: 'text/html' }); }
// a field and a button to unlock a backup that has a password; ok(data) once it opens
function champMdp(z, env, ok) {
  const t = S.enregistrer;
  z.innerHTML = `<label for="mdp-o"><b>${t.mdp}</b></label><input type="password" id="mdp-o" autocomplete="current-password"><div class="rang"><button class="btn" id="b-ouvrir">${t.verrouBtn}</button></div><p id="msg-o" role="status"></p>`;
  const essai = async () => { const m = $('#mdp-o').value, d = m && await dechiffrer(env, m), e = d && nettoyerEtat(d, idDe); if (!e) { $('#msg-o').textContent = t.mdpFaux; return; } mdp = m; ok(e); };
  bouton('b-ouvrir', essai); $('#mdp-o').onkeydown = (e) => { if (e.key === 'Enter') essai(); };
  $('#mdp-o').focus();
}
function deverrouiller() {
  const t = S.enregistrer;
  ouvrir(t.verrou, `<p>${t.verrouTxt}</p><div id="verrou"></div>`);
  champMdp($('#verrou'), verrou, (e) => { verrou = null; etat = e; dialogue.close(); rendre(false); });
  dialogue.addEventListener('close', () => { if (verrou) setTimeout(deverrouiller); }, { once: true });
}
function ouvrirEnregistrer() {
  const t = S.enregistrer;
  parties().catch(() => {}); // ready before the click
  ouvrir(t.titre, `<p>${FICHIER ? t.localFichier : t.local}</p><p><b>${S.prive}</b></p>
    <section class="carte"><h3>${t.fichier}</h3><p>${t.fichierTxt}</p><label for="mdp1"><b>${t.mdp}</b> <span class="doux">${t.facultatif}</span></label><input type="password" id="mdp1" autocomplete="new-password"><label for="mdp2">${t.mdp2}</label><input type="password" id="mdp2" autocomplete="new-password"><p class="doux">${t.mdpTxt}</p><button class="btn" id="fichier">${t.fichierBtn}</button></section>
    <section class="carte"><h3>${t.courriel}</h3><p>${t.courrielTxt}</p><button class="btn sec" id="courriel">${t.courrielBtn}</button></section>
    <p class="doux">${t.avertir}</p><p id="msg-s" role="status"></p>
    <section class="carte"><h3>${t.ouvrir}</h3><p>${t.ouvrirTxt}</p><label for="lire-f" class="doux">${t.ouvrir}</label><input type="file" id="lire-f" accept=".html,.json,text/html,application/json"><div id="lire-mdp"></div></section>
    <button class="lien" id="effacer">${t.effacer}</button>`);
  const dire = (m) => { $('#msg-s').textContent = m; };
  $('#mdp1').value = $('#mdp2').value = mdp;
  // the password, '' for none, or null when the two fields differ
  const mot = () => { const a = $('#mdp1').value, b = $('#mdp2').value; if (a !== b) { dire(t.mdpDiffere); $('#mdp2').focus(); return null; } return a; };
  const enregistre = async (m) => { const b = await faireFichier(m), n = nomFichier(); telecharger(b, n); faitsVisite.add(5); marquer(); mdp = m; modifie = false; $('#modifie').hidden = true; return n; };
  bouton('fichier', async () => { const m = mot(); if (m === null) return; const n = await enregistre(m); dire(m ? t.faitMdp(n) : t.fait(n)); });
  bouton('courriel', async () => {
    const m = mot(); if (m === null) return;
    const n = nomFichier(), f = new File([await faireFichier(m)], n, { type: 'text/html' });
    if (navigator.canShare?.({ files: [f] }) && /Android|iPhone|iPad/.test(navigator.userAgent)) {
      try { await navigator.share({ files: [f], title: t.courrielSujet }); mdp = m; modifie = false; $('#modifie').hidden = true; return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    await enregistre(m);
    dire(t.courrielFait(n));
    location.href = `mailto:?subject=${encodeURIComponent(t.courrielSujet)}&body=${encodeURIComponent(t.courrielCorps(n))}`;
  });
  $('#lire-f').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const brut = f.size < 5e6 ? extraire(await f.text()) : null;
    $('#lire-mdp').innerHTML = '';
    if (estChiffre(brut)) { dire(''); champMdp($('#lire-mdp'), brut, (e) => { $('#lire-mdp').innerHTML = ''; ajouter(e); }); return; }
    const autre = brut && nettoyerEtat(brut, idDe);
    if (!autre) { dire(t.illisible); return; }
    ajouter(autre);
  };
  const ajouter = (autre) => {
    const avant = { ...etat, profils: etat.profils.filter((p) => !estVide(p)) };
    const { etat: n, ajoutes } = fusionner(avant, autre, idDe, t.suffixe);
    etat = n.profils.length ? n : etatVide();
    if (!etat.profils.some((p) => p.id === etat.actif)) etat.actif = etat.profils.some((p) => p.id === autre.actif) ? autre.actif : etat.profils[0].id;
    garder(); rendre(false); dire(t.ajoute(ajoutes));
  };
  bouton('effacer', () => {
    ouvrir(t.effacer, `<p>${t.effacerConfirmer}</p><div class="rang"><button class="btn" id="oui">${t.effacer}</button><button class="btn sec" id="non">${S.annuler}</button></div>`);
    bouton('non', ouvrirEnregistrer);
    bouton('oui', () => { etat = etatVide(); if (!FICHIER) try { localStorage.removeItem(CLE); } catch { /* private mode */ } else garder(); dialogue.close(); rendre(); });
  });
}

// ---------- share ----------
function carte(d) {
  const s = S.partager, l = [];
  if (Number.isFinite(d.v)) l.push(`<p>${s.carteV}<b>${argent(d.v)}</b></p>`);
  if (Number.isFinite(d.c)) l.push(`<p>${s.carteC}<b>${argent(d.c)}</b></p>`);
  if (typeof d.n === 'string') l.push(`<p>${s.carteN}<b>${esc(d.n)}</b></p>`);
  return l.length ? `<div class="vignette">${d.d ? `<span class="badge">${S.demoBadge}</span>` : ''}${l.join('')}<small>${s.carteSous} · ${S.app}</small></div>` : `<p class="doux">${s.rien}</p>`;
}
async function copier(u, m) {
  faitsVisite.add(6); marquer();
  try { await navigator.clipboard.writeText(u); m.textContent = `${S.partager.copie} ${u}`; } catch { m.textContent = `${S.partager.copieEchec} ${u}`; }
}
// ---------- step 6: share ----------
function pagePartager() {
  const s = S.partager, p = moi(), r = calcul(p), choix = { v: false, c: false, n: false };
  const donnees = () => ({ ...(choix.v && { v: Math.round(r.p.base.value) }), ...(choix.c && { c: Math.round(r.p.base.counted) }), ...((choix.v || choix.n) && { n: periode(r.annees) }), ...(p.demo && { d: 1 }) });
  main.innerHTML = `${tete(6)}<p><b>${s.rienAuto}</b></p><section class="carte"><h2>${s.app}</h2><p>${FICHIER ? s.appFichier : s.appTxt}</p>${FICHIER ? '' : `<button class="btn" id="lienapp">${s.appBtn}</button>`}<p id="etatapp" role="status"></p></section>
    <section class="carte"><h2>${s.resultat}</h2>${r.annees.length ? `<p>${s.intro}</p>${['v', 'c', 'n'].map((k) => `<label class="coche"><input type="checkbox" data-s="${k}"><span>${s[k]}</span></label>`).join('')}
    <h3>${s.carte}</h3><div id="apercu"></div><div class="rang">${FICHIER ? '' : `<button class="btn" id="lien">${s.lien}</button>`}<button class="btn sec" id="image">${s.image}</button></div><p id="etatlien" role="status"></p><p class="doux">${FICHIER ? s.lienFichier : s.lienNote}</p>` : `<p>${s.aucun}</p>`}</section>
    <section class="carte" id="anonyme"><h2>${s.anonymeTitre}</h2><p>${s.anonymeTxt}</p>${anonymeCorps(p, r)}</section>`;
  brancherAnonyme(p, r);
  const racine = location.href.split('#')[0];
  if (!FICHIER) bouton('lienapp', () => copier(racine, $('#etatapp')));
  if (!r.annees.length) return;
  const maj = () => { $('#apercu').innerHTML = carte(donnees()); };
  maj();
  $$('[data-s]', main).forEach((i) => { i.onchange = () => { choix[i.dataset.s] = i.checked; $('#etatlien').textContent = ''; maj(); }; });
  const pret = () => { if (choix.v || choix.c || choix.n) return true; $('#etatlien').textContent = s.rien; return false; };
  if (!FICHIER) bouton('lien', () => { if (pret()) copier(`${racine}#partage=${encodeURIComponent(JSON.stringify(donnees()))}`, $('#etatlien')); });
  bouton('image', () => { if (pret()) enregistrerImage(donnees()); });
}
/** The anonymous share of this file's RRQ result, or null (sample file, nothing counted). */
function partageDe(p, r) {
  if (p.demo || !r.annees.length) return null;
  return construirePartage({ regime: 'rrq', premiereAnnee: r.annees[0], cotise: r.p.base.counted, valeur: r.p.base.value, renteMensuelle: p.rente?.montant ?? null, annee: new Date().getFullYear() });
}
function anonymeCorps(p, r) {
  const s = S.partager, x = partageDe(p, r);
  if (!x) return `<p class="doux">${p.demo ? s.anonymeDemo : s.aucun}</p>`;
  const l = [s.anonymeRegime, s.anonymeDecennie(x.decennie), `${s.anonymeCotise} ${argent(x.cotise)}`, `${s.anonymeValeur} ${argent(x.valeur)}`, x.rente === null ? s.anonymeSansRente : `${s.anonymeRente} ${argent(x.rente)}`, s.anonymeAnnee(x.annee)];
  return `<p><b>${s.anonymeEnvoye}</b></p><ul>${l.map((t) => `<li>${t}</li>`).join('')}</ul><p class="doux">${s.anonymeJamais}</p><div class="rang"><button class="btn" id="b-anonyme">${s.anonymeBtn}</button></div><p id="etatanonyme" role="status"></p>`;
}
function brancherAnonyme(p, r) {
  const s = S.partager, x = partageDe(p, r), m = $('#etatanonyme');
  if (!x) return;
  bouton('b-anonyme', async () => {
    if (!RELAIS) { m.textContent = s.anonymeBientot; return; }
    const b = $('#b-anonyme'); b.disabled = true; m.textContent = s.anonymeEnvoi;
    try {
      const rep = await fetch(RELAIS, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(x), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
      if (!rep.ok) throw new Error(String(rep.status));
      m.textContent = s.anonymeMerci; faitsVisite.add(6); marquer();
    } catch { m.textContent = s.anonymeEchec; b.disabled = false; }
  });
}
function enregistrerImage(d) {
  const s = S.partager, cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1080;
  const x = cv.getContext('2d');
  x.fillStyle = '#FFFDF8'; x.fillRect(0, 0, 1080, 1080); x.fillStyle = '#B3202E'; x.fillRect(0, 0, 1080, 24); x.fillStyle = '#2B5BA8'; x.fillRect(0, 1040, 1080, 40);
  let y = 170;
  if (d.d) { x.fillStyle = '#B3202E'; x.font = '700 44px sans-serif'; x.fillText(S.demoBadge, 80, y); y += 110; }
  const ajoute = (t, v) => { x.fillStyle = '#33231E'; x.font = '36px sans-serif'; x.fillText(t, 80, y); y += 110; x.fillStyle = '#B3202E'; x.font = '700 96px Georgia, serif'; x.fillText(v, 80, y); y += 120; };
  if (Number.isFinite(d.v)) ajoute(s.carteV, argent(d.v));
  if (Number.isFinite(d.c)) ajoute(s.carteC, argent(d.c));
  if (typeof d.n === 'string') ajoute(s.carteN, d.n);
  x.fillStyle = '#33231E'; x.font = '34px sans-serif'; x.fillText(`${s.carteSous} · ${S.app}`, 80, 1000);
  cv.toBlob((b) => { telecharger(b, 'mon-bas-de-laine.png'); $('#etatlien').textContent = s.imageFaite; faitsVisite.add(6); marquer(); });
}
function recu(h) {
  const s = S.partager; let d = null;
  try { const o = JSON.parse(decodeURIComponent(h.slice('partage='.length))); d = { v: Number.isFinite(o.v) ? o.v : NaN, c: Number.isFinite(o.c) ? o.c : NaN, n: typeof o.n === 'string' && /^\d{4} (?:à|to) \d{4}$/.test(o.n) ? o.n : null, d: o.d ? 1 : 0 }; } catch { /* unreadable link */ }
  main.innerHTML = `<h1>${s.recu}</h1>${d ? carte(d) : `<p>${s.rien}</p>`}<p>${s.recuTxt}</p><a class="btn" href="#1">${s.decouvrir}</a>`;
}

// ---------- chart ----------
function graphique(rows) {
  const r = rows.filter((x) => x.value !== null && x.factor !== null).slice().sort((a, b) => a.year - b.year);
  if (!r.length) return '';
  const W = innerWidth < 600 ? 340 : 720, H = 260, g = 62, b = 28, t = 8;
  const max = Math.max(...r.map((x) => Math.max(x.value, x.amount)));
  const pas = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000].find((s) => max / s <= 5) || 100000;
  const haut = Math.max(pas, Math.ceil(max / pas) * pas);
  const y = (v) => t + (H - t - b) * (1 - v / haut);
  const lw = (W - g) / r.length, bw = Math.min(24, lw * 0.7);
  let s = '';
  for (let v = 0; v <= haut; v += pas) s += `<line x1="${g}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#E4DED6"/><text x="${g - 6}" y="${y(v) + 4}" text-anchor="end">${esc(argent(v))}</text>`;
  const saut = Math.ceil(r.length / (W < 600 ? 4 : 8));
  r.forEach((x, i) => {
    const cx = g + lw * i + lw / 2, bas = Math.min(x.amount, x.value), crois = Math.max(0, x.value - x.amount);
    s += `<g class="bar" tabindex="0" role="img" aria-label="${x.year} : ${S.bas.cot} ${esc(argent(x.amount))}, ${S.bas.valeur} ${esc(argent(x.value))}" data-a="${x.year}" data-c="${x.amount}" data-v="${x.value}"><rect x="${cx - lw / 2}" y="${t}" width="${lw}" height="${H - t - b}" fill="transparent"/><rect x="${cx - bw / 2}" y="${y(bas)}" width="${bw}" height="${Math.max(0, y(0) - y(bas))}" fill="#B3202E"/>${crois > 0 ? `<rect x="${cx - bw / 2}" y="${y(x.value)}" width="${bw}" height="${Math.max(0, y(bas) - y(x.value) - 2)}" rx="${Math.min(4, bw / 3)}" fill="#2B5BA8"/>` : ''}</g>`;
    if (i % saut === 0) s += `<text x="${cx}" y="${H - 8}" text-anchor="middle">${x.year}</text>`;
  });
  return `<div class="legende"><span><i class="puce" style="background:#B3202E"></i>${S.bas.cot}</span><span><i class="puce" style="background:#2B5BA8"></i>${S.bas.crois}</span></div><svg viewBox="0 0 ${W} ${H}" width="100%" role="group" aria-label="${S.bas.graph}">${s}</svg>`;
}
function brancherBulle() {
  const b = $('#bulle');
  $$('.bar').forEach((e) => {
    const montre = (ev) => {
      const c = +e.dataset.c, v = +e.dataset.v, r = e.getBoundingClientRect();
      b.textContent = `${e.dataset.a} · ${S.bas.cot} ${argent(c)} · ${S.bas.crois} ${argent(v - c)} · ${S.bas.valeur} ${argent(v)}`;
      b.style.display = 'block';
      b.style.left = `${Math.max(8, Math.min(innerWidth - 250, (ev.clientX ?? r.left) + 12))}px`;
      b.style.top = `${Math.max(8, (ev.clientY ?? r.top) - 48)}px`;
    };
    const cache = () => { b.style.display = 'none'; };
    e.onpointermove = montre; e.onfocus = montre; e.onpointerleave = cache; e.onblur = cache;
  });
}
const tableau = (cols, lignes) => `<div class="defile" tabindex="0"><table><thead><tr>${cols.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${lignes.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const radios = (nom, opts, val) => `<div class="opts">${opts.map(([v, l]) => `<label><input type="radio" name="${nom}" value="${v}" ${v === val ? 'checked' : ''}> ${l}</label>`).join('')}</div>`;
const sommaire = (page, liens) => `<div class="sommaire" role="navigation" aria-label="${S.sections}">${liens.map(([k, l]) => `<a href="#${page}/${k}">${l}</a>`).join('')}</div>`;
const lettre = (txt) => `<details><summary>${S.releves.imprimer}</summary><h4>${S.releves.lettreTitre}</h4><pre class="lettre">${esc(txt)}</pre><p class="doux">${S.releves.lettreNote}</p><button class="btn sec petit" data-imp>${S.releves.imprimerBtn}</button></details>`;
/** Phone numbers can be tapped; the call is the person's own act. */
const tel = (x) => x.replace(/(?:1 )?\d{3} \d{3}-\d{4}/g, (n) => `<a class="tel" href="tel:+1${n.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '')}">${n}</a>`);
const jourLong = (j) => new Intl.DateTimeFormat(LOC(), { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${j}T12:00:00Z`));
const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const externe = (u) => (u ? `<p><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${S.official}</a></p>` : '');

// ---------- step 1: get the statements ----------
const debuts = {}; // the answers to the first questions, per file, for this visit
const faitsVisite = new Set(); // steps 4 (result seen), 5 (backup saved) and 6 (something shared), for this visit
/** A step is done: 1 has or has loaded a statement, 2 years loaded, 3 every year has an amount, 4 result seen, 5 backup saved. */
function fait(k) {
  const p = moi(), n = p.entrees.length, ok3 = n > 0 && p.entrees.every((e) => Number.isFinite(e.earnings));
  return [debuts[p.id]?.a === 'oui' || n > 0, n > 0, ok3, ok3 && faitsVisite.has(4), faitsVisite.has(5), faitsVisite.has(6)][k - 1];
}
const numero = (k) => (fait(k) ? `<span aria-hidden="true">✓</span><span class="cache">${k}, ${S.etapes.fait}</span>` : String(k));
/** Update the done marks in place, without redrawing the open step. */
function marquer() { if (!document.querySelector('#parcours')) return; $$('#parcours > li').forEach((li, i) => { li.classList.toggle('fait', !!fait(i + 1)); const n = $('.num', li); if (n) n.innerHTML = numero(i + 1); }); }
function pageReleves() {
  const t = S.releves, p = moi();
  const d = (debuts[p.id] ??= { a: null, sait: null }), D = t.debut;
  const liens = ['rrq', 'public', 'ccq', 'rpc'].map((k) => [S.plans[k].nom, S.plans[k].voies?.web.lien ?? S.plans[k].lien]);
  const branche = (b, html) => `<div class="branche" data-b="${b}" hidden>${html}</div>`;
  main.innerHTML = `${tete(1)}<p class="doux">${S.prive}</p>
    <section id="s-debut" class="carte chemin" aria-label="${D.chemin}"><fieldset><legend>${D.q1}</legend>${radios('a-releve', [['oui', S.oui], ['non', S.non]], d.a)}</fieldset>
      ${branche('oui', `<p>${D.oui1}</p><a class="btn" href="#2">${D.charger}</a>`)}
      ${branche('non', `<fieldset><legend>${D.q2}</legend>${radios('sait', [['oui', S.oui], ['non', S.non]], d.sait)}</fieldset>
        ${branche('sait-oui', `<p>${D.liens}</p><ul>${liens.map(([n, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${n}</a></li>`).join('')}</ul><p class="doux">${t.bloque}</p><p><a class="btn sec" href="#2">${D.apres}</a></p>`)}
        ${branche('sait-non', `<p>${D.q3}</p>`)}`)}</section>
    <div id="questionnaire">
    <section id="s-regimes"><h2>${t.s1}</h2><p>${t.intro1}</p><div class="carte">${Object.entries(t.q).map(([k, q]) => `<fieldset><legend>${q}</legend><div class="opts">${[[true, S.oui], [false, S.non]].map(([v, l]) => `<label><input type="radio" name="q-${k}" value="${v}" data-q="${k}" ${p.regimes[k] === v ? 'checked' : ''}> ${l}</label>`).join('')}</div></fieldset>`).join('')}</div></section>
    <section id="s-demander"><h2>${t.s2}</h2><p>${t.nomVrai}</p><p>${t.intro2}</p><div id="plans"></div></section></div>${piedEtape(1)}`;
  /** The page follows the answers: has it, load it; knows where, the links; neither, the questions. The next step stays in view. */
  const suite = () => {
    const choix = { oui: d.a, non: d.a, 'sait-oui': d.sait, 'sait-non': d.sait };
    $$('#s-debut .branche').forEach((b) => { const k = b.dataset.b; b.hidden = choix[k] !== k.split('-').pop(); });
    $('#questionnaire').hidden = !(d.a === 'non' && d.sait === 'non');
    marquer();
  };
  $$('[name=a-releve]').forEach((i) => { i.onchange = () => { d.a = i.value; suite(); }; });
  $$('[name=sait]').forEach((i) => { i.onchange = () => { d.sait = i.value; suite(); }; });
  suite();
  const uneCoche = (id, e) => `<label class="coche"><input type="checkbox" data-c="${id}" ${p.coches[id] ? 'checked' : ''}><span>${tel(e)}</span></label>`;
  const suivi = (k, v) => {
    const d = p.demandes[k] ?? {};
    const avis = d.recu ? `<a href="#2">${t.recuTxt}</a>` : !d.le ? '' : d.le > aujourdhui() ? t.futur : v.jours ? t.attendu(jourLong(apresJoursOuvrables(d.le, v.jours))) : t.sansDelai;
    return `<div class="suivi"><label>${t.suivi} <input type="date" data-le="${k}" value="${d.le ?? ''}" max="${aujourdhui()}"></label><label class="coche"><input type="checkbox" data-recu="${k}" ${d.recu ? 'checked' : ''}><span>${t.recu}</span></label></div><p role="status">${avis}</p>`;
  };
  const corps = (k, x) => {
    if (!x.voies) return `${x.etapes.map((e, i) => uneCoche(`${k}-${i}`, e)).join('')}${externe(x.lien)}${suivi(k, {})}`;
    // online first: the person is already on a website; post and phone stay one tap away
    const choix = p.demandes[k]?.voie === 'web' ? undefined : p.demandes[k]?.voie, v = x.voies[choix ?? 'web'], w = x.voies.web;
    const voie = (c, y) => `${y.etapes.map((e, i) => uneCoche(`${k}${c[0]}-${i}`, e)).join('')}${y.script ? `<p><b>${t.dire}</b></p><blockquote>${y.script}</blockquote>` : ''}${c === 'web' ? '' : externe(y.lien)}${y.lettre ? lettre(t.lettre(x.nom)) : ''}`;
    return `${voie('web', w)}${externe(w.lien)}<p class="doux">${t.bloque}</p>
      ${w.compte ? `<details><summary>${t.compteTitre}</summary><ul>${t.compte.map((e) => `<li>${tel(e)}</li>`).join('')}</ul><p class="doux">${t.compteNote}</p>${externe(t.compteLien)}</details>` : ''}
      <div class="autre-voie"><fieldset><legend>${t.autreVoie}</legend><p class="doux">${t.autreTxt}</p>${radios(`voie-${k}`, VOIES.filter((c) => c !== 'web').map((c) => [c, t.voies[c]]), choix)}</fieldset>${choix ? voie(choix, v) : ''}</div>${suivi(k, v)}${x.apres ? `<p><b>${t.apresTitre} :</b> ${x.apres}</p>` : ''}`;
  };
  const plans = () => {
    const choisis = Object.keys(S.plans).filter((k) => p.regimes[k] === true);
    const avis = '';
    $('#plans').innerHTML = (avis ? `<p class="carte">${avis}</p>` : '') + (choisis.length ? choisis.map((k) => { const x = S.plans[k]; return `<section class="carte plan"><h3>${x.nom}</h3><p>${x.geste}</p>${corps(k, x)}<p><b>${t.recevrez} :</b> ${x.recevrez}</p><p><b>${t.promet} :</b> ${x.promet}</p></section>`; }).join('') + `<p class="doux">${t.preuve}</p>` : `<p class="doux">${t.aucun}</p>`);
    const demande = (k) => (p.demandes[k] ??= {});
    $$('[data-c]').forEach((i) => { i.onchange = () => { if (i.checked) p.coches[i.dataset.c] = true; else delete p.coches[i.dataset.c]; garder(); }; });
    const refaire = (sel) => { garder(); plans(); $(sel)?.focus({ preventScroll: true }); };
    $$('[name^=voie-]').forEach((i) => { i.onchange = () => { demande(i.name.slice(5)).voie = i.value; refaire(`[name="${i.name}"][value="${i.value}"]`); }; });
    $$('[data-le]').forEach((i) => { i.onchange = () => { const k = i.dataset.le; if (i.value) demande(k).le = i.value; else delete demande(k).le; refaire(`[data-le="${k}"]`); }; });
    $$('[data-recu]').forEach((i) => { i.onchange = () => { const k = i.dataset.recu; if (i.checked) demande(k).recu = true; else delete demande(k).recu; refaire(`[data-recu="${k}"]`); }; });
    imprimables();
  };
  plans();
  $$('[data-q]').forEach((i) => { i.onchange = () => { p.regimes[i.dataset.q] = i.value === 'true'; garder(); plans(); }; });
}
function imprimables() {
  $$('[data-imp]').forEach((b) => { b.onclick = () => { const l = $('pre.lettre', b.parentElement); l.classList.add('a-imprimer'); document.body.classList.add('impression'); print(); document.body.classList.remove('impression'); l.classList.remove('a-imprimer'); }; });
}

// ---------- steps 2 to 5 ----------
let attente = null, annonce = ''; // a statement read and waiting for review; a message for step 3
function pageCharger() { main.innerHTML = `${tete(2)}<div id="charger"></div>${piedEtape(2)}`; rendreCharger(); }
function pageVerifier() {
  main.innerHTML = `${tete(3)}<div id="pdf-lu" aria-live="polite"></div><div id="revenus"></div>${piedEtape(3, !!attente && attente.p === moi())}`;
  if (attente && attente.p === moi()) revue(attente); else { attente = null; rendreRevenus(annonce); }
  annonce = '';
}
function pageCalculer() {
  const b = S.bas;
  main.innerHTML = `${tete(4)}<section id="s-valeur"><h2>${b.s.valeur}</h2><div id="resultat"></div></section><section id="s-recu"><h2>${b.s.recu}</h2><div id="recu"></div><div id="bilan-z"></div></section>${piedEtape(4)}`;
  faitsVisite.add(4); marquer(); rendreRecu(); rendreResultat();
}
/** Everything the app stands on: relatives, the law, official documents, returns and their sources, the method. */
function pagePlus() {
  const b = S.bas, t = S.releves, P = S.plus, L = S.comprendre.loi, liste = (l) => `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  main.innerHTML = `<h1>${P.titre}</h1><p>${P.intro}</p>${sommaire('plus', Object.entries(P.s))}
    <section id="s-loi"><h2>${P.s.loi}</h2><div class="carte" id="loi"><p>${L.intro}</p>${L.citations.map(([c, a, u]) => `<blockquote>${c}<br><small>${u ? lienExterne(u, a) : a}</small></blockquote>`).join('')}<p>${L.lecture}</p><p class="doux">${L.source}</p></div></section>
    <section id="s-proche"><h2>${P.s.proche}</h2><div class="carte"><p>${t.proche.intro}</p><ol>${t.proche.vivant.map((e) => `<li>${tel(e)}</li>`).join('')}</ol><p class="doux">${t.proche.vivantNote}</p>${externe('https://www.retraitequebec.gouv.qc.ca/')}</div></section>
    <section id="s-deces"><h2>${P.s.deces}</h2><div class="carte"><p>${t.proche.deces}</p><ol>${t.proche.etapes.map((e) => `<li>${tel(e)}</li>`).join('')}</ol><p>${t.proche.conjoint}</p><p>${t.proche.survivant}</p>${lettre(t.proche.lettre)}<p class="doux">${t.proche.source}</p>${externe(t.proche.lien)}</div></section>
    <section id="s-documents"><h2>${P.s.documents}</h2><div class="carte"><p>${P.documentsTxt}</p><ul>${P.documents.map(([n, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${n}</a></li>`).join('')}</ul><p class="doux">${S.comprendre.dq} ${S.comprendre.ipc} ${S.typique.source}</p></div></section>
    <section id="s-rendements"><h2>${P.s.rendements}</h2><p>${P.rendementsTxt}</p><div id="rendements"></div></section>
    <section id="s-methode"><h2>${P.s.methode}</h2><div class="carte" id="methode"><h3>${b.mode}</h3><ol>${b.modeTxt.map((x) => `<li>${x}</li>`).join('')}</ol><h3>${P.methodeHyp}</h3>${liste(b.hypTxt)}<h3>${P.methodeManque}</h3>${liste(b.ilManqueTxt)}<h3>${P.methodeRecu}</h3><p>${S.recu.estime}</p><p><b>${b.mesure} :</b> ${b.mesureTxt}</p><p><b>${b.substitue} :</b> ${b.substitueTxt}</p><p><b>${b.manque} :</b> ${b.manqueTxt}</p><p class="doux">${b.frais}</p></div></section>
    <section id="s-comprendre"><h2>${P.s.comprendre}</h2>${S.comprendre.rows.map(([h, x]) => `<details class="carte compact"><summary>${h}</summary><p>${x}</p></details>`).join('')}</section>
    <div class="rang pied-etape"><a class="btn" href="#1">${S.etapes.noms[0]}</a></div>`;
  imprimables(); rendreRendements();
}
/** Step 2: the statement PDF, a pasted list, or by hand. */
function rendreCharger(msg = '') {
  const e = S.entrer, p = moi();
  $('#charger').innerHTML = `<div class="carte"><p>${e.chargerIntro}</p>${p.demo ? `<p><span class="badge">${S.demoBadge}</span> ${S.bas.demoTxt}</p>` : ''}${p.entrees.length ? `<p>${e.deja(p.entrees.length)} <a href="#3">${e.voir}</a></p>` : ''}
    <p><label class="btn" for="pdf">${e.pdf}</label><input type="file" id="pdf" class="cache" accept="application/pdf,.pdf"></p><p class="doux">${e.pdfTxt}</p><div id="pdf-lu" aria-live="polite"></div>
    <details ${p.entrees.length ? '' : 'open'}><summary>${e.coller}</summary><textarea id="texte" rows="4" placeholder="${e.collerAide}" aria-label="${e.coller}"></textarea>${p.entrees.length ? `<p class="doux">${e.remplace}</p>` : ''}<div class="rang"><button class="btn sec" id="lire">${p.entrees.length ? e.remplaceBtn : e.collerBtn}</button></div></details><p id="msg" role="status">${esc(msg)}</p>
    <div class="rang"><button class="btn sec" id="a-main">${e.main}</button></div></div>`;
  $('#pdf').onchange = (ev) => { const f = ev.target.files[0]; ev.target.value = ''; if (f) lirePdf(f, p); };
  bouton('a-main', () => { if (!p.entrees.length) { p.entrees.push({ year: FIN, earnings: null }); garder(); } location.hash = '#3'; });
  bouton('lire', () => {
    let mauvais = 0; const lus = [];
    for (const l of $('#texte').value.split(/\n/)) {
      if (!l.trim()) continue;
      const m = l.match(/^\s*(\d{4})\D+?([\d][\d\s\u00a0\u202f.,]*)\s*\$?\s*$/), a = m && +m[1], v = m && nombre(m[2]);
      if (m && a >= 1966 && a <= 2026 && v !== null) lus.push({ year: a, earnings: v }); else mauvais++;
    }
    const dit = [e.lu(lus.length), mauvais ? e.invalide(mauvais) : ''].join(' ').trim();
    if (lus.length) { p.totalReleve = null; p.entrees = lus.sort((x, y) => x.year - y.year); p.demo = false; garder(); annonce = dit; location.hash = '#3'; } else $('#msg').textContent = dit;
  });
}
function rendreRevenus(msg = '') {
  const e = S.entrer, p = moi();
  const ligne = (x, i) => `<div class="ligne"><input type="number" aria-label="${e.annee}" data-i="${i}" data-k="year" value="${x.year ?? ''}" min="1966" max="2026"><input type="number" aria-label="${e.revenu}" data-i="${i}" data-k="earnings" value="${x.earnings ?? ''}" min="0" step="any"><button class="lien" data-r="${i}" aria-label="${e.retirer} ${x.year ?? ''}">${e.retirer}</button>${typeof x.lu === 'number' && x.lu !== x.earnings ? `<small class="doux corr">${e.corrige(argent(x.lu))} <button class="lien" data-retablir="${i}">${e.retablir}</button></small>` : ''}</div>`;
  $('#revenus').innerHTML = `<div class="carte"><p>${e.intro}</p>${p.demo ? `<p><span class="badge">${S.demoBadge}</span> ${S.bas.demoTxt}</p>` : ''}${p.entrees.length ? '' : `<p>${e.aucun} <a href="#2">${e.retour}</a></p>`}
    ${p.entrees.length ? `<div class="ligne tete-l"><b>${e.annee}</b><b>${e.revenu}</b><span></span></div><details open><summary>${e.lignes(p.entrees.length)}</summary>${p.entrees.map(ligne).join('')}</details>` : ''}
    <div class="rang"><button class="btn sec" id="ajout">${e.ajouter}</button></div><p id="msg" role="status">${esc(msg)}</p>
    ${p.entrees.length ? `<p><label>${e.total}<br><input type="number" id="total" min="0" step="any" value="${p.totalReleve ?? ''}"></label></p><p class="doux">${e.totalTxt}</p><p id="rapp" role="status"></p>` : ''}<p class="doux">${e.partiel}</p></div>`;
  rendreRapprochement();
  if ($('#total')) $('#total').onchange = (ev) => { const v = ev.target.value.trim() === '' ? null : Number(ev.target.value); p.totalReleve = v !== null && Number.isFinite(v) && v > 0 ? v : null; garder(); rendreRapprochement(); };
  const change = () => { p.demo = false; garder(); };
  $$('#revenus input[data-i]').forEach((i) => { i.onchange = () => { const v = i.value.trim() === '' ? null : Number(i.value); p.entrees[+i.dataset.i][i.dataset.k] = v !== null && Number.isFinite(v) && v >= 0 ? v : null; if (i.dataset.k === 'year') delete p.entrees[+i.dataset.i].lu; change(); if (typeof p.entrees[+i.dataset.i].lu === 'number') { rendreRevenus(); $('#revenus details').open = true; $(`#revenus [data-i="${i.dataset.i}"][data-k=earnings]`).focus(); } else rendreRapprochement(); rendreResultat(); }; });
  $$('#revenus [data-retablir]').forEach((x) => { x.onclick = () => { const n = p.entrees[+x.dataset.retablir]; n.earnings = n.lu; change(); rendreRevenus(); $('#revenus details').open = true; rendreResultat(); }; });
  $$('#revenus [data-r]').forEach((x) => { x.onclick = () => { p.entrees.splice(+x.dataset.r, 1); change(); rendreRevenus(); rendreResultat(); }; });
  bouton('ajout', () => { const l = p.entrees.at(-1)?.year; p.entrees.push({ year: l ? Math.min(2026, l + 1) : FIN, earnings: null }); change(); rendreRevenus(); $('#revenus details').open = true; $$('#revenus input[data-k=earnings]').at(-1).focus(); rendreResultat(); });
}
/** Reads the chosen statement on the device and shows what was found; nothing is used before the person says so. */
let lecture = 0;
async function lirePdf(fichier, p) {
  const e = S.entrer, z = $('#pdf-lu'), cette = ++lecture;
  z.innerHTML = `<p>${e.pdfCours}</p>`;
  let lu;
  try { lu = fichier.size > 30e6 ? { erreur: 'echec', lignes: [] } : await lireTextePdf(new Uint8Array(await fichier.arrayBuffer())); } catch { lu = { erreur: 'echec', lignes: [] }; }
  if (!z.isConnected || p !== moi() || cette !== lecture) return; // the person moved on while it was read
  if (lu.erreur) { z.innerHTML = `<p>${e.pdfErr[lu.erreur]}</p>`; return; }
  const r = lireReleve(lu.lignes, DONNEES.rates.at(-1).year), rrq = r.annees.filter((a) => !a.rpc);
  if (!rrq.length) { z.innerHTML = `<p>${e.pdfRien}</p>${forme(lu)}`; copierForme(); return; }
  attente = { lu, r, rrq, p }; location.hash = '#3';
}
/** The layout of a misread statement, to copy: no names, years or amounts. */
const forme = (lu) => `<details><summary>${S.entrer.forme}</summary><p class="doux">${S.entrer.formeTxt}</p><pre class="forme">${esc(masquer(lu.lignes))}</pre><button class="btn sec petit" id="forme">${S.entrer.formeBtn}</button> <span id="forme-ok" role="status"></span></details>`;
const copierForme = () => { bouton('forme', async () => { try { await navigator.clipboard.writeText($('pre.forme').textContent); $('#forme-ok').textContent = S.entrer.formeCopie; } catch { $('#forme-ok').textContent = S.partager.copieEchec; } }); };
/** Step 3 after a PDF: every figure shown, editable; nothing is used before the person says so. */
function revue({ lu, r, rrq, p }) {
  const e = S.entrer, z = $('#pdf-lu');
  let col = r.colonnes > 1 ? null : 0, v = []; // several amounts a year: the person chooses, nothing is assumed
  let total = r.totaux[0]?.montant ?? '';
  const prendre = () => {
    const l = rrq.map((a) => ({ year: a.year, earnings: a.montants[col] ?? null })).filter((x) => x.earnings !== null).map((x) => ({ ...x, lu: x.earnings }));
    const vides = new Set(r.ecartees);
    for (let y = l[0]?.year; y <= l.at(-1)?.year; y++) vides.add(y);
    v = [...l, ...[...vides].filter((y) => !l.some((x) => x.year === y)).map((year) => ({ year, earnings: null, lu: null }))].sort((a, b) => a.year - b.year);
  };
  const bonnes = () => v.filter((x) => typeof x.earnings === 'number' && Number.isFinite(x.earnings) && x.earnings >= 0);
  const notes = () => {
    const d = douteux(bonnes(), DONNEES.rates);
    for (const x of v) {
      const n = $(`[data-note="${x.year}"]`, z);
      if (n) n.textContent = [x.earnings === null ? e.pdfAbsente : x.lu === null || x.lu === x.earnings ? '' : e.pdfLu(argent(x.lu)), d.includes(x.year) ? e.pdfDouteux : ''].filter(Boolean).join(' · ');
    }
    $('#pdf-oui').disabled = !bonnes().length;
    const [m] = Number(total) > 0 ? rapprocher(Number(total), bonnes(), DONNEES.rates) : [];
    $('#pdf-rapp').textContent = m ? (Math.abs(m.ecart) <= 2 ? e.rappOk : e.rappNon)(e.rapp[m.cle], argent(m.somme), pct(Math.abs(m.ecart))) : '';
  };
  const dessin = () => {
    const an = v.filter((x) => x.lu !== null).map((x) => x.year);
    z.innerHTML = `<div class="carte" id="revue"><h3>${an.length ? e.pdfTitre(an.length, an[0], an.at(-1)) : col === null ? e.pdfTitre(rrq.length, rrq[0].year, rrq.at(-1).year) : e.pdfRien}</h3><p><b>${e.pdfVerif}</b></p>
      ${r.colonnes > 1 ? `<fieldset><legend>${e.pdfColonne}</legend>${radios('colonne', Array.from({ length: r.colonnes }, (_, i) => [String(i), e.colonneN(i + 1)]), String(col))}</fieldset>` : ''}
      ${r.ecartees.length ? `<p>${e.pdfEcartees(r.ecartees.join(', '))}</p>` : ''}${r.doublons.length ? `<p>${e.pdfDoublons(r.doublons.join(', '))}</p>` : ''}${r.annees.length > rrq.length ? `<p>${e.pdfRpc(r.annees.length - rrq.length)}</p>` : ''}
      ${col === null ? tableau([e.annee, ...Array.from({ length: r.colonnes }, (_, i) => e.colonneN(i + 1))], rrq.map((a) => [a.year, ...Array.from({ length: r.colonnes }, (_, i) => (a.montants[i] == null ? '' : argent(a.montants[i])))])) : `<div class="ligne tete-l"><b>${e.annee}</b><b>${e.revenu}</b><span></span></div>${v.map((x) => `<div class="ligne"><span>${x.year}</span><input type="number" min="0" step="any" data-v="${x.year}" aria-label="${e.revenu} ${x.year}" value="${x.earnings ?? ''}"><small class="doux" data-note="${x.year}"></small></div>`).join('')}
      <div class="rang"><label>${e.pdfAjoutAnnee} <input type="number" id="pdf-an" min="1966" max="2026"></label><button class="btn sec petit" id="pdf-plus">${e.pdfAjout}</button></div><p id="pdf-msg" role="status"></p>`}
      <p><label>${e.pdfTotal}<br><input type="number" id="pdf-total" min="0" step="any" value="${total}"></label></p><p class="doux">${r.totaux.length ? esc(r.totaux[0].libelle) : e.pdfAucunTotal}</p><p id="pdf-rapp" role="status"></p>
      ${p.entrees.length ? `<p class="doux">${e.remplace}</p>` : ''}<p class="doux">${e.verifApres}</p><div class="rang"><button class="btn" id="pdf-oui">${e.pdfUtiliser}</button><button class="btn sec" id="pdf-non">${e.pdfAnnuler}</button></div>${forme(lu)}</div>`;
    copierForme(); notes();
    $$('[name=colonne]', z).forEach((i) => { i.onchange = () => { col = +i.value; prendre(); dessin(); $(`[name=colonne][value="${col}"]`).focus(); }; });
    $$('[data-v]', z).forEach((i) => { i.onchange = () => { const n = i.value.trim() === '' ? null : Number(i.value); v.find((x) => x.year === +i.dataset.v).earnings = n !== null && Number.isFinite(n) && n >= 0 ? n : null; notes(); }; });
    $('#pdf-total').onchange = (ev) => { total = ev.target.value; notes(); };
    bouton('pdf-plus', () => {
      const y = Number($('#pdf-an').value);
      if (!Number.isInteger(y) || y < 1966 || y > DONNEES.rates.at(-1).year || v.some((x) => x.year === y)) { $('#pdf-msg').textContent = e.pdfAjoutMal; return; }
      v.push({ year: y, earnings: null, lu: null }); v.sort((a, b) => a.year - b.year); dessin(); $(`[data-v="${y}"]`).focus();
    });
    bouton('pdf-non', () => { attente = null; rendre(false); });
    bouton('pdf-oui', () => {
      const l = bonnes();
      if (!l.length) return;
      const t = Number(total);
      p.entrees = l.map(({ year, earnings, lu: x }) => (x === null ? { year, earnings } : { year, earnings, lu: x })); p.totalReleve = Number.isFinite(t) && t > 0 ? t : null; p.demo = false;
      attente = null; annonce = e.lu(l.length); garder(); rendre(false);
    });
  };
  if (col !== null) prendre();
  dessin();
}
function rendreRapprochement() {
  const p = moi(), z = $('#rapp'), e = S.entrer;
  if (!z) return;
  const [m] = p.totalReleve && p.entrees.length ? rapprocher(p.totalReleve, p.entrees, DONNEES.rates) : [];
  z.textContent = !m ? '' : (Math.abs(m.ecart) <= 2 ? e.rappOk : e.rappNon)(e.rapp[m.cle], argent(m.somme), pct(Math.abs(m.ecart)));
}
function rendreRecu(msg = '') {
  const t = S.recu, p = moi(), z = $('#recu'), r = p.rente ?? { debut: '', fin: '', montant: null };
  z.innerHTML = `<div class="carte"><p>${t.intro}</p><p class="doux">${t.seulement}</p>
    <div class="champs"><label>${t.debut}<br><input type="month" id="r-debut" placeholder="${t.aide}" value="${r.debut}"></label><label>${t.fin}<br><input type="month" id="r-fin" placeholder="${t.aide}" value="${r.fin}"></label><label>${t.montant}<br><input type="number" id="r-montant" min="0" step="any" value="${r.montant ?? ''}"></label></div>
    ${p.prestations.length ? `<p class="doux">${t.remplace}</p>` : ''}<div class="rang"><button class="btn sec" id="r-calcul">${t.remplir}</button><button class="btn sec" id="r-ajout">${t.ajouter}</button></div><p id="r-msg" role="status">${esc(msg)}</p>
    ${p.prestations.length ? `<details><summary>${t.lignes(p.prestations.length)}</summary><div class="ligne tete-l"><b>${t.annee}</b><b>${t.recu}</b><span></span></div>${p.prestations.map((x, i) => `<div class="ligne"><input type="number" aria-label="${t.annee}" data-p="${i}" data-k="year" value="${x.year ?? ''}" min="1966" max="2100"><input type="number" aria-label="${t.recu}" data-p="${i}" data-k="amount" value="${x.amount ?? ''}" min="0" step="any"><button class="lien" data-rp="${i}" aria-label="${S.entrer.retirer} ${x.year ?? ''}">${S.entrer.retirer}</button></div>`).join('')}</details><p class="doux">${t.estime}</p>` : ''}</div>`;
  const suite = (m) => { garder(); rendreRecu(m); rendreResultat(); };
  bouton('r-calcul', () => {
    const v = { debut: $('#r-debut').value.trim(), fin: $('#r-fin').value.trim(), montant: Number($('#r-montant').value) || null };
    const l = anneesDeRente(v.debut, v.fin || aujourdhui().slice(0, 7), v.montant, DONNEES.indexation, DONNEES.cpi);
    if (p.lien === 'decede' && !v.fin) { $('#r-msg').textContent = t.finRequise; return; }
    if (!l || (v.fin || '') > aujourdhui().slice(0, 7)) { $('#r-msg').textContent = t.invalide; return; }
    p.rente = v; p.prestations = l; suite('');
  });
  bouton('r-ajout', () => { p.prestations.push({ year: p.prestations.at(-1)?.year ? p.prestations.at(-1).year + 1 : FIN, amount: null }); suite(''); $('#recu details').open = true; $$('#recu input[data-k=amount]').at(-1).focus(); });
  $$('#recu input[data-p]').forEach((i) => { i.onchange = () => { const v = i.value.trim() === '' ? null : Number(i.value); p.prestations[+i.dataset.p][i.dataset.k] = v !== null && Number.isFinite(v) && v >= 0 ? v : null; garder(); rendreResultat(); }; });
  $$('#recu [data-rp]').forEach((x) => { x.onclick = () => { p.prestations.splice(+x.dataset.rp, 1); suite(''); if ($('#recu details')) $('#recu details').open = true; }; });
}
/** One line per year: earnings, rate, contribution, value. Base and additional apart. */
function carteAnnees(p, r) {
  const b = S.bas, e = S.entrer, k = p.part, f = (x) => (x.factor === null ? (x.amount ? b.nonValide : '') : x.factor.toFixed(3).replace('.', ',')), val = (x) => (x.factor === null ? (x.amount ? b.nonValide : argent(0)) : argent(x.value));
  const taux = (y, d) => (k === 'self' ? y.row[`${d}Self`] : y.row[`${d}Employee`] * (k === 'both' ? 2 : 1));
  const somme = (l, c) => l.reduce((a, x) => a + (x[c] || 0), 0);
  if (!r.years.length) return '';
  const lb = r.years.map((y, i) => [y.year, argent(y.earnings), argent(y.cotisables), pct(taux(y, 'base'), 2), argent(y.base), f(r.base.rows[i]), val(r.base.rows[i])]);
  lb.push([`<b>${b.total}</b>`, '', '', '', `<b>${argent(somme(r.years, 'base'))}</b>`, '', `<b>${argent(r.base.value)}</b>`]);
  const ls = r.years.map((y, i) => [y, r.supp.rows[i]]).filter(([y]) => y.supp > 0).map(([y, x]) => [y.year, argent(y.earnings), pct(taux(y, 'supp'), 2), y.second > 0 ? pct(taux(y, 'supp2'), 2) : '', argent(y.supp), f(x), val(x)]);
  if (ls.length) ls.push([`<b>${b.total}</b>`, '', '', '', `<b>${argent(somme(r.years, 'supp'))}</b>`, '', `<b>${argent(r.supp.value)}</b>`]);
  return `<div class="carte" id="par-annee"><h3>${b.parAnnee} <span class="badge">${b.estimation}</span></h3><p>${b.parAnneeTxt}</p><h4>${b.tBase}</h4>${tableau([b.annee, e.revenu, b.cotisable, b.taux, b.cot, b.multiplie, b.valeurEst], lb)}
    ${ls.length ? `<h4>${b.tSupp}</h4>${tableau([b.annee, e.revenu, b.taux, b.taux2, b.cot, b.multiplie, b.valeurEst], ls)}` : ''}${r.base.uncounted > 0 ? `<p class="doux">${b.nonCompte(argent(r.base.uncounted))}</p>` : ''}
    ${r.base.rows.some((x) => x.factor !== null) ? `<details><summary>${b.detail}</summary><label>${b.detailAnnee} <select id="detail-an">${r.base.rows.filter((x) => x.factor !== null).map((x) => `<option>${x.year}</option>`).join('')}</select></label><div id="detail"></div></details>` : ''}</div>`;
}
function brancherDetail(r) {
  const b = S.bas, s = $('#detail-an');
  if (!s) return;
  const montre = () => { const x = r.base.rows.find((k) => k.year === +s.value && k.factor !== null), l = etapes(x.amount, RET.base, x.year, r.base.end); $('#detail').innerHTML = `<p>${b.tBase}, ${b.cot} : ${argent(x.amount)}. ${b.detailNote(x.year)}</p>${tableau(b.detailCols, l.map((k) => [k.year, pct(k.pct), pct(k.applique, 2), argent(k.valeur)]))}`; };
  s.onchange = montre; montre();
}
function carteEstimation() {
  const b = S.bas, liste = (l) => `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  return `<div class="carte" id="estimation"><h3>${b.avert}</h3><p>${b.avertTxt}</p><h4>${b.hyp}</h4>${liste(b.hypTxt)}<h4>${b.ilManque}</h4>${liste(b.ilManqueTxt)}</div>`;
}
/** The what-if value less the benefits already received: for the person's share, and with the employer's. */
function carteBilan(p) {
  const t = S.recu;
  if (!p.prestations.some((x) => x.amount > 0 && x.year >= 1966)) return '';
  const parts = p.part === 'self' ? ['self'] : ['employee', 'both'];
  const bs = parts.map((part) => { const { base } = calcul({ ...p, part }).p; return { v: base.value, end: base.end, ...bilan(base.value, p.prestations, RET.base, base.end) }; });
  const b = bs[0], annees = p.prestations.filter((x) => x.amount > 0 && x.year >= 1966 && x.year <= b.end).map((x) => x.year);
  return `<div class="carte" id="bilan"><h3>${t.titre}</h3><p class="doux">${t.sous(b.end)}</p>${tableau(p.part === 'self' ? t.colsSelf : t.cols, [[t.vc, ...bs.map((x) => argent(x.v))], [t.vr(periode(annees) || '0'), ...bs.map((x) => argent(x.valeurRecue ? -x.valeurRecue : 0))], [`<b>${t.reste}</b>`, ...bs.map((x) => `<b>${argent(x.solde)}</b>`)]])}
    <p>${t.nominal(argent(b.recu))}</p><p>${t.signe}</p>${p.part === 'self' ? '' : `<p class="doux">${t.partSeule}</p>`}${b.nonCompte > 0 ? `<p>${t.apres(argent(b.nonCompte))}</p>` : ''}<p class="doux">${t.limites}</p></div>`;
}
function rendreResultat() {
  const b = S.bas, p = moi(), z = $('#resultat'), zb = $('#bilan-z');
  if (!z) return;
  if (!p.entrees.length) { z.innerHTML = `<p>${b.vide}</p><div class="rang"><a class="btn" href="#2">${b.charger}</a><button class="btn sec" id="essai">${S.entrer.exemple}</button></div>`; if (zb) zb.innerHTML = ''; bouton('essai', () => { chargerDemo(); rendre(false); }); return; }
  const { p: r, reel, cot, annees } = calcul(p), ok = annees.length > 0;
  z.innerHTML = `${p.demo ? `<p><span class="badge">${S.demoBadge}</span></p>` : ''}<div class="carte"><p>${b.label(ok ? periode(annees) : '…')}</p><p class="gros" id="valeur">${ok ? argent(r.base.value) : '…'}</p><p><span class="badge">${b.estimation}</span></p><p class="doux">${b.au(r.base.end)}</p><p><b>${b.etsi}</b></p><details><summary>${b.pourquoi}</summary><p>${b.pourquoiTxt}</p></details>
    ${ok ? `<p>${b.couverture(argent(r.base.counted), periode(annees), argent(cot))}</p>` : ''}${r.base.uncounted > 0 ? `<p id="noncompte">${b.nonCompte(argent(r.base.uncounted))}</p>` : ''}${r.years.some((y) => y.row.mga2 && y.earnings === y.row.mga) ? `<p>${b.deuxieme}</p>` : ''}${r.missing.length ? `<p>${b.ignorees(r.missing.length)}</p>` : ''}
    <fieldset><legend>${b.part}</legend>${radios('part', [['employee', b.employe], ['both', b.both], ['self', b.self]], p.part)}<p class="doux">${b.partTxt[p.part]}</p></fieldset></div>
    ${ok ? `<div class="carte"><h3>${b.graph}</h3><p class="doux">${b.legende}</p>${graphique(r.base.rows)}<details><summary>${b.tableau}</summary>${tableau([b.annee, b.cot, b.crois, b.valeur], r.base.rows.map((x) => [x.year, argent(x.amount), x.factor === null ? (x.amount ? b.nonValide : argent(0)) : argent(x.value - x.amount), x.factor === null ? '' : argent(x.value)]))}</details></div>
    <div class="carte"><h3>${b.idle}</h3><p>${b.idleTxt(argent(r.base.counted))} ${reel === null ? '' : b.reel(argent(reel))}</p></div>` : ''}
    <div class="carte"><h3>${b.supp}</h3><p>${r.supp.counted > 0 ? b.suppTxt(argent(r.supp.value), argent(r.supp.counted), r.supp.end) : b.suppVide}</p>${r.supp.uncounted > 0 ? `<p class="doux">${b.nonCompte(argent(r.supp.uncounted))}</p>` : ''}</div>
    ${carteAnnees(p, r)}${carteEstimation()}
    <div class="carte"><h3>${b.promesse}</h3><p class="doux">${b.promesseTxt}</p></div>
    <p class="doux">${b.cas}</p>`;
  $$('[name=part]', z).forEach((i) => { i.onchange = () => { p.part = i.value; garder(); rendreResultat(); $(`[name=part][value=${i.value}]`).focus(); }; });
  if (zb) zb.innerHTML = ok ? carteBilan(p) : '';
  brancherBulle(); brancherDetail(r);
}
function rendreRendements() {
  const t = S.regimesTab, R = DONNEES.returns, k = Object.keys(t.cols), v = (s, y) => { const x = R[s].find((r) => r.year === y); return x && x.pct !== null ? pct(x.pct) : ''; };
  const lignes = (de, a) => Array.from({ length: a - de + 1 }, (_, i) => a - i).map((y) => [y, ...k.map((s) => v(s, y))]), cols = [S.bas.annee, ...k.map((s) => t.cols[s])];
  const src = [...new Set(k.flatMap((s) => R[s].map((r) => r.source)).filter(Boolean))];
  $('#rendements').innerHTML = `<div class="carte"><p>${t.intro}</p>${tableau(cols, lignes(2016, FIN))}<details><summary>${t.voir}</summary>${tableau(cols, lignes(1966, 2015))}</details><p class="doux">${t.ccqNote}</p><p>${t.sansCaisse}</p><p>${t.manque}</p><p class="doux">${S.bas.frais}</p>
    <details><summary>${t.sources}</summary><ul>${src.map((s) => { const st = [...new Set(k.flatMap((c) => R[c].filter((r) => r.source === s).map((r) => S.comprendre.statut[r.status])))].join(', '); return `<li><a href="${esc(R.sources[s].url)}" target="_blank" rel="noopener noreferrer">${esc(R.sources[s].name)}</a> (${st})</li>`; }).join('')}</ul></details></div>`;
}

// ---------- helpers ----------
/** "45 000,50", "45,000.50", "45 000" to a number, or null. */
function nombre(t) {
  let x = t.replace(/[\s\u00a0\u202f$]/g, '');
  if (/,\d{1,2}$/.test(x)) x = x.replace(/\./g, '').replace(',', '.'); else x = x.replace(/,/g, '');
  const v = Number(x);
  return x !== '' && Number.isFinite(v) && v >= 0 ? v : null;
}
/** The invented earnings go to the open person if nothing is entered, otherwise to a new one: real entries are never replaced. */
function chargerDemo() {
  let p = moi();
  if ((p.entrees.length || p.prestations.length) && !p.demo) { p = etat.profils.find((x) => x.demo) ?? nouveauProfil(idDe(), '', 'ami'); if (!etat.profils.includes(p)) etat.profils.push(p); etat.actif = p.id; }
  p.entrees = demoEntrees(); p.totalReleve = null; p.demo = true; garder();
}

/** Who we are, the assumptions, the open code, how to reach us. */
function pageApropos() {
  const t = S.apropos, ini = INITIATIVE.site ? lienExterne(INITIATIVE.site, INITIATIVE.nom) : `<b>${INITIATIVE.nom}</b>`;
  main.innerHTML = `<h1>${t.titre}</h1>
    <section id="s-qui"><h2>${t.qui}</h2><p>${t.quiTxt(ini)}</p></section>
    <section id="s-hypotheses"><h2>${t.hyp}</h2><ul>${S.bas.hypTxt.map((x) => `<li>${x}</li>`).join('')}</ul><p><a href="#plus/methode">${t.hypPlus}</a></p></section>
    <section id="s-code"><h2>${t.code}</h2><p>${t.codeTxt}</p><p>${DEPOT ? lienExterne(DEPOT, t.codeLien) : `<span class="doux">${t.codeAVenir}</span>`}</p></section>
    <section id="s-joindre"><h2>${t.joindre}</h2><p>${t.joindreTxt(ini)}</p></section>`;
}

// ---------- router ----------
const ETAPES = [pageReleves, pageCharger, pageVerifier, pageCalculer, pageEnregistrer, pagePartager];
const ALIAS = { releves: '1', bas: '4' };
let page = null;
function rendre(haut = true) {
  const h = location.hash.slice(1), partage = h.startsWith('partage='), [n, section] = h.split('/'), nom = ALIAS[n] ?? n;
  const plus = nom === 'plus', apropos = nom === 'apropos', i = plus || apropos ? 0 : /^[1-9]$/.test(nom) && +nom <= NB ? +nom : 1;
  // every step is always on the page, in order; the open one holds its content, the others say what happens there
  const E = S.etapes, item = (href, num, nom, resume, ouvert) => `<li class="etape${ouvert ? ' courante' : ''}${fait(num) ? ' fait' : ''}"><a class="etape-tete" href="${href}" ${ouvert ? 'aria-current="step"' : ''}><span class="num">${numero(num)}</span><span><b>${nom}</b><small>${resume}</small></span></a>${ouvert ? '<div id="corps"></div>' : ''}</li>`;
  // En savoir plus and À propos are not steps: reached from the top menu, they open on a page of their own
  racine.innerHTML = plus || apropos ? `<p class="retour"><a href="#1">${E.retour}</a></p><div id="corps" class="seul"></div>`
    : `<section class="intro" aria-labelledby="intro-t"><h2 id="intro-t">${S.intro.titre}</h2><p>${S.intro.txt}</p></section><ol class="parcours" id="parcours" aria-label="${E.titre}">${E.noms.map((l, k) => item(`#${k + 1}`, k + 1, l, E.resumes[k], !partage && k + 1 === i)).join('')}</ol>${partage ? '<div id="corps"></div>' : ''}`;
  $('#m-plus').toggleAttribute('aria-current', plus); $('#m-apropos').toggleAttribute('aria-current', apropos);
  main = $('#corps');
  $('#bulle').style.display = 'none';
  const y = scrollY;
  if (partage) recu(h); else if (plus) pagePlus(); else if (apropos) pageApropos(); else ETAPES[i - 1]();
  page = partage ? null : plus ? 'plus' : apropos ? 'apropos' : String(i);
  document.title = `${partage ? S.partager.recu : plus ? S.plus.titre : apropos ? S.apropos.titre : S.etapes.noms[i - 1]} · ${S.app}`;
  if (haut) { scrollTo(0, 0); racine.focus({ preventScroll: true }); } else scrollTo(0, y);
  if (haut) allerSection(section);
}
function allerSection(s) { const e = s && document.getElementById(`s-${s}`); if (e) { if (e.tagName === 'DETAILS') e.open = true; e.scrollIntoView(); e.tabIndex = -1; e.focus({ preventScroll: true }); } }
addEventListener('hashchange', () => {
  const [nom, section] = location.hash.slice(1).split('/');
  if (section && (ALIAS[nom] ?? nom) === page) allerSection(section); else rendre();
});
rendre();
if (verrou) deverrouiller();
