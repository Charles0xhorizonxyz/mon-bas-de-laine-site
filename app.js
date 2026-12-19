// The site: four steps on one page, and a few other pages. Everything is read and calculated on this device; nothing is sent.
// The work in progress survives a refresh (this tab only); named reports stay in this browser, when the person asks for it.
import { DONNEES } from './donnees.js';
import { LOGO, ICONE } from './logo.js';
import { VERSION } from './version.js';
import { picture, anneesDeRente, indexationDe, bilan, rapprocher, valueOf, lastYear } from './valeur.js';
import { lireTextePdf } from './pdf.js';
import { FORMES } from './formes.js';
import { pageContribuer, SANS_REPONSE } from './contribuer.js';
import { lireReleve, masquer, douteux } from './releve.js';
import { lireReleve2, estReleve2 } from './releve2.js';
import { numeroClient, cleDe, cleAleatoire, empreinteDe, anneeNaissance, decennieDe } from './identite.js';
import { regimeDe, lirePublic } from './public.js';
import { renteCommencee } from './rente.js';
import { MAX_RECUE, nettoyer, nettoyerListe, nomPropre, memeNom, ranger, fusionner, enFichier, duFichier, rendementMoyen } from './rapports.js';
import { rapportsAnciens, sansPersonne } from './anciens.js';
import { pdfRapport } from './pdf-rapport.js';
import { resumer, SEUIL, nomFichierBase } from './base.js';
import { lirePartages } from './anonyme.js';
import { lireBase, baseInventee } from './envoi.js';
import { extraire, chiffrer, dechiffrer, estChiffre } from './sauvegarde.js';
import { provisoire, langue, choisirLangue, S, t, FIN, DERNIERE, RET, REGIMES, nomRegime, $, $$, esc, argent, entier, pct, entre, periode, moisAnnee, jour, mois, ICI, aujourdhui, externe, actions, A, B, L, tab, tel, bouton } from './outils.js';
import { plus, SUJETS, imprimer, apropos, recu } from './pages.js';

// one person at a time
// one file per plan: for the RRQ `earnings` is the year's work earnings; for the RREGOP and the RRPE, the year's contributions
const vide = () => ({ lignes: [], avis: { raison: {} }, confirme: false });
const dossiers = { rrq: vide(), rregop: vide(), rrpe: vide() };
let plan = 'rrq', D = dossiers.rrq; // the plan being entered or checked
const prendrePlan = (p) => { plan = p; D = dossiers[p]; };
const entres = () => REGIMES.filter((k) => dossiers[k].lignes.length), confirmes = () => REGIMES.filter((k) => dossiers[k].confirme);
// recoit: does the person already get the RRQ pension? null until answered. rente: { debut, age, montant } once confirmed
// recues: { year: amount } from the yearly slips (relevé 2, C-4a), read or typed; they replace our estimate for those years
// lus2: what the last loading of slips gave, for the words on the page: years read, years to type, files refused
let recoit = null, rente = null, recues = {}, prestations = [], colonnes = null, lus2 = null;
let revoir = null, revoirR = false; // a plan already checked, or the slips, whose years are shown again at step 1
let partage = false, reponses = { ...SANS_REPONSE }, code = null, naissance = null, reprise = false, retiree = false; // code: { cle, source } of the anonymous code (065) // step 4: was this report added to the database, and the answers given for it
const estimeesDe = (debut, montant) => anneesDeRente(debut, ICI(), montant, DONNEES.indexation, DONNEES.cpi) ?? [];
const recuesDe = (debut, montant) => estimeesDe(debut, montant).map((x) => (x.year <= FIN && x.year in recues ? { year: x.year, amount: recues[x.year], lu: true } : x));
/** The years a slip can exist for and that count in the result: from the first pension to the last published return. */
const anneesRecues = () => (rente ? prestations.filter((x) => x.year <= FIN) : []);
/** Where the amounts received come from, in one sentence. */
function origineRecues() {
  const l = anneesRecues(), lus = l.filter((x) => x.lu).map((x) => x.year);
  if (!l.length) return '';
  return !lus.length ? t('Les rentes des années passées sont estimées : nous retirons la hausse de chaque 1er janvier.', 'The pensions of past years are estimated: we take off the increase of each January 1.')
    : lus.length === l.length ? t('Les rentes reçues viennent des montants de vos relevés d’impôt.', 'The pensions received come from the amounts on your tax slips.')
      : t(`Rentes reçues : montants de vos relevés d’impôt pour ${lus.join(', ')} ; les autres années sont estimées.`, `Pensions received: amounts from your tax slips for ${lus.join(', ')}; the other years are estimated.`);
}

// ---------- kept on this device ----------
const CLE_LISTE = 'mbl-rapports', CLE_COURS = 'mbl-en-cours';
let ouvert = null; // the name of the report being worked on, null when it has none yet
const instantane = () => nettoyer({ dossiers, recoit, rente, recues, partage, code, naissance });
function rapports() { try { return nettoyerListe(JSON.parse(localStorage.getItem(CLE_LISTE))); } catch { return []; } }
function ecrireRapports(l) { try { if (l.length) localStorage.setItem(CLE_LISTE, JSON.stringify(l)); else localStorage.removeItem(CLE_LISTE); return true; } catch { return false; } }
/** The work in progress, so that a refresh loses nothing. This tab only: it goes when the tab is closed. */
function retenir() { try { sessionStorage.setItem(CLE_COURS, JSON.stringify({ plan, ouvert, colonnes, recoit, reponses, donnees: instantane() })); } catch { /* not allowed: only the refresh is lost */ } }
function mettre(d) {
  for (const k of REGIMES) dossiers[k] = d?.dossiers[k] ?? vide();
  recoit = d?.recoit ?? null; rente = d?.rente ?? null; recues = { ...d?.recues }; prestations = rente ? recuesDe(rente.debut, rente.montant) : [];
  colonnes = lus2 = revoir = null; revoirR = false; partage = d?.partage ?? false; code = d?.code ?? null; naissance = d?.naissance ?? null; reprise = retiree = false; reponses = { ...SANS_REPONSE };
  prendrePlan(REGIMES.find((k) => dossiers[k].lignes.length) ?? 'rrq');
}
function reprendre() {
  try {
    const x = JSON.parse(sessionStorage.getItem(CLE_COURS));
    if (!x) return;
    mettre(nettoyer(x.donnees)); ouvert = x.ouvert && rapports().some((y) => y.nom === x.ouvert) ? x.ouvert : null;
    if (REGIMES.includes(x.plan)) prendrePlan(x.plan);
    colonnes = x.colonnes ?? null;
    if (x.recoit === 'oui') recoit = 'oui'; // answered, the dates still to come
    for (const k of Object.keys(SANS_REPONSE)) if (/^[a-z0-9.]{0,12}$/.test(x.reponses?.[k])) reponses[k] = x.reponses[k];
  } catch { mettre(null); }
}
// What version 0.0.1.0 kept in this browser becomes reports, once. Its own copy stays until the person erases the report.
const CLE_ANCIENNE = 'mon-bas-de-laine', CLE_VUE = 'mbl-ancienne-lue';
let venus = 0; // how many came in at this opening
function reprendreAncienne() {
  try {
    const brut = localStorage.getItem(CLE_ANCIENNE);
    if (!brut || localStorage.getItem(CLE_VUE)) return;
    const l = rapportsAnciens(JSON.parse(brut), DONNEES) ?? [], r = fusionner(rapports(), l);
    if (r.ajoutes.length && !ecrireRapports(r.liste)) return;
    venus = r.ajoutes.length;
    localStorage.setItem(CLE_VUE, '1');
  } catch { /* unreadable, or not allowed: nothing to bring in */ }
}
/** Erased means erased: the old version's copy of that person goes too. */
function oublierAncienne(nom) {
  try {
    const brut = localStorage.getItem(CLE_ANCIENNE);
    if (!brut) return;
    const reste = sansPersonne(JSON.parse(brut), nom);
    if (reste) localStorage.setItem(CLE_ANCIENNE, JSON.stringify(reste)); else localStorage.removeItem(CLE_ANCIENNE);
  } catch { /* nothing readable to forget */ }
}
/** Is there something in the current report that its saved copy does not have? */
function nonEnregistre() {
  const d = instantane();
  return !!d && JSON.stringify(d) !== JSON.stringify(rapports().find((x) => x.nom === ouvert)?.donnees);
}
const bonnes = (d = D) => d.lignes.filter((x) => Number.isFinite(x.earnings));
/** Contributions typed from a public-sector statement, valued with that plan's own returns. */
function calculAutre(k) {
  const fin = lastYear(RET[k]), v = valueOf(bonnes(dossiers[k]).map((x) => ({ year: x.year, amount: x.earnings })), RET[k], fin);
  return { ...v, end: fin, debut: RET[k][0].year, annees: v.rows.filter((x) => x.factor !== null).map((x) => x.year) };
}
/** The RRQ: everything paid in for the person, both halves, whoever paid them (employee and employer, or a self-employed person alone). */
function calcul(p = 'both') {
  const r = picture(bonnes(dossiers.rrq), DONNEES.rates, RET, p, DONNEES.cpi, FIN), comptes = r.base.rows.filter((x) => x.factor !== null);
  return { r, annees: comptes.map((x) => x.year) };
}
function nombre(texte) {
  let x = texte.replace(/[\s\u00a0\u202f$]/g, '');
  if (/,\d{1,2}$/.test(x)) x = x.replace(/\./g, '').replace(',', '.'); else x = x.replace(/,/g, '');
  const v = Number(x);
  return x !== '' && Number.isFinite(v) && v >= 0 ? v : null;
}

// ---------- the frame: header, footer, dialog ----------
document.body.insertAdjacentHTML('afterbegin', `<a class="passer" href="#contenu" id="passer"></a>
<header><div class="haut"><a class="marque" href="#1"><span class="logo">${LOGO}</span><span class="nom">${S.app}<small class="devise"></small></span></a><a class="h-ajout" id="h-ajout" href="#3" hidden><b aria-hidden="true">+</b><span></span></a><nav class="droite"><a class="menu-lien" href="#plus"></a><a class="menu-lien" href="#apropos"></a><button class="langue" id="langue"></button></nav></div></header>
<main id="contenu" tabindex="-1"></main>
<footer></footer>
<dialog id="dialogue"></dialog><div id="bulle" role="status"></div>`);
$('link[rel=icon]').href = ICONE;
const racine = $('#contenu'), dialogue = $('#dialogue');
let corps;
/** The words around the pages, in the language of the visit. */
function cadre() {
  $('#passer').textContent = S.skip; $('header .devise').textContent = S.devise;
  $('[href="#plus"]').textContent = S.plus.nav; $('[href="#apropos"]').textContent = S.apropos.nav;
  $('#langue').textContent = t('English', 'Français'); $('#langue').lang = t('en', 'fr');
  $('footer').innerHTML = `<p>${t('Tout reste sur votre appareil. Rien ne part sans vous.', 'Everything stays on your device. Nothing leaves without you.')}</p><p>${t('Une initiative de', 'An initiative of')} ${externe('https://0xhorizon.xyz', '0xhorizon')}. Version ${VERSION}</p>`;
}
bouton('langue', () => { choisirLangue(langue === 'en' ? 'fr' : 'en'); cadre(); lecture++; rendre(); });
$('#passer').onclick = (e) => { e.preventDefault(); racine.focus(); };
function ouvrir(titre, html) {
  dialogue.innerHTML = `<div class="tete"><h2>${titre}</h2><button class="lien" id="fermer">${t('Fermer', 'Close')}</button></div>${html}`;
  if (!dialogue.open) dialogue.showModal();
  bouton('fermer', () => dialogue.close());
}
dialogue.addEventListener('click', (e) => { const r = dialogue.getBoundingClientRect(); if (e.target === dialogue && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialogue.close(); });
const AIDES = new Map();
/** A "?" beside a section's title; its text opens in a window. Nothing when there is nothing to explain. */
const aide = (titre, textes) => { const l = textes.filter(Boolean); if (!l.length) return ''; const k = String(AIDES.size); AIDES.set(k, { titre, html: l.map((m) => `<p>${m}</p>`).join('') }); return ` <button type="button" class="aide" data-aide="${k}" aria-label="${t('Explications', 'Explanations')} : ${titre}">?</button>`; };
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-aide]'); const x = b && AIDES.get(b.dataset.aide); if (x) ouvrir(x.titre, x.html); });
/**
 * A link of a year table that leaves the site (a heading or a fund return): first a window saying what it opens, that it is another site
 * and a new tab, and asking to go on (founder, 2026-12-17). Caught before the row's own click, so the row is not selected.
 */
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('.serre a[target="_blank"]');
  if (!a) return;
  e.preventDefault(); e.stopPropagation();
  const an = a.closest('tr[data-annee]')?.dataset.annee, src = Object.values(DONNEES.returns.sources).find((x) => x.url === a.href);
  const quoi = a.href === 'https://www.donneesquebec.ca/recherche/dataset/regime-de-rentes-du-quebec' ? t('Les taux de cotisation officiels de chaque année, publiés par Retraite Québec sur Données Québec.', 'The official contribution rates of each year, published by Retraite Québec on Données Québec.')
    : a.href === 'https://www.legisquebec.gouv.qc.ca/fr/document/lc/R-9#se:52' ? t('L’article 52 de la Loi sur le régime de rentes du Québec, sur LégisQuébec : l’employeur paie la même cotisation que vous.', 'Section 52 of the Act respecting the Québec Pension Plan, on LégisQuébec: the employer pays the same contribution as you.')
      : src ? t(`La source officielle du rendement du fonds${an ? ` en ${an}` : ''} : ${esc(src.name)}.`, `The official source of the fund’s return${an ? ` in ${an}` : ''}: ${esc(src.name)}.`) : t('Une source officielle.', 'An official source.');
  const hote = new URL(a.href).hostname.replace(/^www\./, '');
  ouvrir(t('Ouvrir une source officielle ?', 'Open an official source?'), `<p>${quoi}</p><p>${t(`Le lien mène à un autre site (${hote}) et s’ouvre dans un nouvel onglet. Cette page-ci reste ouverte.`, `The link leads to another site (${hote}) and opens in a new tab. This page stays open.`)}</p>${actions(`<a class="btn" id="lien-ok" href="${esc(a.href)}" target="_blank" rel="noopener noreferrer">${t('Ouvrir le lien', 'Open the link')}</a>`, B('lien-non', t('Annuler', 'Cancel'), true))}`);
  $('#lien-ok').onclick = () => dialogue.close();
  bouton('lien-non', () => dialogue.close());
}, true);
const aller = (h) => { if (location.hash === h) rendre(); else location.hash = h; };
/** Hands a file to the person. */
function donner(blob, nom) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nom; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---------- 1. the statement ----------
const RELEVE2 = 'https://www.retraitequebec.gouv.qc.ca/fr/services-ligne-et-outils/releves-impot-et-commande-duplicatas';
const MON_DOSSIER = 'https://www.retraitequebec.gouv.qc.ca/'; // the home page: "Mon dossier" is a button at the top of every page there
/** Where the person finds these amounts: the monthly one, then the yearly ones. */
const ouTrouver = () => `<p class="ou-rente"><b>${t('Où trouver ces montants ?', 'Where are these amounts?')}</b> ${t(`Dans Mon dossier, sur ${externe(MON_DOSSIER, 'le site de Retraite Québec')}. Par mois : page « Mes prestations », ligne « Rente de retraite » ; la date de début y est aussi. Par année : ${externe(RELEVE2, 'vos relevés d’impôt')}.`, `In Mon dossier, on ${externe(MON_DOSSIER, 'the Retraite Québec site')}. Per month: the page “Mes prestations”, line “Rente de retraite”; the start date is there too. Per year: ${externe(RELEVE2, 'your tax slips')}.`)}</p>`;
const lienRecues = () => `<p>${A('#recues', t('Ajouter mes relevés d’impôt', 'Add my tax slips'), 'lien')}</p>`;
const nomDuRapport = (id = '') => (ouvert ? `<p${id}>${t('Rapport :', 'Report:')} <b>${esc(ouvert)}</b></p>` : '');
/**
 * Step 1, "Mes relevés": everything the person enters, in two parts built the same way. A part is empty (what the document is, where to find it with
 * "Comment l'obtenir", a button to load it, or typing by hand), to check (the table of years with a + in it, "C'est exact", load another, start again),
 * or done (one line and "Revoir"). Only the pension part can be skipped.
 */
/** What each part is about: the document, where it is, how to get it. Shown in every state of the part. */
const DESCRIPTION = {
  1: () => [t('Le <b>relevé de participation</b> : vos revenus et vos cotisations, année par année. Au RREGOP ou au RRPE : l’état de participation.', 'The <b>Statement of Participation</b>: your earnings and contributions, year by year. For the RREGOP or the RRPE: the état de participation.'), t('Dans Mon dossier, sur le site de Retraite Québec.', 'In Mon dossier, on the Retraite Québec site.'), '#aide'],
  2: () => [t('Les <b>relevés d’impôt de votre rente</b> (relevé 2), un par année : ils donnent ce que vous avez vraiment reçu.', 'The <b>tax slips for your pension</b> (RL-2), one per year: they give what you really received.'), t('Dans Mon dossier, sur le site de Retraite Québec : un PDF par année.', 'In Mon dossier, on the Retraite Québec site: one PDF per year.'), '#aide-rente'],
};
const description = (k) => { const [quoi, ou, aide] = DESCRIPTION[k](); return `<p>${quoi}</p><p class="doux">${ou} <a href="${aide}">${t('Comment l’obtenir', 'How to get it')}</a></p>`; };
/** The empty state of a part: its button, and typing by hand. */
const partieVide = ({ id, bouton, multiple, main }) => `<p><label class="btn sec" for="${id}">${bouton}</label><input type="file" id="${id}" class="cache" accept="application/pdf,.pdf"${multiple ? ' multiple' : ''}></p>
  <p><a href="#1" id="${main}" class="bloc">${t('Vous pouvez aussi entrer les montants à la main', 'You can also enter the amounts by hand')}</a></p>`;
/** The end of a part to check: "C'est exact", then load another PDF and start again. */
const finVerif = (ok, id, autre, multiple, recommencer) => `<p>${B(ok, t('C’est exact', 'This is correct'))}</p><p class="doux"><label class="lien" for="${id}">${autre}</label><input type="file" id="${id}" class="cache" accept="application/pdf,.pdf"${multiple ? ' multiple' : ''}> · <a href="#1" id="${recommencer}">${t('Recommencer', 'Start again')}</a></p>`;
function pageReleve() {
  const e = entres(), verifie = !!colonnes || (D.lignes.length > 0 && (!D.confirme || revoir === plan)), enCours = recoit === 'oui' && (!rente || revoirR);
  corps.innerHTML = `${venus ? `<p id="venus">${t('Vos données gardées par la version d’avant sont maintenant dans « Mes rapports ». Une rente déjà indiquée est à entrer de nouveau.', 'The data kept by the earlier version is now in “My reports”. A pension you had entered is to be entered again.')}</p>` : ''}${nomDuRapport()}
    <div class="reste"><p>${t('Vos documents de Retraite Québec, en PDF. Ils sont lus sur votre appareil et ne sont pas envoyés.', 'Your documents from Retraite Québec, as PDFs. They are read on your device and are not sent.')}</p>
    <h2>${t('1. Vos cotisations', '1. Your contributions')}</h2>${description(1)}<div id="verif"></div><div id="ici1"></div>
    <h2>${t('2. Votre rente du RRQ', '2. Your QPP pension')}</h2>${recoit !== 'oui' ? `<p>${t('Vous ne recevez pas encore votre rente ? Passez cette partie.', 'You do not receive your pension yet? Skip this part.')}</p>` : ''}${description(2)}<div id="rente2"></div><div id="ici2"></div></div>
    <div id="etat" role="status"></div>
    <h2 id="partie3">${t('3. Votre rapport', '3. Your report')}</h2><p>${t('Une fois la partie 1 faite, et la partie 2 si vous recevez votre rente : voyez ce que valent vos cotisations.', 'Once part 1 is done, and part 2 if you receive your pension: see what your contributions are worth.')}</p>
    ${actions(A('#2', t('Voir mon rapport', 'See my report'), verifie || enCours ? 'sec' : ''), A('#rapports', t('Mes rapports déjà faits', 'My reports already made'), 'lien'))}`;
  const z1 = $('#verif');
  if (verifie) pageVerifier(z1);
  else if (e.length) z1.innerHTML = `<p class="etat">${e.map((k) => `✓ ${t('Vérifié', 'Checked')} : ${nomRegime(k)}, ${periode(dossiers[k].lignes.map((x) => x.year))}. <a href="#1" data-voir="${k}">${t('Revoir', 'Review')}</a>`).join('<br>')}</p>`;
  else {
    z1.innerHTML = partieVide({ id: 'pdf', bouton: t('Charger mon relevé de participation (PDF)', 'Load my Statement of Participation (PDF)'), multiple: true, main: 'main1' });
    $('#main1').onclick = (x) => { x.preventDefault(); saisir(); };
  }
  $$('[data-voir]').forEach((l) => { l.onclick = (x) => { x.preventDefault(); prendrePlan(l.dataset.voir); colonnes = null; revoir = l.dataset.voir; viser = 'verif'; rendre(); }; });
  partieRente($('#rente2'));
  for (const id of ['pdf', 'pdf-r']) if ($('#' + id)) $('#' + id).onchange = (x) => { const f = [...x.target.files]; x.target.value = ''; if (f.length) charger1(f, id === 'pdf' ? 1 : 2); }; // either kind, sorted out; the reading shows in the part where it was asked
}
/** Opens every PDF chosen at step 1 and sorts them: the yearly slips first, kept, then the statement of contributions, which leads on to step 2. */
async function charger1(fichiers, partie = 1) {
  if ($('#ici' + partie) && $('#etat')) $('#ici' + partie).append($('#etat')); // the stripes and any question appear in that part
  const z = $('#etat'), cette = ++lecture, dire = annonceur(z), ouverts = new Map(), slips = [], releves = [];
  for (const [i, f] of fichiers.entries()) {
    await dire(fichiers.length > 1 ? t(`Nous lisons vos relevés : ${i + 1} de ${fichiers.length}…`, `We are reading your statements: ${i + 1} of ${fichiers.length}…`) : t('Nous lisons votre relevé…', 'We are reading your statement…'));
    const lu = await ouvrirPdf(f, z, dire);
    if (!z.isConnected || cette !== lecture) return;
    ouverts.set(f, lu); (!lu.erreur && estReleve2(lu.lignes) ? slips : releves).push(f);
  }
  if (slips.length) {
    if (!(await lireReleves2(slips, ouverts))) return;
    if (Object.keys(recues).length || lus2?.flous.length) { recoit = 'oui'; revoirR = true; if (!releves.length) { viser = 'rente2'; rendre(); } }
  }
  if (releves.length) { viser = 'verif'; lirePdf(releves[0], ouverts.get(releves[0])); } // one statement at a time: each may ask a question
}
/** "Comment l'obtenir" for the statement: every case on one page, Québec first; one way back. The same kind of page as for the tax slips. */
function pageAide() {
  const l = S.releves.liens, parTel = (n) => `<p>${t('Par téléphone :', 'By phone:')} ${tel(n)}</p>`;
  corps.innerHTML = `<p>${t('Le relevé de participation montre vos revenus et vos cotisations, année par année. Retraite Québec l’offre en PDF.', 'The Statement of Participation shows your earnings and contributions, year by year. Retraite Québec offers it as a PDF.')}</p>
    <ol class="etapes-releve"><li>${t(`Allez sur ${externe(MON_DOSSIER, 'le site de Retraite Québec')} et connectez-vous à <b>Mon dossier</b>. Pas de compte ? ${externe(l.compte, 'Créez-le ici')}.`, `Go to ${externe(MON_DOSSIER, 'the Retraite Québec site')} and sign in to <b>Mon dossier</b>. No account? ${externe(l.compte, 'Create it here')}.`)}</li><li>${t('Sur la page d’accueil de Mon dossier, sous <b>Mes droits</b>, ouvrez <b>Régime de rentes du Québec</b> (le signe +).', 'On the Mon dossier home page, under <b>Mes droits</b>, open <b>Régime de rentes du Québec</b> (the + sign).')}</li><li>${t('Choisissez <b>Relevé de participation</b> : le relevé s’ouvre dans la page.', 'Choose <b>Relevé de participation</b>: the statement opens in the page.')}</li><li>${t('Tout en bas du relevé, cliquez sur <b>Imprimer</b>.', 'At the very bottom of the statement, click <b>Imprimer</b> (Print).')}</li><li>${t('Dans la fenêtre d’impression, à « Destination », choisissez <b>Enregistrer au format PDF</b> (ou <b>Fichier PDF</b>, selon votre navigateur), puis cliquez sur <b>Enregistrer</b>. Notez où le fichier va.', 'In the print window, under “Destination”, choose <b>Save as PDF</b> (or <b>PDF file</b>, depending on your browser), then click <b>Save</b>. Note where the file goes.')}</li><li>${t('Revenez ici et cliquez sur « Charger mon relevé de participation (PDF) ». Le fichier ne quitte pas votre appareil.', 'Come back here and click “Load my Statement of Participation (PDF)”. The file does not leave your device.')}</li></ol>${parTel('1 800 463-5185')}
    <h2>${t('Dans le secteur public', 'In the public sector')}</h2><p>${t(`RREGOP, RRPE et autres. Demandez l’« état de participation », qui couvre toutes vos années, sur la page ${externe(l.public, 'Relevés des régimes du secteur public')}.`, `RREGOP, RRPE and others. Ask for the “état de participation”, which covers all your years, on the page ${externe(l.public, 'Statements of the public sector plans')}.`)}</p>${parTel('1 800 463-5533')}
    <h2>${t('Ailleurs', 'Elsewhere')}</h2><p>${t(`Dans la construction (${externe(l.ccq, 'relevés de la CCQ')}), ailleurs au Canada (${externe(l.rpc, 'relevé du RPC')}) ou dans le régime d’un autre employeur : l’outil ne calcule pas encore ces régimes. Vous vivez au Québec ? Le relevé du RRQ montre aussi vos revenus au RPC.`, `In construction (${externe(l.ccq, 'CCQ statements')}), elsewhere in Canada (${externe(l.rpc, 'CPP statement')}) or in another employer’s plan: the tool does not calculate these plans yet. Do you live in Québec? The QPP statement also shows your CPP earnings.`)}</p>
    ${actions(A('#1', t('Revenir à mes relevés', 'Back to my statements')))}`;
}
// ---------- the reports of this browser ----------
/** Before leaving a report: nothing is lost without a yes. */
function quitter(suite) {
  if (!nonEnregistre()) { suite(); return; }
  ouvrir(t('Garder ce rapport ?', 'Keep this report?'), `<p>${t('Le rapport en cours n’est pas sauvegardé.', 'The current report is not saved.')}</p>${actions(B('q-garder', t('Sauvegarder d’abord', 'Save it first')), B('q-sans', t('Continuer sans le sauvegarder', 'Continue without saving'), true))}`);
  bouton('q-garder', () => garderRapport(suite));
  bouton('q-sans', () => { dialogue.close(); suite(); });
}
function pageRapports() {
  const R = rapports(), effacer = t('Effacer', 'Erase');
  corps.innerHTML = `${R.length ? tab([t('Nom', 'Name'), t('Sauvegardé le', 'Saved on'), ''], R.map((x, i) => [`<button class="lien" data-rapport="${i}">${esc(x.nom)}</button>`, jour(x.date), `<button class="lien" data-eff="${i}" aria-label="${effacer} ${esc(x.nom)}">${effacer}</button>`]), 'liste') : `<p>${t('Aucun rapport n’est sauvegardé dans ce navigateur.', 'No report is saved in this browser.')}</p>`}
    <p>${t('Les rapports restent dans ce navigateur tant que vous n’effacez pas ses données. Pour les garder ailleurs ou les ouvrir sur un autre appareil, utilisez un fichier.', 'The reports stay in this browser until you clear its data. To keep them elsewhere or open them on another device, use a file.')}</p><p id="m-rapports" role="status"></p>
    ${actions(B('nouveau', t('Nouveau rapport', 'New report')), R.length ? B('tout-garder', t('Sauvegarder tous mes rapports dans un fichier', 'Save all my reports in a file'), true) : '', `<label class="lien" for="f-rapports">${t('Ouvrir un fichier de rapports', 'Open a file of reports')}</label><input type="file" id="f-rapports" class="cache" accept=".json,.html,application/json,text/html">`)}`;
  $$('[data-rapport]').forEach((b) => { b.onclick = () => { const x = R[+b.dataset.rapport]; if (x.nom === ouvert) { aller('#2'); return; } quitter(() => { mettre(x.donnees); ouvert = x.nom; aller(confirmes().length ? '#2' : '#1'); }); }; });
  $$('[data-eff]').forEach((b) => { b.onclick = () => effacerRapport(R[+b.dataset.eff].nom); });
  bouton('nouveau', () => quitter(() => { mettre(null); ouvert = null; aller('#1'); }));
  if (R.length) bouton('tout-garder', toutGarder);
  $('#f-rapports').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    // a file of reports, or a backup of version 0.0.1.0 (a web page with the data inside)
    const dire = (m) => { $('#m-rapports').textContent = m; }, x = f.size > 20e6 ? null : extraire(await f.text()), lire = (y) => duFichier(y) ?? rapportsAnciens(y, DONNEES);
    const ajouter = (l) => {
      const r = fusionner(rapports(), l), n = r.ajoutes.length;
      if (!ecrireRapports(r.liste)) { dire(t('Ce navigateur ne permet pas de garder vos rapports. Vérifiez qu’il n’est pas en navigation privée.', 'This browser does not allow your reports to be kept. Check that it is not in private browsing.')); return; }
      rendre();
      dire(`${n === 0 ? t('Aucun nouveau rapport', 'No new report') : n === 1 ? t('1 rapport ajouté', '1 report added') : t(`${n} rapports ajoutés`, `${n} reports added`)}.${r.pareils ? ` ${t('Déjà ici :', 'Already here:')} ${r.pareils}.` : ''}${r.trop ? ` ${t('Pas ajoutés, car la liste est pleine :', 'Not added, because the list is full:')} ${r.trop}.` : ''}`);
    };
    if (!estChiffre(x)) { const l = lire(x); if (l?.length) ajouter(l); else dire(t('Ce fichier ne contient pas de rapports de Mon bas de laine.', 'This file does not contain reports from Mon bas de laine.')); return; }
    ouvrir(t('Mot de passe', 'Password'), `<form id="o-form"><p><label for="o-mdp">${t('Ce fichier est protégé. Son mot de passe :', 'This file is protected. Its password:')}</label><input type="password" id="o-mdp" autocomplete="off"></p><p id="o-msg" role="status"></p><div class="actions"><button class="btn">${t('Ouvrir', 'Open')}</button></div></form>`);
    $('#o-mdp').focus();
    $('#o-form').onsubmit = async (ev) => {
      ev.preventDefault(); $('#o-msg').textContent = t('Un instant…', 'One moment…');
      const l = lire(await dechiffrer(x, $('#o-mdp').value));
      if (!l?.length) { $('#o-msg').textContent = t('Ce mot de passe ne convient pas, ou le fichier est abîmé.', 'This password does not work, or the file is damaged.'); return; }
      dialogue.close(); ajouter(l);
    };
  };
}
/** Name the current report and keep it here. suite: what the person was about to do. */
function garderRapport(suite = null) {
  const garder = t('Sauvegarder', 'Save');
  ouvrir(t('Garder dans ce navigateur', 'Keep in this browser'), `<form id="g-form"><p><label for="nom">${t('Nom du rapport', 'Name of the report')}</label><input type="text" id="nom" maxlength="60" autocomplete="off" value="${esc(ouvert ?? '')}"></p><p class="doux">${t('Il reste dans ce navigateur tant que vous n’effacez pas ses données. Ordinateur partagé ? Préférez le PDF.', 'It stays in this browser until you clear its data. Shared computer? Choose the PDF instead.')}</p><p id="g-msg" role="status"></p>${actions(B('g-ok', garder))}</form>`);
  const champ = $('#nom'), dire = (m) => { $('#g-msg').textContent = m; }; champ.focus(); champ.select();
  let remplacer = '';
  champ.oninput = () => { remplacer = ''; dire(''); $('#g-ok').textContent = garder; };
  $('#g-form').onsubmit = (ev) => {
    ev.preventDefault();
    const nom = nomPropre(champ.value), l = rapports(), autre = l.find((x) => memeNom(x.nom, nom));
    if (!nom) { dire(t('Donnez un nom à ce rapport.', 'Give this report a name.')); return; }
    if (autre && autre.nom !== ouvert && remplacer !== nom) { remplacer = nom; dire(t(`Un rapport s’appelle déjà « ${autre.nom} ». Le remplacer ?`, `A report is already called “${autre.nom}”. Replace it?`)); $('#g-ok').textContent = t('Remplacer', 'Replace'); return; }
    if (!autre && l.length >= 100) { dire(t('La liste est pleine. Effacez un rapport d’abord.', 'The list is full. Erase a report first.')); return; }
    if (!ecrireRapports(ranger(l, { nom, date: aujourdhui(), donnees: instantane() }))) { dire(t('Ce navigateur ne permet pas de garder ce rapport. Vérifiez qu’il n’est pas en navigation privée.', 'This browser does not allow this report to be kept. Check that it is not in private browsing.')); return; }
    ouvert = nom; retenir();
    if (suite) { dialogue.close(); suite(); return; }
    rendre();
    ouvrir(t('C’est sauvegardé', 'Saved'), `<p>${t(`« ${esc(nom)} » vous attend à l’étape 1, sous « Mes rapports ».`, `“${esc(nom)}” is waiting for you at step 1, under “My reports”.`)}</p>${actions(B('g-fini', t('Continuer', 'Continue')), B('g-tout', t('Sauvegarder aussi dans un fichier', 'Save in a file too'), true))}`);
    bouton('g-fini', () => dialogue.close()); bouton('g-tout', toutGarder);
  };
}
/** Every report in one file on the person's device, locked with a password if they want one. */
function toutGarder() {
  const l = rapports();
  ouvrir(t('Tous mes rapports dans un fichier', 'All my reports in a file'), `<form id="t-form"><p>${t(`${l.length === 1 ? '1 rapport' : `${l.length} rapports`}, dans un seul fichier. Pour les retrouver, ici ou sur un autre appareil : étape 1, « Mes rapports ».`, `${l.length === 1 ? '1 report' : `${l.length} reports`}, in one file. To get them back, here or on another device: step 1, “My reports”.`)}</p><p><label for="mdp">${t('Mot de passe (facultatif)', 'Password (optional)')}</label><input type="password" id="mdp" autocomplete="new-password"></p><p><label for="mdp2">${t('Le même, encore une fois', 'The same one again')}</label><input type="password" id="mdp2" autocomplete="new-password"></p><p class="doux">${t('Personne ne peut retrouver un mot de passe perdu. Sans mot de passe, toute personne qui a le fichier peut le lire.', 'No one can recover a lost password. Without a password, anyone who has the file can read it.')}</p><p id="f-msg" role="status"></p>${actions(B('fichier', t('Sauvegarder le fichier', 'Save the file')))}</form>`);
  $('#t-form').onsubmit = async (ev) => {
    ev.preventDefault();
    const m = $('#mdp').value, dire = (x) => { $('#f-msg').textContent = x; };
    if (m !== $('#mdp2').value) { dire(t('Les deux mots de passe ne sont pas pareils.', 'The two passwords are not the same.')); return; }
    dire(t('Un instant…', 'One moment…'));
    const x = enFichier(l), nom = `mon-bas-de-laine-rapports-${aujourdhui()}.json`;
    donner(new Blob([JSON.stringify(m ? await chiffrer(x, m) : x)], { type: 'application/json' }), nom);
    dire(m ? t(`Fichier enregistré avec mot de passe : ${nom}`, `File saved with a password: ${nom}`) : t(`Fichier enregistré : ${nom}`, `File saved: ${nom}`));
  };
}
function effacerRapport(nom) {
  ouvrir(t('Effacer ce rapport ?', 'Erase this report?'), `<p>${t(`« ${esc(nom)} » sera effacé de ce navigateur pour toujours. Les fichiers sur votre appareil ne changent pas.`, `“${esc(nom)}” will be erased from this browser forever. The files on your device do not change.`)}</p>${actions(B('e-ok', t('Effacer', 'Erase')), B('e-non', t('Garder', 'Keep'), true))}`);
  bouton('e-non', () => dialogue.close());
  bouton('e-ok', () => { ecrireRapports(rapports().filter((x) => x.nom !== nom)); oublierAncienne(nom); if (nom === ouvert) { mettre(null); ouvert = null; } rendre(); });
}
/** The last resort: the first and the last year, then one field per year at step 2. */
function saisir(plans = REGIMES) {
  ouvrir(t('Entrer les montants', 'Enter the amounts'), `${plans.length > 1 ? `<p><label for="quoi">${t('Quel relevé ?', 'Which statement?')}</label><select id="quoi"><option value="">${t('Choisir', 'Choose')}</option>${plans.map((k) => `<option value="${k}">${nomRegime(k)}</option>`).join('')}</select></p>` : ''}<div class="deux"><p><label for="de">${t('Première année cotisée', 'First year contributed')}</label><input type="number" id="de" min="1966" max="${DERNIERE}"></p><p><label for="a">${t('Dernière année cotisée', 'Last year contributed')}</label><input type="number" id="a" min="1966" max="${DERNIERE}"></p></div><p id="msg-creer" role="status"></p>${actions(B('creer', t('Continuer', 'Continue')))}`);
  bouton('creer', () => {
    const k = plans.length > 1 ? $('#quoi').value : plans[0], d = +$('#de').value, a = +$('#a').value;
    if (!k || !(d >= 1966 && a >= d && a <= DERNIERE)) { $('#msg-creer').textContent = k ? t(`Entrez deux années, de 1966 à ${DERNIERE}.`, `Enter two years, from 1966 to ${DERNIERE}.`) : t('Choisissez le relevé.', 'Choose the statement.'); return; }
    prendre([], {}, k);
    D.lignes = Array.from({ length: a - d + 1 }, (_, i) => ({ year: d + i, earnings: null }));
    viser = 'verif'; aller('#1'); rendre();
  });
}
let modeles = null, lecture = 0, viser = null; // viser: the part of step 1 to come back to after the page is drawn again
/** While a statement is read or a question is asked, the rest of step 1 steps aside. */
const cacherReste = () => {}; // the page stays as it is while a file is read or a question asked: only the part concerned shows it (founder, 2026-12-15)
const annonceur = (z) => async (m) => { // drawn before the heavy work starts; the stripes move on their own even while the page is busy
  if (!$('#lecture')) { z.innerHTML = `<div id="lecture"><div class="laine" aria-hidden="true"><i></i></div><p id="lecture-txt"></p><p class="doux">${t('Votre relevé reste sur votre appareil.', 'Your statement stays on your device.')}</p></div>`; cacherReste(true); z.scrollIntoView({ block: 'nearest' }); }
  $('#lecture-txt').textContent = m;
  await new Promise((g) => { requestAnimationFrame(() => setTimeout(g, 60)); });
};
/** The lines of a PDF, its letters recognised by their shape when it holds no text. → { lignes, formes } or { erreur, structure }. */
async function ouvrirPdf(f, z, dire) {
  let lu;
  try { lu = f.size > 30e6 ? { erreur: 'echec' } : await lireTextePdf(new Uint8Array(await f.arrayBuffer())); } catch { lu = { erreur: 'echec' }; }
  if (lu.erreur === 'sans-texte' && lu.dessins?.length > 20 && z.isConnected) { // letters drawn as shapes
    await dire(t('Nous reconnaissons les chiffres, un par un…', 'We are recognising the digits, one by one…'));
    try { const l = FORMES.lire(lu.dessins, modeles ??= FORMES.modelesEcran()); if (l.length) lu = { lignes: l, formes: true }; } catch { /* stays "no text" */ }
  }
  return lu;
}
/** Reads the slips, one after the other. A year read twice with two amounts is for the person to settle. */
async function lireReleves2(fichiers, ouverts = new Map()) {
  const z = $('#etat'), cette = ++lecture, dire = annonceur(z), r = { lus: [], flous: [], refus: [], apres: [], forme: '' }, vus = new Map(), debut = Date.now();
  for (const [i, f] of fichiers.entries()) {
    await dire(fichiers.length > 1 ? t(`Nous lisons vos relevés d’impôt : ${i + 1} de ${fichiers.length}…`, `We are reading your tax slips: ${i + 1} of ${fichiers.length}…`) : t('Nous lisons votre relevé d’impôt…', 'We are reading your tax slip…'));
    const lu = ouverts.get(f) ?? await ouvrirPdf(f, z, dire), x = lu.erreur ? null : lireReleve2(lu.lignes, new Date().getFullYear());
    if (!z.isConnected || cette !== lecture) return;
    const refus = (raison) => { r.refus.push({ nom: f.name, raison }); r.forme ||= lu.structure ?? masquer(lu.lignes ?? []); };
    if (lu.erreur) refus(lu.erreur); else if (x.autre) refus('autre'); else if (!x.annees.length || (!x.releve2 && !x.annees.some((a) => a.montant))) refus(x.releve2 ? 'vide' : 'pas-r2');
    else for (const a of x.annees) {
      if (!a.montant) r.forme ||= masquer(lu.lignes);
      if (a.year > FIN) { if (!r.apres.includes(a.year)) r.apres.push(a.year); continue; }
      if (!vus.has(a.year)) vus.set(a.year, new Set());
      vus.get(a.year).add(a.montant ?? 'flou');
    }
  }
  await new Promise((g) => { setTimeout(g, Math.max(0, 900 - (Date.now() - debut))); });
  if (!z.isConnected || cette !== lecture) return;
  for (const [y, s] of vus) { const m = [...s].filter((v) => v !== 'flou'); if (m.length === 1) { recues[y] = m[0]; r.lus.push(y); } else { r.flous.push(y); if (m.length) delete recues[y]; } }
  for (const k of ['lus', 'flous', 'apres']) r[k].sort();
  lus2 = r;
  if (rente) prestations = recuesDe(rente.debut, rente.montant);
  viser = 'rente2'; rendre();
  return true;
}
async function lirePdf(f, dejaLu = null) {
  const z = $('#etat'), cette = ++lecture, dire = annonceur(z), debut = Date.now();
  if (!dejaLu) await dire(t('Nous lisons votre relevé…', 'We are reading your statement…'));
  const lu = dejaLu ?? await ouvrirPdf(f, z, dire);
  if (z.isConnected && cette === lecture) { await dire(t('Nous cherchons vos années…', 'We are looking for your years…')); await new Promise((g) => { setTimeout(g, Math.max(0, 900 - (Date.now() - debut))); }); } // long enough to be seen
  if (!z.isConnected || cette !== lecture) return;
  z.innerHTML = ''; cacherReste(false);
  const demander = (html) => { z.innerHTML = html; cacherReste(true); }; // a question takes the place of the usual buttons
  const rate = (pourquoi, plans) => {
    const aider = t('Nous aider à corriger', 'Help us fix this');
    demander(`<p><b>${t('Ce relevé n’a pas pu être lu.', 'This statement could not be read.')}</b> ${pourquoi}</p>${actions(B('main', t('Entrer les montants à la main', 'Enter the amounts by hand')), B('autre-pdf', t('Choisir un autre PDF', 'Choose another PDF'), true), L('forme', aider))}`);
    bouton('autre-pdf', () => { rendre(); $('#pdf').click(); });
    bouton('forme', () => ouvrir(aider, `<p>${lu.structure ? S.entrer.structureTxt : S.entrer.formeTxt}</p><pre>${esc(lu.structure ?? masquer(lu.lignes ?? []))}</pre>`));
    bouton('main', () => saisir(plans));
  };
  if (lu.erreur) { rate(lu.erreur === 'sans-texte' ? t('C’est peut-être une image.', 'It may be an image.') : S.entrer.pdfErr[lu.erreur] ?? ''); return; }
  const suite = (k, oui = false) => {
    if (!oui && dossiers[k]?.confirme) {
      demander(`<p><b>${t(`Un relevé du ${nomRegime(k)} est déjà entré.`, `A ${nomRegime(k)} statement is already entered.`)}</b> ${t('Celui-ci est-il pour la même personne ?', 'Is this one for the same person?')}</p>${actions(B('meme', t('Oui, il remplace l’autre', 'Yes, it replaces the other one'), true), B('autre-p', t('Non, pour une autre personne', 'No, for another person'), true))}`);
      bouton('meme', () => suite(k, true));
      bouton('autre-p', () => quitter(() => { mettre(null); ouvert = null; suite(k, true); }));
      return;
    }
    if (k === 'ccq') { z.innerHTML = `<p>${t('C’est un relevé de la construction. L’outil ne calcule pas encore ce régime.', 'This is a construction statement. The tool does not calculate this plan yet.')}</p>`; return; }
    if (k === 'rrq') {
      const r = lireReleve(lu.lignes, DERNIERE), rrq = r.annees.filter((x) => !x.rpc);
      if (!rrq.length) { rate(t('Aucun revenu par année n’a été reconnu.', 'No yearly earnings were recognised.'), ['rrq']); return; }
      const info = { pdf: true, formes: !!lu.formes, ecartees: r.ecartees, doublons: r.doublons, notees: r.notees, rpc: r.annees.length - rrq.length, totaux: r.totaux };
      if (r.colonnes > 1) { prendre([], {}); colonnes = { k, rangs: rrq, noms: Array(r.colonnes).fill(''), info }; } else prendre(rrq.map((x) => ({ year: x.year, earnings: x.montants[0] ?? null })), info);
      naissance = decennieDe(anneeNaissance(lu.lignes)) ?? naissance; // only the decade is kept
      const numero = numeroClient(lu.lignes); // read here, turned into a code here, never kept
      if (numero) cleDe(numero).then((c) => { code = { cle: c, source: 'client' }; retenir(); }).catch(() => {});
    } else {
      const r = lirePublic(lu.lignes, DERNIERE), info = { pdf: true, formes: !!lu.formes, doublons: r.doublons, ecartees: r.ecartees };
      if (!r.annees.length) { rate(t('Aucune cotisation par année n’a été reconnue.', 'No yearly contributions were recognised.'), [k]); return; }
      if (r.cotisation < 0) { prendre([], {}, k); colonnes = { k, rangs: r.annees, noms: r.colonnes, info }; } else prendre(r.annees.map((x) => ({ year: x.year, earnings: x.montants[r.cotisation] })), info, k);
    }
    viser = 'verif'; if (location.hash === '#1') rendre(); else location.hash = '#1';
  };
  if (lu.lignes.some((l) => l.cellules.some((c) => c.t.includes('monbasdelaine.org')))) { rate(t('C’est un rapport de Mon bas de laine, pas un relevé officiel.', 'This is a report from Mon bas de laine, not an official statement.')); return; }
  const k = regimeDe(lu.lignes);
  if (k) { suite(k); return; }
  if (!lireReleve(lu.lignes, DERNIERE).annees.length && !lirePublic(lu.lignes, DERNIERE).annees.length) { rate(t('Aucun montant par année n’a été reconnu.', 'No yearly amounts were recognised.')); return; }
  demander(`<p><b>${t('Quel relevé est-ce ?', 'Which statement is this?')}</b></p>${actions(...REGIMES.map((p) => `<button class="btn sec" data-est="${p}">${nomRegime(p)}</button>`))}`);
  $$('[data-est]').forEach((b) => { b.onclick = () => suite(b.dataset.est); });
}
/** Takes the years found, adds the years between that have none, and sets apart the ones to check first. */
function prendre(l, info, p = 'rrq') {
  prendrePlan(p);
  const par = new Map(l.map((x) => [x.year, x.earnings])), ans = [...par.keys(), ...(info.ecartees ?? [])], de = Math.min(...ans);
  D.lignes = ans.length ? Array.from({ length: Math.max(...ans) - de + 1 }, (_, i) => ({ year: de + i, earnings: par.get(de + i) ?? null })) : [];
  const d = new Set(p === 'rrq' ? douteux(bonnes(), DONNEES.rates) : []), raison = {};
  for (const x of D.lignes) {
    const m = info.ecartees?.includes(x.year) ? 'ecartee' : info.doublons?.includes(x.year) ? 'doublon' : par.has(x.year) && x.earnings === null ? 'incertain' : d.has(x.year) ? 'loin' : '';
    if (m) raison[x.year] = m;
  }
  D.avis = { ...info, raison }; D.confirme = false; colonnes = null;
  if (p === 'rrq') { rente = null; prestations = []; if (!Object.keys(recues).length) recoit = lus2 = null; } // slips loaded with the statement stay
}
// ---------- 2. check ----------
const pourquoi = (r) => ({
  ecartee: t('Vue dans le relevé, mais pas comprise.', 'Seen in the statement, but not understood.'), doublon: t('Plusieurs lignes pour cette année : additionnez-les au besoin.', 'Several lines for this year: add them up if needed.'),
  incertain: t('Montant incertain : entrez-le.', 'Uncertain amount: enter it.'), loin: t('Loin des autres années, ou au-dessus du maximum.', 'Far from the other years, or above the maximum.'),
}[r]);
function pageVerifier(z) {
  if (colonnes) {
    const { k, rangs: lignes, noms, info } = colonnes;
    z.innerHTML = `<p>${noms.length > 1 ? t('Votre relevé montre plusieurs montants par année.', 'Your statement shows several amounts per year.') : t('Voici les montants trouvés.', 'Here are the amounts found.')} ${k === 'rrq' ? t('Lequel est votre revenu de travail au RRQ ?', 'Which one is your work earnings under the QPP?') : t(`Lequel est ce que vous avez cotisé au ${nomRegime(k)} ?`, `Which one is what you contributed to the ${nomRegime(k)}?`)}</p><div class="actions">${noms.map((n, i) => `<button class="btn sec" data-col="${i}">${n ? `${esc(n)}<br>` : ''}${lignes.slice(0, 2).map((x) => `${x.year}${t(' :', ':')} ${x.montants[i] == null ? t('vide', 'empty') : argent(x.montants[i])}`).join('<br>')}</button>`).join('')}${L('aucun', t('Aucun : entrer à la main', 'None: enter by hand'))}</div>`;
    $$('[data-col]').forEach((b) => { b.onclick = () => { prendre(lignes.map((x) => ({ year: x.year, earnings: x.montants[+b.dataset.col] ?? null })), info, k); viser = 'verif'; rendre(); }; });
    bouton('aucun', () => saisir([k]));
    return;
  }
  const a = D.avis, r = plan === 'rrq', trouve = bonnes().length, vues = D.lignes.filter((x) => a.raison[x.year]), autres = D.lignes.filter((x) => !a.raison[x.year]), plusAn = t('Ajouter une année', 'Add a year');
  const champ = (x) => `<label class="an"><span>${x.year}</span><input type="text" inputmode="decimal" autocomplete="off" data-an="${x.year}" aria-label="${r ? t('Revenu de', 'Earnings of') : t('Cotisation de', 'Contribution of')} ${x.year}" placeholder="${t('aucun', 'none')}" value="${x.earnings === null ? '' : argent(x.earnings)}"></label>`;
  z.innerHTML = `<h3>${t(`À vérifier : vos cotisations au ${nomRegime(plan)}`, `To check: your contributions to the ${nomRegime(plan)}`)}</h3><p>${trouve ? `${trouve === 1 ? t('1 année trouvée', '1 year found') : t(`${trouve} années trouvées`, `${trouve} years found`)}. ${t('Comparez avec votre relevé. Chaque montant peut être modifié : touchez-le pour le corriger.', 'Compare with your statement. Every amount can be changed: touch it to correct it.')}` : `${r ? t('Entrez le revenu inscrit pour chaque année.', 'Enter the earnings recorded for each year.') : t('Entrez ce que vous avez cotisé pour chaque année.', 'Enter what you contributed for each year.')} ${t('Laissez vide si vous n’avez pas cotisé.', 'Leave empty if you did not contribute.')}`}</p>
    ${vues.length ? `<h4>${t('À vérifier d’abord', 'To check first')}</h4><div class="doutes">${vues.map((x) => `${champ(x)}<p class="doux">${pourquoi(a.raison[x.year])}</p>`).join('')}</div><h4>${t('Les autres années', 'The other years')}</h4>` : ''}
    <div class="annees">${autres.map(champ).join('')}<button type="button" class="an plus-an" id="plus-an"><span aria-hidden="true">+</span> ${plusAn}</button></div><p id="concorde" class="doux" role="status"></p>
    ${finVerif('exact', 'pdf', t('Charger un autre relevé (PDF)', 'Load another statement (PDF)'), true, 'recommencer1')}`;
  const total = () => {
    // a line that only mentions contributions may be something else: it can confirm, but only a line named as a total can warn
    // more than one employee share is normal for self-employed years (both shares paid) and for work outside Québec; less is not
    const essais = (a.totaux ?? []).map((x) => ({ ...x, m: rapprocher(x.montant, bonnes(), DONNEES.rates) })).filter((x) => x.m.length);
    const juste = essais.some((x) => Math.abs(x.m[0].ecart) <= 2), dit = essais.find((x) => x.fort), part1 = dit?.m.find((x) => x.cle === 'baseSupp').somme;
    $('#concorde').textContent = juste ? t('Le total des cotisations inscrit sur votre relevé confirme ces montants.', 'The total contributions on your statement confirm these amounts.') : !dit ? ''
      : `${t(`Votre relevé indique ${argent(dit.montant)} de cotisations en tout.`, `Your statement shows ${argent(dit.montant)} in contributions in all.`)} ${dit.montant > part1 ? t(`Pour une personne salariée au Québec, nous en calculons ${argent(part1)}. C’est normal si vous avez travaillé à votre compte, ou ailleurs au Canada. Sinon, une année manque peut-être.`, `For an employee in Québec, we calculate ${argent(part1)}. This is normal if you were self-employed, or worked elsewhere in Canada. If not, a year may be missing.`)
        : t(`Avec les revenus ci-dessus, nous en calculons ${argent(part1)}. Un montant est peut-être mal lu : comparez chaque année avec votre relevé. Si tout est pareil, continuez.`, `With the earnings above, we calculate ${argent(part1)}. An amount may have been read wrongly: compare each year with your statement. If everything is the same, continue.`)}`;
    $('#exact').disabled = !bonnes().length;
  };
  $$('[data-an]').forEach((i) => {
    const x = D.lignes.find((l) => l.year === +i.dataset.an);
    i.onfocus = () => { i.value = x.earnings ?? ''; i.select(); };
    i.onblur = () => {
      const rien = i.value.trim() === '', v = rien ? null : nombre(i.value);
      if ((rien || v !== null) && v !== x.earnings) { x.earnings = v; D.confirme = false; if (D.avis.pdf) D.avis.corrige = true; marquer(); }
      i.value = x.earnings === null ? '' : argent(x.earnings);
      total();
    };
    i.oninput = () => { if (nombre(i.value) !== null) $('#exact').disabled = false; }; // same as part 2
    i.onkeydown = (e) => { if (e.key === 'Enter') { const l = $$('[data-an]'); (l[l.indexOf(i) + 1] ?? $('#exact')).focus(); } };
  });
  bouton('plus-an', () => {
    ouvrir(plusAn, `<p><label for="n-an">${t('Année', 'Year')}</label><input type="number" id="n-an" min="1966" max="${DERNIERE}"></p><p><label for="n-m">${r ? t('Revenu de travail de l’année ($)', 'Work earnings for the year ($)') : t('Cotisation de l’année ($)', 'Contribution for the year ($)')}</label><input type="text" id="n-m" inputmode="decimal" autocomplete="off"></p><p id="n-msg" role="status"></p>${actions(B('n-ok', t('Ajouter', 'Add')))}`);
    bouton('n-ok', () => {
      const y = +$('#n-an').value, brut = $('#n-m').value.trim(), v = brut === '' ? null : nombre(brut);
      if (!(Number.isInteger(y) && y >= 1966 && y <= DERNIERE) || D.lignes.some((x) => x.year === y)) { $('#n-msg').textContent = S.entrer.pdfAjoutMal; return; }
      if (brut !== '' && v === null) { $('#n-msg').textContent = t('Ce montant n’est pas un nombre.', 'This amount is not a number.'); return; }
      D.lignes.push({ year: y, earnings: v }); D.confirme = false; if (D.avis.pdf) D.avis.corrige = true; D.lignes.sort((p, q) => p.year - q.year);
      dialogue.close(); viser = 'verif'; rendre(); $(`[data-an="${y}"]`)?.focus();
    });
  });
  bouton('exact', () => {
    const change = !D.confirme;
    D.confirme = true;
    if (change && plan === 'rrq' && rente?.estime) { rente = null; prestations = []; } // the estimate came from the earnings: to confirm again
    revoir = null; viser = 'verif'; rendre(); // the statements again: the pension part is there; Continuer then leads on
  });
  $('#recommencer1').onclick = (x) => { x.preventDefault(); prendre([], {}, plan); revoir = null; viser = 'verif'; rendre(); };
  total();
}

/** What the last loading gave, in words. */
function ditLus2() {
  if (!lus2) return '';
  const { lus, flous, refus, apres, forme } = lus2, POURQUOI = {
    'pas-pdf': t('ce fichier n’est pas un PDF', 'this file is not a PDF'), protege: t('il est protégé. Ouvrez-le, imprimez-le en PDF, puis chargez cette copie', 'it is protected. Open it, print it to PDF, then load that copy'), 'sans-texte': t('c’est peut-être une image', 'it may be an image'),
    autre: t('il ne vient pas du RRQ, mais d’un autre régime', 'it does not come from the QPP, but from another plan'), vide: t('aucune année n’a été trouvée', 'no year was found'), 'pas-r2': t('ce n’est pas un relevé d’impôt', 'it is not a tax slip'),
  };
  return `<div id="lus2">${lus.length ? `<p><b>${lus.length === 1 ? t('1 relevé d’impôt lu :', '1 tax slip read:') : t(`${lus.length} relevés d’impôt lus :`, `${lus.length} tax slips read:`)}</b> ${lus.join(', ')}.</p>` : ''}${flous.length ? `<p><b>${t('À entrer vous-même :', 'To enter yourself:')}</b> ${flous.join(', ')}. ${t('Le montant C-4a n’est pas clair dans le fichier.', 'The C-4a amount is not clear in the file.')}</p>` : ''}${apres.length ? `<p>${t(`Pas gardé : ${apres.join(', ')}. Le calcul s’arrête à la fin de ${FIN}.`, `Not kept: ${apres.join(', ')}. The calculation stops at the end of ${FIN}.`)}</p>` : ''}${refus.map((x) => `<p><b>${t('Pas lu :', 'Not read:')}</b> ${esc(x.nom)}${t(' :', ':')} ${POURQUOI[x.raison] ?? t('il n’a pas pu être ouvert', 'it could not be opened')}.</p>`).join('')}${forme ? `<p><button class="lien" id="forme2">${t('Nous aider à corriger', 'Help us fix this')}</button></p>` : ''}</div>`;
}
/**
 * The pension, from the table of years only: it starts with the first year entered; its amount a month today is a twelfth of the last year, raised each
 * January since. A year missing in between keeps our estimate. → the rente object the report uses, or null when no year has an amount.
 */
function renteDuTableau() {
  const ys = Object.keys(recues).map(Number).filter((y) => y <= FIN && recues[y] > 0).sort((a, b) => a - b);
  if (!ys.length) return null;
  const cetAn = new Date().getFullYear(), der = ys.at(-1);
  const montant = Math.round(Array.from({ length: cetAn - der }, (_, i) => der + 1 + i).reduce((x, y) => x * (1 + (indexationDe(y, DONNEES.indexation, DONNEES.cpi) ?? 0) / 100), recues[der] / 12));
  return { debut: `${ys[0]}-01`, age: null, montant, estime: false, tableau: true };
}
/** Part 2 of step 1, the pension, built like part 1: empty, to check, or done. The table of years is the only way to give the pension. */
let plageR = null; // [first, last] years asked when the amounts are typed by hand, so the table has a line for each
function partieRente(z) {
  if (recoit !== 'oui') {
    z.innerHTML = partieVide({ id: 'pdf-r', bouton: t('Charger mes relevés 2 de Retraite Québec (PDF)', 'Load my RL-2 slips from Retraite Québec (PDF)'), multiple: true, main: 'r-sans' });
    if (lus2) { z.insertAdjacentHTML('afterbegin', ditLus2()); if (lus2.forme && $('#forme2')) bouton('forme2', () => ouvrir(t('Nous aider à corriger', 'Help us fix this'), `<p>${/^logiciel/.test(lus2.forme) ? S.entrer.structureTxt : S.entrer.formeTxt}</p><pre>${esc(lus2.forme)}</pre>`)); } // files refused: said, even with nothing kept
    $('#r-sans').onclick = (x) => { x.preventDefault(); saisirRente(); };
    return;
  }
  if (rente && !revoirR) {
    const l = anneesRecues(), somme = l.reduce((a, x) => a + x.amount, 0);
    z.innerHTML = `<p class="etat">✓ ${t('Vérifié', 'Checked')} : ${t(`rente reçue de ${periode(l.map((x) => x.year))}, environ ${argent(somme)} en tout.`, `pension received from ${periode(l.map((x) => x.year))}, about ${argent(somme)} in all.`)} <a href="#1" id="r-revoir">${t('Revoir', 'Review')}</a></p>`;
    $('#r-revoir').onclick = (x) => { x.preventDefault(); revoirR = true; viser = 'rente2'; rendre(); };
    return;
  }
  // to check: every year from the first one to the last calculated, the missing ones in grey
  const ansLus = Object.keys(recues).map(Number), r0 = renteDuTableau(), est = new Map(r0 ? estimeesDe(r0.debut, r0.montant).map((x) => [x.year, x.amount]) : []);
  const de = Math.min(...[r0 ? +r0.debut.slice(0, 4) : Infinity, plageR?.[0] ?? Infinity]), a = plageR?.[1] ?? FIN;
  const ans = [...new Set([...(de <= FIN ? Array.from({ length: Math.max(a, r0 ? FIN : a) - de + 1 }, (_, i) => de + i) : []), ...ansLus, ...(lus2?.flous ?? [])])].filter((y) => y <= FIN).sort((x, y) => x - y);
  z.innerHTML = `<h3>${t('À vérifier : votre rente du RRQ', 'To check: your QPP pension')}</h3>${ditLus2()}
    <p>${t('Le montant reçu chaque année, avant impôt : la case C-4a de vos relevés d’impôt. Chaque montant peut être modifié : touchez-le pour le corriger. En gris : notre estimation, pour une année sans montant.', 'The amount received each year, before tax: box C-4a of your tax slips. Every amount can be changed: touch it to correct it. In grey: our estimate, for a year with no amount.')}</p>
    <div class="annees">${ans.map((y) => `<label class="an"><span>${y}</span><input type="text" inputmode="decimal" autocomplete="off" data-recue="${y}" aria-label="${t('Montant C-4a de', 'C-4a amount of')} ${y}" placeholder="${est.has(y) ? argent(est.get(y)) : t('à entrer', 'to enter')}" value="${y in recues ? argent(recues[y]) : ''}"></label>`).join('')}<button type="button" class="an plus-an" id="plus-r"><span aria-hidden="true">+</span> ${t('Ajouter une année', 'Add a year')}</button></div>
    ${finVerif('r-ok', 'pdf-r', t('Charger d’autres relevés 2 de Retraite Québec (PDF)', 'Load more RL-2 slips from Retraite Québec (PDF)'), true, 'r-non')}<p id="c-msg" role="status"></p><p id="r-msg" role="status"></p>`; // the notes under the button: one that appears when a box is left never moves the button under the click
  $('#r-non').onclick = (x) => { x.preventDefault(); recoit = null; rente = lus2 = plageR = null; recues = {}; prestations = []; revoirR = false; viser = 'rente2'; rendre(); };
  if (lus2?.forme && $('#forme2')) bouton('forme2', () => ouvrir(t('Nous aider à corriger', 'Help us fix this'), `<p>${/^logiciel/.test(lus2.forme) ? S.entrer.structureTxt : S.entrer.formeTxt}</p><pre>${esc(lus2.forme)}</pre>`));
  bouton('plus-r', ajouterRecue);
  $$('[data-recue]').forEach((i) => {
    const y = +i.dataset.recue;
    i.onfocus = () => { i.value = recues[y] ?? ''; i.select(); };
    i.onblur = () => {
      const rien = i.value.trim() === '', v = rien ? null : nombre(i.value), bon = v !== null && v < MAX_RECUE;
      if (rien) delete recues[y]; else if (bon) recues[y] = v;
      i.value = y in recues ? argent(recues[y]) : '';
      const autres = Object.entries(recues).filter(([k]) => +k !== y).map(([, x]) => x).sort((p, q) => p - q), med = autres[autres.length >> 1]; // a month typed for a year: far below the others
      $('#c-msg').textContent = !rien && !bon ? t(`Le montant entré pour ${y} n’est pas possible. Il n’a pas été gardé.`, `The amount entered for ${y} is not possible. It was not kept.`)
        : bon && med && v < med / 4 ? t(`${y} : ${argent(v)}, loin des autres années. Est-ce bien le total de l’année, et non d’un seul mois ? Si oui, continuez.`, `${y}: ${argent(v)}, far from the other years. Is it really the total for the year, and not for one month? If so, continue.`) : '';
      marquer(); $('#r-ok').disabled = !renteDuTableau();
    };
    i.oninput = () => { const v = nombre(i.value); if (v > 0 && v < MAX_RECUE) $('#r-ok').disabled = false; }; // on as soon as a number is typed: a click on it then works
    i.onkeydown = (k) => { if (k.key === 'Enter') { const s = $$('[data-recue]'); (s[s.indexOf(i) + 1] ?? $('#r-ok')).focus(); } };
  });
  $('#r-ok').disabled = !renteDuTableau();
  bouton('r-ok', () => {
    const r = renteDuTableau();
    if (!r) { $('#r-msg').textContent = t('Entrez au moins une année avec son montant, ou chargez vos relevés d’impôt.', 'Enter at least one year with its amount, or load your tax slips.'); return; }
    rente = r; prestations = recuesDe(r.debut, r.montant); revoirR = false; lus2 = plageR = null;
    viser = 'rente2'; rendre();
  });
}
/** Typing the pension by hand, like the contributions: the first and the last year, then one line per year in the table. */
function saisirRente() {
  ouvrir(t('Entrer les montants à la main', 'Enter the amounts by hand'), `<p>${t('Les années où vous avez reçu votre rente du RRQ.', 'The years you received your QPP pension.')}</p><div class="deux"><p><label for="de-r">${t('Première année', 'First year')}</label><input type="number" id="de-r" min="1967" max="${FIN}"></p><p><label for="a-r">${t('Dernière année', 'Last year')}</label><input type="number" id="a-r" min="1967" max="${FIN}" value="${FIN}"></p></div><p id="msg-r" role="status"></p>${actions(B('creer-r', t('Continuer', 'Continue')))}`);
  bouton('creer-r', () => {
    const d = +$('#de-r').value, a = +$('#a-r').value;
    if (!(d >= 1967 && a >= d && a <= FIN)) { $('#msg-r').textContent = t(`Entrez deux années, de 1967 à ${FIN}.`, `Enter two years, from 1967 to ${FIN}.`); return; }
    recoit = 'oui'; plageR = [d, a]; revoirR = true;
    dialogue.close(); viser = 'rente2'; rendre();
  });
}
/** "Comment les obtenir" for the tax slips, the same kind of page as for the statement. */
function pageAideRente() {
  corps.innerHTML = `<p>${t('Retraite Québec fait un relevé d’impôt par année pour votre rente (relevé 2). Le montant reçu dans l’année est à la case C-4a.', 'Retraite Québec makes one tax slip per year for your pension (RL-2). The amount received in the year is in box C-4a.')}</p>
    <ol class="etapes-releve"><li>${t(`Allez sur ${externe(MON_DOSSIER, 'le site de Retraite Québec')} et connectez-vous à <b>Mon dossier</b>.`, `Go to ${externe(MON_DOSSIER, 'the Retraite Québec site')} and sign in to <b>Mon dossier</b>.`)}</li><li>${t('En haut de la page, cliquez sur <b>Mes documents</b>.', 'At the top of the page, click <b>Mes documents</b> (My documents).')}</li><li>${t('À gauche, choisissez <b>Documents reçus</b> : les documents sont classés par année.', 'On the left, choose <b>Documents reçus</b> (Documents received): they are listed by year.')}</li><li>${t('Pour chaque année, cliquez sur <b>Relevé d’impôt original ou anticipé</b> (Régime de rentes du Québec). Enregistrez le PDF sur votre appareil.', 'For each year, click <b>Relevé d’impôt original ou anticipé</b> (Régime de rentes du Québec). Save the PDF on your device.')}</li><li>${t('Revenez ici et chargez-les tous à la fois. Les fichiers ne quittent pas votre appareil.', 'Come back here and load them all at once. The files do not leave your device.')}</li></ol>
    <p>${t(`Une année manque ? Retraite Québec envoie par la poste des copies des quatre années précédentes : ${externe(RELEVE2, 'relevés d’impôt et duplicatas')}. Sur papier ? Dans « Mes relevés », entrez les montants à la main.`, `A year is missing? Retraite Québec mails copies of the four previous years: ${externe(RELEVE2, 'tax slips and duplicates')}. On paper? In “My statements”, enter the amounts by hand.`)}</p>
    ${actions(A('#1', t('Revenir à mes relevés', 'Back to my statements')))}`;
}
/** The + of the slips table: the year and its amount, like the + of the contributions. */
function ajouterRecue() {
  ouvrir(t('Ajouter une année', 'Add a year'), `<p><label for="n-an2">${t('Année', 'Year')}</label><input type="number" id="n-an2" min="1967" max="${FIN}"></p><p><label for="n-m2">${t('Montant C-4a de l’année, avant impôt ($)', 'C-4a amount for the year, before tax ($)')}</label><input type="text" id="n-m2" inputmode="decimal" autocomplete="off"></p><p id="n-msg2" role="status"></p>
    ${actions(B('n-ok2', t('Ajouter', 'Add')))}`);
  bouton('n-ok2', () => {
    const y = +$('#n-an2').value, v = nombre($('#n-m2').value);
    if (!(Number.isInteger(y) && y >= 1967 && y <= FIN) || !(v > 0 && v < MAX_RECUE)) { $('#n-msg2').textContent = t(`Entrez une année de 1967 à ${FIN} et son montant.`, `Enter a year from 1967 to ${FIN} and its amount.`); return; }
    recues[y] = v; recoit = 'oui'; revoirR = true;
    if (rente) prestations = recuesDe(rente.debut, rente.montant);
    dialogue.close(); viser = 'rente2'; rendre();
  });
}

// ---------- 3. result ----------
/**
 * Pension started, and the value still went up: said in one sentence, only when the returns alone did it. Contributions paid since the start are taken
 * off before comparing, and said when there are some. '' otherwise.
 */
function monteeMalgre(x, total) {
  const l = compteAnnuel('rrq', x, true).filter((y) => y.compte), debut = +rente.debut.slice(0, 4), avant = l.find((y) => y.an === debut - 1), fin = l.at(-1);
  if (!avant || fin.an < debut || !(total > 0)) return '';
  const depuis = x.rows.filter((y) => y.year >= debut && y.year <= x.end && y.value > 0).reduce((a, y) => a + y.value, 0);
  if (fin.cumul - depuis <= avant.cumul) return '';
  const tous = anneesRecues().every((y) => y.lu), [r, a, f] = [total, avant.cumul, fin.cumul].map(argent);
  return t(`Depuis le début de votre rente en ${debut}, vous avez reçu ${tous ? '' : 'environ '}${r}. Pendant cette période, la valeur de vos cotisations est passée de ${a} à la fin de ${avant.an} à ${f} à la fin de ${fin.an}${depuis > 0 ? ', cotisations versées depuis comprises' : ''}.`,
    `Since your pension started in ${debut}, you have received ${tous ? '' : 'about '}${r}. During this period, the value of your contributions went from ${a} at the end of ${avant.an} to ${f} at the end of ${fin.an}${depuis > 0 ? ', including contributions paid since then' : ''}.`);
}
function resumes() {
  const b = S.bas, rrq = dossiers.rrq.confirme, { r, annees } = calcul();
  const manques = rrq ? [r.base.uncounted + r.supp.uncounted > 0 ? b.nonCompte(argent(r.base.uncounted + r.supp.uncounted)) : '', r.missing.length ? b.ignorees(r.missing.length) : '', r.years.some((y) => y.row.mga2 && y.earnings === y.row.mga) ? b.deuxieme : ''].filter(Boolean) : [];
  return confirmes().map((k) => {
    const c = k === 'rrq', R = RET[c ? 'base' : k], sup = c && r.supp.counted > 0 ? r.supp : null, x = c ? { value: r.base.value + (sup?.value ?? 0), counted: r.base.counted + (sup?.counted ?? 0), end: r.base.end, annees, rows: r.base.rows, supp: sup } : calculAutre(k);
    // pension started: what is left once the pensions received, and what they would have earned, are taken off
    const net = c && rente ? bilan(x.value, prestations, R, x.end) : null, reste = net ? net.solde : x.value, fin = t(`à la fin de ${x.end}`, `at the end of ${x.end}`), moins = (v) => `−\u00a0${argent(v)}`;
    const notes = c ? [...(net && prestations.some((y) => y.lu) ? [origineRecues()] : []), ...manques] : [t('Votre part seulement : nous n’avons pas de chiffre fiable pour celle de l’employeur.', 'Your share only: we have no reliable figure for the employer’s.'), ...(x.uncounted > 0 ? [t(`${argent(x.uncounted)} de cotisations ne sont pas comptés : nous avons les rendements du ${nomRegime(k)} de ${x.debut} à ${x.end} seulement.`, `${argent(x.uncounted)} of contributions are not counted: we have the ${nomRegime(k)} returns from ${x.debut} to ${x.end} only.`)] : [])];
    if (!x.annees.length) return { k, x: { ...x, net: false }, vide: true, phrase: t('Aucune de ces années ne peut être calculée.', 'None of these years can be calculated.'), notes };
    const p = periode(x.annees);
    return { k, x: { ...x, net: !!net }, notes, depasse: reste < 0, montee: net ? monteeMalgre(x, net.recu) : '', valeur: argent(Math.max(0, reste)),
      phrase: net ? t('De vos cotisations et de celles de l’employeur, après les rentes reçues, il reste :', 'Of your contributions and those of the employer, after the pensions received, there remains:')
        : c ? t(`Vos cotisations et celles de l’employeur, de ${p}, valent :`, `Your contributions and those of the employer, from ${p}, are worth:`) : t(`Vos cotisations, de ${p}, valent :`, `Your contributions, from ${p}, are worth:`),
      lignes: [{ c: [x.supp ? t(`Cotisé, dont ${argent(x.supp.counted)} au régime supplémentaire`, `Contributed, of which ${argent(x.supp.counted)} to the additional plan`) : t('Cotisé', 'Contributed'), argent(x.counted)], puce: '#B3202E' }, { c: [x.supp ? t('Gains dus à la performance des deux fonds', 'Gains from the performance of both funds') : t('Gains dus à la performance du fonds', 'Gains from the fund’s performance'), argent(x.value - x.counted)], puce: '#2B5BA8' }, { c: [t(`Valeur totale, ${fin}`, `Total value, ${fin}`), argent(x.value)], fort: true },
        ...(net ? [{ c: [t('Rentes reçues', 'Pensions received'), moins(net.recu)] }, { c: [t('Rendements en moins depuis ces versements', 'Returns lost since these payments'), moins(x.value - net.recu - net.solde)] }, { c: [t(`Reste, ${fin}`, `Remaining, ${fin}`), argent(reste)], fort: true }] : []),
        { c: [x.supp ? t(`Rendement moyen du régime de base par année, ${entre(x.annees[0], x.end)}`, `Average return of the base plan per year, ${entre(x.annees[0], x.end)}`) : t(`Rendement moyen par année, ${entre(x.annees[0], x.end)}`, `Average return per year, ${entre(x.annees[0], x.end)}`), pct(rendementMoyen(R, x.annees[0], x.end))] }] };
  });
}
const depasse = () => t('Les rentes reçues dépassent déjà la valeur des cotisations.', 'The pensions received already exceed the value of the contributions.');
const pasTotal = () => t('Ces montants ne s’additionnent pas : les régimes et les périodes diffèrent.', 'These amounts do not add up: the plans and the periods differ.');
const formule = () => t('Les régimes du secteur public promettent une rente calculée selon une formule. Ce chiffre ne dit pas ce que vous recevrez.', 'Public sector plans promise a pension calculated by formula. This figure does not say what you will receive.');
const PUCE = (c) => `<i class="puce" style="background:${c}"></i>`;
/** The reports saved in this browser, as one line at the top of "Mon rapport". */
function sauvesEnHaut() {
  const R = rapports();
  if (!R.length) return;
  const nom = (x, i) => (x.nom === ouvert ? `<b aria-current="true">${esc(x.nom)}</b> <span class="doux">(${t('ouvert', 'open')})</span>` : `<button class="lien" data-ouvrir="${i}">${esc(x.nom)}</button>`);
  corps.insertAdjacentHTML('afterbegin', `<p id="sauves">${R.length === 1 ? t('Rapport sauvegardé dans ce navigateur :', 'Report saved in this browser:') : t('Rapports sauvegardés dans ce navigateur :', 'Reports saved in this browser:')} ${R.map(nom).join(' · ')}</p>`);
  $$('[data-ouvrir]').forEach((b) => { b.onclick = () => { const x = R[+b.dataset.ouvrir]; quitter(() => { mettre(x.donnees); ouvert = x.nom; aller(confirmes().length ? '#2' : '#1'); }); }; });
}
function pageResultat() {
  pageResultat0();
  sauvesEnHaut();
}
function pageResultat0() {
  if (!confirmes().length) {
    const e = entres().length;
    corps.innerHTML = `<p>${e ? t('Vos cotisations sont chargées. Vérifiez-les dans « Mes relevés » : le rapport vient ensuite.', 'Your contributions are loaded. Check them in “My statements”: the report comes next.') : t('Rien à calculer encore. Chargez votre relevé de participation dans « Mes relevés », ou entrez à la main les montants de votre relevé sur papier.', 'Nothing to calculate yet. Load your Statement of Participation in “My statements”, or enter by hand the amounts from your paper statement.')}</p>${actions(A('#1', e ? t('Les vérifier', 'Check them') : t('Charger mes relevés', 'Load my statements')), e ? '' : B('main', t('Entrer les montants à la main', 'Enter the amounts by hand'), true), e ? '' : A('#aide', t('Obtenir mon relevé', 'Get my statement'), 'lien'))}`;
    if (!e) bouton('main', () => saisir());
    return;
  }
  if (!pretRente()) { // no value before the pension question is answered
    corps.innerHTML = `<p>${t('Il reste votre rente : vérifiez ses montants dans « Mes relevés », partie 2, puis « C’est exact ».', 'Your pension is left: check its amounts in “My statements”, part 2, then “This is correct”.')}</p>${actions(A('#rente', t('Les vérifier', 'Check them')))}`;
    return;
  }
  const liste = resumes();
  AIDES.clear();
  corps.innerHTML = `${nomDuRapport(' id="nom-rapport"')}${liste.map((q) => `<section data-regime="${q.k}"><h2>${nomRegime(q.k)}${aide(nomRegime(q.k), q.notes)}</h2><p>${q.phrase}</p>${q.vide ? '' : `<p class="valeur"${q.k === 'rrq' ? ' id="valeur"' : ''}>${q.valeur}</p>${q.depasse ? `<p>${depasse()}</p>` : ''}${q.montee ? `<p id="montee">${q.montee}</p>` : ''}${tab(null, q.lignes.map((l) => ({ ...l, c: [(l.puce ? PUCE(l.puce) : '') + l.c[0], l.c[1]] })), `compte-${q.k}`)}`}${q.vide ? '' : annees2(q.k, q.x, q.x.net)}</section>`).join('')}${liste.length > 1 ? `<p class="doux" id="pas-total">${pasTotal()}</p>` : ''}
    ${actions(B('garder', t('Sauvegarder ce rapport', 'Save this report')), A('#3', t('Ajouter votre rapport à la base de données', 'Add your report to the database'), 'sec'), A('#detail', t('Voir le détail du calcul', 'See the calculation in detail'), 'lien'))}`;
  bouton('garder', enregistrer);
  $$('[data-csv]').forEach((a) => { a.onclick = (e) => { e.preventDefault(); const q = liste.find((y) => y.k === a.dataset.csv); donner(new Blob(['\ufeff' + csvDe(q.k, q.x, q.x.net)], { type: 'text/csv;charset=utf-8' }), `mon-bas-de-laine-${q.k}-${aujourdhui()}.csv`); }; });
  brancherAnnees(liste.filter((q) => !q.vide).map((q) => [q.k, q.x]));
  brancherFleches();
}
/** Two ways to keep the report: the PDF, or this browser. */
function enregistrer() {
  ouvrir(t('Sauvegarder ce rapport', 'Save this report'), `<p><b>${t('En PDF :', 'As a PDF:')}</b> ${t('le rapport complet, avec toutes vos données et sans votre nom. Pour l’imprimer, le classer ou le montrer.', 'the full report, with all your data and without your name. To print it, file it or show it.')}</p><p><b>${t('Dans ce navigateur :', 'In this browser:')}</b> ${t('pour le rouvrir ici, le corriger ou le mettre à jour.', 'to open it again here, correct it or update it.')}</p><p id="p-msg" role="status"></p>${actions(B('p-pdf', t('Télécharger le PDF', 'Download the PDF')), B('p-ici', t('Garder dans ce navigateur', 'Keep in this browser'), true))}`);
  bouton('p-pdf', () => {
    const nom = `mon-bas-de-laine-${t('rapport', 'report')}-${aujourdhui()}.pdf`;
    donner(new Blob([enPdf()], { type: 'application/pdf' }), nom);
    $('#p-msg').textContent = t(`PDF enregistré : ${nom}`, `PDF saved: ${nom}`);
  });
  bouton('p-ici', () => garderRapport());
}
/** The whole report, every year and every source, without any name: not even the one given to the report. */
function enPdf() {
  const liste = resumes(), rrq = dossiers.rrq.confirme, { r } = calcul(), blocs = [], origines = liste.map((q) => dossiers[q.k].avis);
  for (const q of liste) {
    blocs.push({ titre: q.k === 'rrq' ? t('RRQ, régime de base', 'QPP, base plan') : nomRegime(q.k) }, { texte: q.phrase });
    if (!q.vide) {
      const R = RET[q.k === 'rrq' ? 'base' : q.k], T2 = rangs(q.k, q.x, q.x.net);
      blocs.push({ valeur: q.valeur }, ...(q.depasse ? [{ texte: depasse() }] : []), ...(q.montee ? [{ texte: q.montee }] : []), { table: { lignes: q.lignes } });
      if (q.k === 'rrq' && rente) blocs.push({ texte: rente.age ? t(`Rente de retraite du RRQ : environ ${argent(rente.montant)} par mois aujourd’hui, avant impôt, reçue depuis ${moisAnnee(rente.debut)}, à partir de ${rente.age} ans${rente.estime ? ' (estimée selon les revenus et la loi)' : ''}.`, `QPP retirement pension: about ${argent(rente.montant)} a month today, before tax, received since ${moisAnnee(rente.debut)}, from age ${rente.age}${rente.estime ? ' (estimated from the earnings and the law)' : ''}.`) : t(`Rente de retraite du RRQ : reçue depuis ${rente.debut.slice(0, 4)}, selon les montants de chaque année ; environ ${argent(rente.montant)} par mois aujourd’hui, avant impôt.`, `QPP retirement pension: received since ${rente.debut.slice(0, 4)}, from the amounts of each year; about ${argent(rente.montant)} a month today, before tax.`) });
      blocs.push({ titre: q.x.net ? t('Ce qui reste, à la fin de chaque année', 'What remains, at the end of each year') : t('La valeur cumulée, à la fin de chaque année', 'The running value, at the end of each year') }, { legende: [['rouge', t('Les cotisations', 'The contributions')], ['bleu', t(`Les rendements${q.x.net ? ', moins les rentes reçues' : ''}`, `The returns${q.x.net ? ', less the pensions received' : ''}`)]] },
        { graphe: { argent, barres: evolutionTout(q.x, R, q.x.net ? prestations : []).map((y) => ({ an: y.year, rouge: Math.min(y.amount, y.value), bleu: Math.max(0, y.value - y.amount) })) } },
        { titre: t('Année par année', 'Year by year') }, { table: { petit: true, tete: T2.tete, larges: T2.tete.map((_, i) => (i ? 1.1 : 0.7)), lignes: T2.lignes } }, ...T2.notes.map((m) => ({ texte: m, doux: true })));
    }
    blocs.push(...q.notes.map((m) => ({ texte: m, doux: true })));
  }
  if (liste.length > 1) blocs.push({ texte: pasTotal() });
  blocs.push({ titre: t('Une estimation, pas un solde', 'An estimate, not a balance') });
  if (rrq) {
    blocs.push({ texte: S.bas.pourquoiTxt }, { table: { tete: ['', t('Cotisé', 'Contributed'), t('Vaut', 'Worth')], larges: [2.2, 1, 1], lignes: [{ c: [t('Votre part', 'Your share'), argent((r.base.counted + r.supp.counted) / 2), argent((r.base.value + r.supp.value) / 2)] }, { c: [t('Part de l’employeur (ou 2e part, à votre compte)', 'Employer’s share (or 2nd share, self-employed)'), argent((r.base.counted + r.supp.counted) / 2), argent((r.base.value + r.supp.value) / 2)] }, { c: [t('En tout', 'In all'), argent(r.base.counted + r.supp.counted), argent(r.base.value + r.supp.value)], fort: true }] } }, { texte: t(`Votre employeur doit payer autant que vous (Loi sur le régime de rentes du Québec, art. 52). À votre compte, vous avez payé les deux parts.${rente ? ' Avant les rentes reçues.' : ''}`, `Your employer must pay as much as you (Act respecting the Québec Pension Plan, s. 52). If you were self-employed, you paid both shares.${rente ? ' Before the pensions received.' : ''}`), doux: true });
    if (r.supp.counted > 0) blocs.push({ texte: t(`Dont le régime supplémentaire, depuis 2019, dans son propre fonds : ${argent(r.supp.counted)} cotisés, qui valent ${argent(r.supp.value)}. Il est compris dans les totaux.`, `Of which the additional plan, since 2019, in its own fund: ${argent(r.supp.counted)} contributed, worth ${argent(r.supp.value)}. It is included in the totals.`), doux: true });
    if (rente) blocs.push({ texte: `${origineRecues()} ${S.recu.limites}`.trim() });
  }
  if (liste.some((q) => q.k !== 'rrq')) blocs.push({ texte: formule() });
  blocs.push({ titre: t('Les sources', 'The sources') });
  if (liste.some((q) => q.k === 'rrq' && !q.vide)) blocs.push({ texte: t('Taux de cotisation de chaque année : Retraite Québec, sur Données Québec', 'Contribution rates of each year: Retraite Québec, on Données Québec'), lien: 'https://www.donneesquebec.ca/recherche/dataset/regime-de-rentes-du-quebec', doux: true }, { texte: t('Part de l’employeur, égale à la vôtre : Loi sur le régime de rentes du Québec, art. 52', 'Employer’s share, equal to yours: Act respecting the Québec Pension Plan, s. 52'), lien: 'https://www.legisquebec.gouv.qc.ca/fr/document/lc/R-9#se:52', doux: true });
  blocs.push({ texte: t('Rendements du fonds, année par année :', 'Returns of the fund, year by year:'), doux: true });
  for (const q of liste.filter((y) => !y.vide)) for (const g of sourcesDe(q.k, q.x.annees[0], q.x.end)) blocs.push({ texte: `${nomRegime(q.k)}, ${entre(g.de, g.a)}${t(' :', ':')} ${g.nom}`, lien: g.url, doux: true });
  const origine = origines.every((a) => a.pdf) ? t(', à partir de mes relevés officiels', ', from my official statements') : origines.some((a) => a.ancien) ? '' : t(', à partir de montants entrés à la main', ', from amounts entered by hand');
  blocs.unshift({ texte: t('Version d’essai. La méthode et les chiffres sont en cours de révision : ils peuvent changer. Les chiffres provisoires sont marqués d’un astérisque (*).', 'Trial version. The method and the figures are under review: they may change. Provisional figures are marked with an asterisk (*).') });
  return pdfRapport({ langue: t('fr-CA', 'en-CA'), titre: t('Ce que valent mes cotisations de retraite', 'What my pension contributions are worth'), sousTitre: t(`Rapport préparé le ${jour(aujourdhui())} sur monbasdelaine.org (version ${VERSION})${origine}.`, `Report prepared on ${jour(aujourdhui())} at monbasdelaine.org (version ${VERSION})${origine}.`), pied: 'monbasdelaine.org', blocs });
}
/**
 * The account, one line a year from the first contribution to the last published return: what came in (a pension received counts as less than nothing),
 * the fund's return that year, what that year's money earned on average each year since, its value now, and the running total at the end of the year.
 * Money earns half of its first year's return, as everywhere else. The values now add up to the last running total.
 */
function compteAnnuel(k, x, net) {
  const R = RET[k === 'rrq' ? 'base' : k], revenus = new Map(dossiers.rrq.lignes.map((l) => [l.year, l.earnings])), lignes = [], RS = RET.supp, srows = x.supp?.rows ?? [];
  let cumul = 0, cumulS = 0; // cumulS: the additional plan's own running value, in its own fund
  for (let an = Math.min(...x.rows.map((y) => y.year)); an <= Math.max(x.end, ...x.rows.map((y) => y.year)); an++) {
    const y = x.rows.find((l) => l.year === an), fonds = R.find((l) => l.year === an)?.pct ?? null, compte = fonds !== null && an <= x.end;
    const verse = y?.amount ?? 0, pris = net && compte ? prestations.filter((p) => p.year === an).reduce((s, p) => s + p.amount, 0) : 0, flux = verse - pris;
    const ys = srows.find((l) => l.year === an), fondsS = RS.find((l) => l.year === an)?.pct ?? null, verseS = ys && fondsS !== null ? ys.amount ?? 0 : 0;
    if (!compte) { if (y) lignes.push({ an, revenu: revenus.get(an) ?? null, verse, verseS: 0, recu: 0, compte }); continue; }
    const gainS = fondsS === null ? 0 : (cumulS * fondsS) / 100 + (verseS * fondsS) / 200;
    cumulS += verseS + gainS;
    let fS = fondsS === null ? 0 : 1 + fondsS / 200;
    for (const l of RS) if (l.year > an && l.year <= x.end) fS *= 1 + l.pct / 100;
    const gain = (cumul * fonds) / 100 + (flux * fonds) / 200; // what the fund made or lost that year, in dollars
    cumul += flux + gain;
    let f = 1 + fonds / 200;
    for (const l of R) if (l.year > an && l.year <= x.end) f *= 1 + l.pct / 100;
    const actuelle = flux * f + verseS * fS, F = verseS > 0 && flux > 0 ? actuelle / (flux + verseS) : f; // the two funds together, for that year's money
    lignes.push({ an, revenu: revenus.get(an) ?? null, verse, verseS, recu: pris, compte, fonds, prov: provisoire(R.find((l) => l.year === an)), gain: gain + gainS, realise: (F ** (1 / (x.end - an + 0.5)) - 1) * 100, actuelle, cumul: cumul + cumulS });
  }
  return lignes;
}
/** The table of the account, as text: the same on the screen and in the PDF. */
function rangs(k, x, net) {
  const c = k === 'rrq', n = entier, L2 = compteAnnuel(k, x, net), zero = pct(0, 0);
  const tx = (an) => { const l = DONNEES.rates.find((z) => z.year === an); return l ? l.baseEmployee + (x.supp ? l.suppEmployee ?? 0 : 0) : null; }, taux = (an) => pct(tx(an), 1, 3); // each one's rate: base plan, plus the first additional rate when the additional plan is counted
  const tete = [t('Année', 'Year'), ...(c ? [t('Revenu admissible', 'Pensionable earnings'), t('Taux de cotisation', 'Contribution rate')] : []), net ? t('Votre cotisation ou rente reçue (−)', 'Your contribution or pension received (−)') : t('Votre cotisation', 'Your contribution'), ...(c ? [t('Part de l’employeur (ou 2e part, travailleur autonome)', 'Employer’s share (or 2nd share, self-employed)'), net ? t('Total versé ou rente reçue (−)', 'Total paid in or pension received (−)') : t('Total versé', 'Total paid in'), ...(x.supp ? [t('dont régime supplémentaire', 'of which additional plan')] : [])] : []), t('Valeur actuelle', 'Present value'), t('Rendement du fonds', 'Return of the fund'), t('Rendement annualisé cumulé', 'Cumulative annualized return'), t('Gain ou perte', 'Gain or loss'), t('Valeur cumulée', 'Running value')];
  const vs = (l) => l.verseS ?? 0, moi = (l) => (c ? (l.verse + vs(l)) / 2 : l.verse) - l.recu; // nothing that year: 0, never a blank
  const lignes = L2.map((l) => ({ an: l.an, compte: l.compte, c: [String(l.an), ...(c ? [n(l.revenu ?? 0), tx(l.an) === null ? zero : taux(l.an)] /* the rate of every year, even with no earnings (founder, 2026-12-18) */ : []), n(moi(l)), ...(c ? [n((l.verse + vs(l)) / 2), n(l.verse + vs(l) - l.recu), ...(x.supp ? [n(vs(l))] : [])] : []), l.compte ? n(l.actuelle) : '', ...(l.compte ? [pct(l.fonds) + (l.prov ? '*' : ''), pct(l.realise) || zero, n(l.gain), n(l.cumul)] : ['', '', '', S.bas.nonValide])] }));
  const notes = [
    t(`Montants en dollars.${net ? ' Un montant négatif est une rente reçue.' : ''}${c ? ' Le taux de cotisation est celui du régime de base, pour vous comme pour l’employeur, sur le revenu au-dessus de l’exemption (3\u00a0500\u00a0$ depuis 1996).' : ''}`,
      `Amounts in dollars.${net ? ' A negative amount is a pension received.' : ''}${c ? ' The contribution rate is that of the base plan, for you as for the employer, on earnings above the exemption ($3,500 since 1996).' : ''}`),
    t(`Gain ou perte : ce que le fonds a rapporté ou perdu cette année-là, en dollars. Valeur cumulée : celle de l’année d’avant, plus les cotisations${net ? ', moins la rente reçue' : ''}, plus le gain ou moins la perte.`,
      `Gain or loss: what the fund earned or lost that year, in dollars. Running value: that of the year before, plus the contributions${net ? ', less the pension received' : ''}, plus the gain or less the loss.`),
    t(`Rendement annualisé cumulé : ce que l’argent de cette année-là a rapporté en moyenne, chaque année, jusqu’à la fin de ${x.end}. Valeur actuelle : ce que cet argent vaut à la fin de ${x.end}. Seules les valeurs actuelles s’additionnent : un dollar d’une année ne vaut pas un dollar d’une autre.${x.end === FIN ? ` Le rendement de ${FIN + 1} n’est pas encore publié.` : ''}`,
      `Cumulative annualized return: what that year’s money earned on average, each year, to the end of ${x.end}. Present value: what that money is worth at the end of ${x.end}. Only present values add up: a dollar of one year is not worth a dollar of another.${x.end === FIN ? ` The ${FIN + 1} return is not published yet.` : ''}`)];
  if (L2.some((l) => l.compte && l.prov)) notes.push(t('* Rendement provisoire : pas encore lu dans une publication finale de Retraite Québec. Il sera remplacé.', '* Provisional return: not yet read in a final publication of Retraite Québec. It will be replaced.'));
  return { tete, lignes, notes };
}
/** The graph and the whole account, one above the other: touch a year and the graph shows it. */
function annees2(k, x, net) {
  const RS = DONNEES.returns, serie = RS[k === 'rrq' ? 'base' : k] ?? [], lienDe = (an) => RS.sources[serie.find((y) => y.year === an)?.source]?.url; // each year's return: its official source
  const { tete, lignes, notes } = rangs(k, x, net), ic = tete.findIndex((h) => /cumulée|Running value/.test(h)), ifo = tete.findIndex((h) => /^(Rendement du fonds|Return of the fund)$/.test(h)), td = (l) => l.map((v, i) => `<td${i === ic ? ' class="cumul"' : ''}>${v}</td>`).join(''), titre = t('Année par année', 'Year by year');
  const sourceDe = { [t('Taux de cotisation', 'Contribution rate')]: externe('https://www.donneesquebec.ca/recherche/dataset/regime-de-rentes-du-quebec', t('Taux de cotisation', 'Contribution rate')), [t('Part de l’employeur (ou 2e part, travailleur autonome)', 'Employer’s share (or 2nd share, self-employed)')]: externe('https://www.legisquebec.gouv.qc.ca/fr/document/lc/R-9#se:52', t('Part de l’employeur (ou 2e part, travailleur autonome)', 'Employer’s share (or 2nd share, self-employed)')), [t('Rendement du fonds', 'Return of the fund')]: `<a href="#plus/rendements">${t('Rendement du fonds', 'Return of the fund')}</a>` };
  const sources = `<b>${t('Sources.', 'Sources.')}</b> ${t('Taux de cotisation :', 'Contribution rates:')} ${externe('https://www.donneesquebec.ca/recherche/dataset/regime-de-rentes-du-quebec', t('Retraite Québec, sur Données Québec', 'Retraite Québec, on Données Québec'))}. ${t('Part de l’employeur, égale à la vôtre :', 'Employer’s share, equal to yours:')} ${externe('https://www.legisquebec.gouv.qc.ca/fr/document/lc/R-9#se:52', t('Loi sur le régime de rentes du Québec, art. 52', 'Act respecting the Québec Pension Plan, s. 52'))}${t(' ; à votre compte, vous payez les deux parts.', '; if self-employed, you pay both shares.')} ${t('Rendement du fonds, chaque année :', 'Return of the fund, each year:')} <a href="#plus/rendements">${t('Les rendements des régimes', 'The returns of the plans')}</a>, ${t('avec la source de chaque année.', 'with the source of each year.')}`;
  const lire = `<p class="lire-graphe">${x.net ? t('Le graphique montre ce qui reste à la fin de chaque année.', 'The graph shows what remains at the end of each year.') : t('Le graphique montre la valeur cumulée à la fin de chaque année.', 'The graph shows the running value at the end of each year.')} ${t('Touchez une année du tableau pour la voir sur le graphique.', 'Touch a year in the table to see it on the graph.')}</p><p class="legende-graphe"><span>${PUCE('#B3202E')}${t('Les cotisations', 'The contributions')}</span><span>${PUCE('#2B5BA8')}${x.net ? t('Les rendements, moins les rentes reçues', 'The returns, less the pensions received') : t('Les rendements', 'The returns')}</span></p>`;
  return `<h2>${titre}${aide(titre, [...notes, sources])}</h2>${lire}<div data-graphe="${k}"><p class="dit" aria-live="polite"></p><div class="dessin"></div></div>
    <div class="cadre"><span class="fleches"><button type="button" class="fleche" data-fleche="-1" aria-label="${t('Colonnes précédentes', 'Previous columns')}" hidden><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button type="button" class="fleche" data-fleche="1" aria-label="${t('Colonnes suivantes', 'Next columns')}" hidden><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button></span><div class="defile" tabindex="0" role="region" aria-label="${nomRegime(k)}, ${titre}"><table class="serre" data-table="${k}"><thead><tr>${tete.map((h, i) => `<th${i === ic ? ' class="cumul"' : ''}>${sourceDe[h] ?? h}</th>`).join('')}</tr></thead><tbody>${lignes.map((l) => `<tr${l.compte ? ` data-annee="${l.an}"` : ''}>${td(l.compte ? [`<button aria-pressed="false">${l.an}</button>`, ...l.c.slice(1).map((v, i) => (i + 1 === ifo && lienDe(l.an) ? externe(lienDe(l.an), v) : v))] : l.c)}</tr>`).join('')}</tbody></table></div></div>${lignes.some((l) => l.c.some((v) => /\*$/.test(v))) ? `<p class="doux" id="provisoire-${k}">${t('* Rendement provisoire : pas encore lu dans une publication finale de Retraite Québec. Il sera remplacé.', '* Provisional return: not yet read in a final publication of Retraite Québec. It will be replaced.')}</p>` : ''}<p class="doux" id="sources-${k}">${t('Les titres soulignés et chaque rendement du fonds mènent à leur source officielle.', 'The underlined headings and each return of the fund lead to their official source.')}</p><p class="doux"><a href="#2" data-csv="${k}">${t('Télécharger ce tableau (CSV)', 'Download this table (CSV)')}</a></p>`;
}
/**
 * The year-by-year table as a CSV file: the same columns in the same order, one line per year, plain numbers (no $ nor spaces) so a spreadsheet can
 * calculate, dollars to the cent. The separators follow the computer's number format, which the spreadsheet shares: a decimal comma and ";" (French settings), or a
 * decimal point and "," (English settings). Percentages in percent.
 */
function csvDe(k, x, net) {
  const { tete } = rangs(k, x, net), L2 = compteAnnuel(k, x, net), c = k === 'rrq', fr = new Intl.NumberFormat(navigator.languages?.[0] || navigator.language).format(1.5).includes(','), sep = fr ? ';' : ',';
  const nb = (v, d = 2) => (v === null || v === undefined ? '' : (Math.round(v * 10 ** d) / 10 ** d || 0).toFixed(d).replace('.', fr ? ',' : '.'));
  const taux = (an) => { const l = DONNEES.rates.find((z) => z.year === an); return l ? l.baseEmployee + (x.supp ? l.suppEmployee ?? 0 : 0) : null; }, vs = (l) => l.verseS ?? 0, moi = (l) => (c ? (l.verse + vs(l)) / 2 : l.verse) - l.recu;
  const lignes = L2.map((l) => [l.an, ...(c ? [nb(l.revenu ?? 0), nb(taux(l.an) ?? 0, 2)] : []), nb(moi(l)), ...(c ? [nb((l.verse + vs(l)) / 2), nb(l.verse + vs(l) - l.recu), ...(x.supp ? [nb(vs(l))] : [])] : []), l.compte ? nb(l.actuelle) : '', ...(l.compte ? [nb(l.fonds, 2), nb(l.realise, 2), nb(l.gain), nb(l.cumul)] : ['', '', '', ''])]);
  const champ = (v) => { const s = String(v); return s.includes(sep) || /["\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [tete, ...lignes].map((r) => r.map(champ).join(sep)).join('\r\n');
}
/** The arrows of a year table, on the table at mid-height: a click moves it by about two thirds of its width; each arrow shows only when there is more that way. */
function brancherFleches() {
  for (const h of $$('.cadre .fleches')) {
    const d = $('.defile', h.closest('.cadre')); // the table's own frame
    const [g, dr] = $$('.fleche', h), maj = () => { g.hidden = d.scrollLeft <= 1; dr.hidden = d.scrollLeft + d.clientWidth >= d.scrollWidth - 1; };
    for (const b of [g, dr]) b.onclick = () => d.scrollBy({ left: +b.dataset.fleche * d.clientWidth * 0.66, behavior: 'smooth' });
    d.addEventListener('scroll', maj, { passive: true }); addEventListener('resize', maj); maj();
  }
}
function brancherAnnees(plans) {
  for (const [k, x] of plans) {
    const g = $(`[data-graphe="${k}"]`), R = RET[k === 'rrq' ? 'base' : k];
    if (!g) continue;
    const L2 = compteAnnuel(k, x, x.net);
    let choisie = null;
    const montrer = (an) => {
      choisie = an;
      const l = L2.find((y) => y.an === an), y = l?.verse > 0 ? x.rows.find((q) => q.year === an) : null, retour = ` <button class="lien">${t('Revoir le total', 'Back to the total')}</button>`, deux = t(' :', ':');
      // a year with contributions: the graph follows them alone. Without: the same graph, that year brought forward
      $('.dit', g).innerHTML = y ? `<b>${an}${deux}</b> ${t(`${argent(y.amount)} versés, qui valent <b>${argent(y.value)}</b> à la fin de ${x.end}.`, `${argent(y.amount)} paid in, worth <b>${argent(y.value)}</b> at the end of ${x.end}.`)}${l.recu ? ` ${t('Rentes reçues :', 'Pensions received:')} ${argent(l.recu)}.` : ''}${retour}`
        : l ? `<b>${an}${deux}</b> ${l.recu ? t(`${argent(l.recu)} de rentes reçues.`, `${argent(l.recu)} of pensions received.`) : t('aucune cotisation.', 'no contribution.')} ${l.gain < 0 ? t('Perte du fonds :', 'Loss of the fund:') : t('Gain du fonds :', 'Gain of the fund:')} ${argent(Math.abs(l.gain))}. ${t('Valeur cumulée :', 'Running value:')} <b>${argent(l.cumul)}</b>.${retour}`
          : '';
      $('.dessin', g).innerHTML = graphique(y ? [y] : x.rows, R, x.end, !y && x.net ? prestations : [], x.supp && (y ? { rows: x.supp.rows.filter((z) => z.year === y.year) } : x.supp));
      if (l) $('.dit button', g).onclick = () => montrer(null);
      if (l && !y) $$('.bar', g).forEach((b) => { b.style.opacity = +b.dataset.an === an ? 1 : 0.3; });
      $$(`[data-table="${k}"] tr[data-annee]`).forEach((tr) => { const ici = +tr.dataset.annee === an; tr.classList.toggle('choisie', ici); $('button', tr).setAttribute('aria-pressed', ici); });
      brancherBulle();
      if (!y) $$('.bar', g).forEach((b) => {
        const tr = $(`[data-table="${k}"] tr[data-annee="${b.dataset.an}"]`);
        if (tr) b.onclick = () => { montrer(+b.dataset.an); const d = tr.closest('.defile'); d.scrollTop = tr.offsetTop - d.clientHeight / 2; };
      });
    };
    $$(`[data-table="${k}"] tr[data-annee]`).forEach((tr) => { tr.onclick = () => montrer(choisie === +tr.dataset.annee ? null : +tr.dataset.annee); });
    montrer(null);
  }
}
/** Everything behind the result, on one page, in the order it is calculated. */
function pageDetail() {
  const rrq = dossiers.rrq.confirme, autres = confirmes().filter((k) => k !== 'rrq'), { r, annees } = calcul(), l = anneesRecues();
  corps.innerHTML = `<h2>${t('Une estimation, pas un solde', 'An estimate, not a balance')}</h2>${rrq ? `<p>${S.bas.pourquoiTxt}</p>` : ''}${autres.length ? `<p>${formule()}</p>` : ''}
    ${rrq ? `<h2>${t('Votre part et celle de l’employeur', 'Your share and the employer’s')}</h2><p>${t('Votre employeur doit payer autant que vous', 'Your employer must pay as much as you')} (${externe('https://www.legisquebec.gouv.qc.ca/fr/document/lc/R-9#se:52', t('art. 52 de la loi', 's. 52 of the law'))}). ${t('À votre compte, vous avez payé les deux parts.', 'If you were self-employed, you paid both shares.')}</p>${tab(['', t('Cotisé', 'Contributed'), t('Vaut', 'Worth')], [[t('Votre part', 'Your share'), argent(r.base.counted / 2), argent(r.base.value / 2)], [t('Les deux parts', 'Both shares'), argent(r.base.counted), argent(r.base.value)]], 'ma-part')}${rente ? `<p class="doux">${t('Avant les rentes reçues.', 'Before the pensions received.')}</p>` : ''}
      ${r.supp.counted > 0 ? `<h2>${t('Le régime supplémentaire', 'The additional plan')}</h2><p>${t(`Depuis 2019, dans son propre fonds : ${argent(r.supp.counted)} cotisés, qui valent ${argent(r.supp.value)}. Il est compris dans les totaux du rapport.`, `Since 2019, in its own fund: ${argent(r.supp.counted)} contributed, worth ${argent(r.supp.value)}. It is included in the report's totals.`)}</p>` : ''}
      ${rente ? `${l.length ? `<h2>${t('Les rentes reçues', 'The pensions received')}</h2>${tab([t('Année', 'Year'), t('Reçu', 'Received'), 'Source'], l.map((y) => [y.year, argent(y.amount), y.lu ? t('Relevé d’impôt', 'tax slip') : t('Estimation', 'Estimate')]), 'recues')}${lienRecues()}` : ''}<h2>${t('Les limites de ce calcul', 'The limits of this calculation')}</h2><p>${origineRecues()} ${S.recu.limites}</p>` : ''}` : ''}
    ${confirmes().map((k) => { const x = k === 'rrq' ? { annees, end: r.base.end } : calculAutre(k); return x.annees.length ? officiels(k, x.annees[0], x.end) : ''; }).join('')}`;
}
/** The documents the returns come from: [{ de, a, nom, url }]. */
function sourcesDe(k, de, a) {
  const groupes = [];
  for (const x of RET[k === 'rrq' ? 'base' : k].filter((y) => y.year >= de && y.year <= a)) { const g = groupes.at(-1); if (g?.s === x.source) g.a = x.year; else groupes.push({ s: x.source, de: x.year, a: x.year, nom: DONNEES.returns.sources[x.source].name, url: DONNEES.returns.sources[x.source].url }); }
  return groupes;
}
/** The official yearly returns of a plan's fund, each with the document it comes from. */
function officiels(k, de, a) {
  const l = RET[k === 'rrq' ? 'base' : k].filter((x) => x.year >= de && x.year <= a);
  return `<h2>${t(`Les rendements officiels du fonds, ${nomRegime(k)}`, `The fund’s official returns, ${nomRegime(k)}`)}</h2><p>${t('La moyenne est le taux qui, répété chaque année, donne la même croissance.', 'The average is the rate that, repeated every year, gives the same growth.')}</p><ul class="docs">${sourcesDe(k, de, a).map((g) => `<li>${entre(g.de, g.a)}${t(' :', ':')} ${externe(g.url, esc(g.nom))}</li>`).join('')}</ul>${tab([t('Année', 'Year'), t('Rendement du fonds', 'Return of the fund')], l.map((x) => [x.year, pct(x.pct)]) /* oldest year first, as every table */)}`;
}
/** At the end of each year: all that was paid in so far, and what it was worth. A year's payments earn half of that year's return, as everywhere else. */
/** The same with the additional plan, in its own fund, added year by year. */
function evolutionTout(x, returns, rentes) {
  const a = evolution(x.rows, returns, x.end, rentes);
  if (!x.supp) return a;
  const b = evolution(x.supp.rows, RET.supp, x.end, []);
  return a.map((y) => { const z = b.find((w) => w.year === y.year); return z ? { ...y, amount: y.amount + z.amount, value: y.value + z.value } : y; });
}
function evolution(rows, returns, fin, rentes) {
  const r = rows.filter((x) => x.value !== null && x.factor !== null);
  if (!r.length) return [];
  let cotise = 0, vaut = 0, pris = 0;
  const l = [];
  for (let an = Math.min(...r.map((x) => x.year)); an <= fin; an++) {
    const taux = returns.find((k) => k.year === an).pct / 100, verse = r.filter((x) => x.year === an).reduce((a, x) => a + x.amount, 0);
    const paye = rentes.filter((x) => x.year === an).reduce((a, x) => a + x.amount, 0);
    cotise += verse; pris += paye; vaut = vaut * (1 + taux) + (verse - paye) * (1 + taux / 2);
    l.push({ year: an, amount: cotise, value: Math.max(0, vaut), recu: pris });
  }
  return l;
}
function graphique(rows, returns, fin, rentes = [], supp = null) {
  const r = evolutionTout({ rows, end: fin, supp }, returns, rentes);
  if (!r.length) return '';
  const W = innerWidth < 600 ? 340 : 600, H = 240, g = 62, b = 28, h0 = 8, max = Math.max(...r.map((x) => Math.max(x.value, x.amount)));
  const pas = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000].find((s) => max / s <= 5) || 500000, haut = Math.max(pas, Math.ceil(max / pas) * pas);
  const y = (v) => h0 + (H - h0 - b) * (1 - v / haut), lw = (W - g) / r.length, bw = Math.min(24, lw * 0.7), saut = Math.ceil(r.length / (W < 600 ? 4 : 8));
  let s = '';
  for (let v = 0; v <= haut; v += pas) s += `<line x1="${g}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#E4DED6"/><text x="${g - 6}" y="${y(v) + 4}" text-anchor="end">${esc(argent(v))}</text>`;
  r.forEach((x, i) => {
    const cx = g + lw * i + lw / 2, bas = Math.min(x.amount, x.value), dessus = Math.max(0, x.value - x.amount), [vaut, cot, gain, pris] = [x.value, x.amount, x.value - x.amount, x.recu].map(argent);
    const dit = esc(x.recu > 0 ? t(`Fin ${x.year} : il reste ${vaut}, après ${pris} de rentes reçues`, `End of ${x.year}: ${vaut} remains, after ${pris} of pensions received`) : t(`Fin ${x.year} : ${vaut}, dont ${cot} cotisés et ${gain} de rendements`, `End of ${x.year}: ${vaut}, of which ${cot} contributed and ${gain} of returns`));
    s += `<g class="bar" data-an="${x.year}" tabindex="0" role="img" aria-label="${dit}"><rect x="${cx - lw / 2}" y="${h0}" width="${lw}" height="${H - h0 - b}" fill="transparent"/><rect x="${cx - bw / 2}" y="${y(bas)}" width="${bw}" height="${Math.max(0, y(0) - y(bas))}" fill="#B3202E"/>${dessus > 0 ? `<rect x="${cx - bw / 2}" y="${y(x.value)}" width="${bw}" height="${Math.max(0, y(bas) - y(x.value) - 2)}" rx="${Math.min(4, bw / 3)}" fill="#2B5BA8"/>` : ''}</g>`;
    if (i % saut === 0) s += `<text x="${cx}" y="${H - 8}" text-anchor="middle">${x.year}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="group" aria-label="${t('Valeur totale à la fin de chaque année : cotisations et rendements', 'Total value at the end of each year: contributions and returns')}">${s}</svg>`;
}
function brancherBulle() {
  const b = $('#bulle');
  $$('.bar').forEach((e) => {
    e.onpointermove = e.onfocus = (ev) => {
      const r = e.getBoundingClientRect();
      b.textContent = e.getAttribute('aria-label'); b.style.display = 'block';
      b.style.left = `${Math.max(8, Math.min(innerWidth - 250, (ev.clientX ?? r.left) + 12))}px`; b.style.top = `${Math.max(8, (ev.clientY ?? r.top) - 48)}px`;
    };
    e.onpointerleave = e.onblur = () => { b.style.display = 'none'; };
  });
}

// ---------- 4. add it to the database ----------
/** The QPP year table of the report, exact, for the share (DECISIONS 066): anonyme.js rounds it. The same lines and columns as on the screen. */
function anneesDuRapport() {
  const q = resumes().find((y) => y.k === 'rrq' && !y.vide);
  if (!q) return [];
  const tx = (an) => { const l = DONNEES.rates.find((z) => z.year === an); return l ? l.baseEmployee + (q.x.supp ? l.suppEmployee ?? 0 : 0) : 0; };
  return compteAnnuel('rrq', q.x, q.x.net).map((l) => ({ an: l.an, revenu: l.revenu ?? 0, taux: tx(l.an), cotisation: (l.verse + (l.verseS ?? 0)) / 2, supp: l.verseS ?? 0, recu: l.recu,
    ...(l.compte && { actuelle: l.actuelle, fonds: l.fonds, realise: l.realise, gain: l.gain, cumul: l.cumul }) }));
}
/** Step 3: why share, exactly what is shared, then the optional questions and the button. */
function pagePartage() {
  const z = corps;
  const c = dossiers.rrq, { r, annees } = calcul(), a = c.avis;
  // worked out, not asked: the decade from the statement, the situation and the pension from the report
  const recent = c.lignes.some((x) => x.year >= FIN - 2 && x.earnings > 0);
  Object.assign(reponses, { naissance: naissance ? String(naissance) : '', situation: rente ? 'rente' : recent ? 'travail' : '', rente: rente ? String(rente.montant) : '' });
  if (!code && c.confirme) code = { cle: cleAleatoire(), source: 'rapport' }; // no client number: a code of this report's own
  pageContribuer(z, {
    codes: code && (async () => ({ cle: code.cle, empreinte: await empreinteDe(c.lignes) })), source: code?.source, reprise, retiree,
    retire() { const propre = ouvert && !nonEnregistre(); partage = false; reprise = false; retiree = true; if (propre) ecrireRapports(rapports().map((x) => (x.nom === ouvert ? { ...x, donnees: instantane() } : x))); rendre(); },
    refaire() { partage = false; reprise = true; retiree = false; rendre(); },
    resultat: c.confirme && annees.length ? { premiereAnnee: annees[0], cotise: r.base.counted + r.supp.counted, valeur: r.base.value + r.supp.value, net: !!rente, source: a.pdf ? (a.corrige ? 'corrige' : 'pdf') : a.ancien ? 'ancien' : 'main', annees: anneesDuRapport() } : null,
    reponses, deja: partage, rapports: confirmes().length > 0,
    ajoute() {
      const propre = ouvert && !nonEnregistre();
      partage = true; reprise = retiree = false;
      if (propre) ecrireRapports(rapports().map((x) => (x.nom === ouvert ? { ...x, donnees: instantane() } : x))); // so it is not added twice
      rendre();
    },
  });
}

// ---------- the three steps ----------
const pretRente = () => !dossiers.rrq.confirme || recoit !== 'oui' || !!rente; // part 2 left alone: no pension
const ETAPES = [
  { nom: () => t('Mes relevés', 'My statements'), titre: () => t('Mes relevés', 'My statements'), page: pageReleve, libre: () => true, fait: () => entres().length > 0 && entres().every((k) => dossiers[k].confirme) && pretRente() },
  { nom: () => t('Mon rapport', 'My report'), titre: () => t('Mon rapport', 'My report'), page: pageResultat, libre: () => true, fait: () => !!ouvert && !nonEnregistre() },
  { nom: () => t('Base de données', 'Database'), titre: () => t('Ajouter mon rapport à la base de données', 'Add my report to the database'), page: pagePartage, libre: () => true, fait: () => partage },
];
// every other page: one way back, in the place of the steps
const texte = (f) => () => { corps.innerHTML = f(); };
const versPlus = () => ['#plus', S.plus.titre];
/** "En savoir plus" on one page: the search keeps the subjects that hold every word typed, accents and capitals aside. */
function pagePlus() {
  corps.innerHTML = plus();
  if ($('#imprimer')) bouton('imprimer', imprimer);
  const norme = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), l = $$('.sujet'), textes = l.map((x) => norme(x.textContent));
  $('#cherche').oninput = (e) => {
    const mots = norme(e.target.value).split(/\s+/).filter(Boolean);
    let n = 0;
    l.forEach((x, k) => { x.hidden = !mots.every((m) => textes[k].includes(m)); if (!x.hidden) n++; });
    $('#trouves').textContent = !mots.length ? '' : n ? t(n === 1 ? '1 sujet trouvé.' : `${n} sujets trouvés.`, n === 1 ? '1 topic found.' : `${n} topics found.`) : t(`Aucun sujet ne contient « ${e.target.value.trim()} ».`, `No topic contains “${e.target.value.trim()}”.`);
  };
}
// ---------- the public database, a page of the site (founder, 2026-12-18) ----------
// Read when the page opens (envoi.js, the only file that uses the network); on this computer's preview, invented lines, said so.
const DEPOT_BASE = 'https://github.com/Charles0xhorizonxyz/mon-bas-de-laine-donnees';
const NOMS_TRAVAIL = () => ({ bureau: t('Bureau et administration', 'Office and administration'), sante: t('Santé et services sociaux', 'Health and social services'), education: t('Éducation et garde d’enfants', 'Education and childcare'), construction: t('Construction', 'Construction'), usine: t('Usine, transport et entrepôt', 'Factory, transport and warehouse'), commerce: t('Commerce, restauration et services', 'Retail, food and services'), autonome: t('Travail autonome', 'Self-employed'), autre: t('Autre travail', 'Other work') });
const NOMS_SOURCE = () => ({ pdf: t('Lus dans un PDF', 'Read from a PDF'), corrige: t('Lus, puis corrigés', 'Read, then corrected'), main: t('Entrés à la main', 'Entered by hand'), ancien: t('Première version du site', 'First version of the site') });
function pageBase() {
  corps.innerHTML = `<p>${t('Les résultats que des personnes ont ajoutés, sans leur nom. Tout le monde peut les lire et télécharger le fichier.', 'The results people have added, without their name. Anyone can read them and download the file.')}</p><p id="base-delai" class="doux">${t('Un ajout, une mise à jour ou un retrait peut prendre jusqu’à 10 minutes à paraître ici et dans le fichier.', 'An addition, update or withdrawal can take up to 10 minutes to show here and in the file.')}</p>${!baseInventee(location.hostname) ? '' : `<p id="essai"><b>${t('Essai : des lignes inventées.', 'Trial: invented lines.')}</b> ${t('Sur le site, cette page lit la vraie base de données.', 'On the site, this page reads the real database.')}</p>`}<p id="base-etat" role="status">${t('Lecture de la base de données…', 'Reading the database…')}</p><div id="base"></div>`;
  lireBase(location.hostname).then((csv) => { if (location.hash === '#base') montrerBase(csv); })
    .catch(() => { const e = $('#base-etat'); if (e) e.innerHTML = `${t('La base de données n’a pas pu être lue. Réessayez plus tard, ou ouvrez le fichier', 'The database could not be read. Try again later, or open the file')} ${externe(DEPOT_BASE, t('sur GitHub', 'on GitHub'))}.`; });
}
function montrerBase(csv) {
  const r = resumer(lirePartages(csv)), g = r.tous, rente = (n, m) => (n >= SEUIL ? argent(m) : t('trop peu', 'too few'));
  const groupes = (titre, l, nom) => (l.length ? `<h2>${titre}</h2>${tab(['', t('Personnes', 'People'), t('Cotisé', 'Contributed'), t('Valeur', 'Value'), t('Rente reçue, par mois', 'Pension received, per month')], l.map((x) => [nom(x), entier(x.n), argent(x.medCotise), argent(x.medValeur), rente(x.nRente, x.medRente)]), '', 'chiffres')}` : '');
  $('#base-etat').remove();
  $('#base').innerHTML = (g.n === 0 ? `<p id="base-vide">${t('Aucun résultat pour l’instant. Le vôtre peut être le premier : à l’étape « Base de données ».', 'No result yet. Yours can be the first: at the “Database” step.')}</p>`
    : `<p>${g.n === 1 ? t('1 résultat ajouté.', '1 result added.') : t(`${entier(g.n)} résultats ajoutés.`, `${entier(g.n)} results added.`)} ${t(`Ensemble, ces personnes et leurs employeurs ont cotisé ${argent(g.cotise)} au RRQ. Avec les rendements publiés du fonds appliqués à chaque année, ces cotisations valent :`, `Together, these people and their employers contributed ${argent(g.cotise)} to the QPP. With the fund’s published returns applied to each year, these contributions are worth:`)}</p>
      <p class="valeur" id="base-valeur">${argent(g.valeur)}</p>
      <h2>${t('Pour une personne, au milieu du groupe', 'For one person, in the middle of the group')}</h2>${tab(null, [[t('Cotisé', 'Contributed'), argent(g.medCotise)], [t('Valeur aujourd’hui', 'Value today'), argent(g.medValeur)], ...(g.nRente >= SEUIL ? [[t(`Rente reçue par mois (${g.nRente} personnes)`, `Pension received per month (${g.nRente} people)`), argent(g.medRente)]] : []), ...(g.nPrevue >= SEUIL ? [[t(`Rente prévue à 65 ans, par mois (${g.nPrevue} personnes)`, `Expected pension at 65, per month (${g.nPrevue} people)`), argent(g.medPrevue)]] : [])])}
      ${groupes(t('Selon le début des cotisations', 'By when contributions started'), r.decennies, (x) => t(`Années ${x.decennie}`, `The ${x.decennie}s`)) || `<p class="doux">${t('Pas encore assez de résultats pour un tableau par groupe.', 'Not enough results yet for a table by group.')}</p>`}
      ${groupes(t('Selon le travail fait le plus longtemps', 'By the work done the longest'), r.travaux, (x) => NOMS_TRAVAIL()[x.travail])}
      ${r.sources.length ? `<h2>${t('D’où viennent les chiffres', 'Where the figures come from')}</h2>${tab(null, r.sources.map((x) => [NOMS_SOURCE()[x.source], entier(x.n)]))}` : ''}`)
    + `<p class="doux">${t(`Une estimation, pas un solde : le RRQ n’a pas de compte individuel. Les cotisations comprennent la part de l’employeur ; les valeurs sont avant les rentes reçues. Dans les tableaux, chaque montant est celui du milieu du groupe. Ces personnes ont choisi de participer : elles ne représentent pas tout le Québec. Les montants sont arrondis avant l’envoi ; aucun nom, aucune date de naissance. Un groupe de moins de ${SEUIL} personnes n’est pas montré seul.`, `An estimate, not a balance: the QPP has no individual account. Contributions include the employer’s share; values are before pensions received. In the tables, each amount is the one in the middle of the group. These people chose to take part: they do not represent all of Québec. Amounts are rounded before sending; no name, no date of birth. A group of fewer than ${SEUIL} people is not shown on its own.`)}</p>
    <p id="base-fichier">${t('Le fichier donne aussi le détail : une ligne par personne et par année, avec toutes les colonnes du rapport, arrondies. Les lignes d’une même personne ont le même code.', 'The file also gives the detail: one line per person and year, with all the columns of the report, rounded. The lines of one person share the same code.')}</p>
    ${actions(B('telecharger-base', t('Télécharger la base de données (CSV)', 'Download the database (CSV)')), externe(DEPOT_BASE, t('Le fichier et son historique sur GitHub', 'The file and its history on GitHub')))}`;
  bouton('telecharger-base', () => donner(new Blob([csv], { type: 'text/csv;charset=utf-8' }), nomFichierBase()));
}
const PAGES = {
  rente: { etape: 1, titre: () => ETAPES[0].titre(), page: () => { revoirR = recoit === 'oui'; history.replaceState(null, '', '#1'); pageReleve(); $('#rente2')?.scrollIntoView(); } }, // the pension is part 2 of step 1
  recues: { etape: 1, titre: () => ETAPES[0].titre(), page: () => { revoirR = recoit === 'oui'; history.replaceState(null, '', '#1'); pageReleve(); $('#rente2')?.scrollIntoView(); } },
  aide: { retour: () => ['#1', ETAPES[0].titre()], titre: () => t('Obtenir mon relevé de participation', 'Get my Statement of Participation'), page: pageAide },
  'aide-rente': { retour: () => ['#1', ETAPES[0].titre()], titre: () => t('Obtenir mes relevés d’impôt', 'Get my tax slips'), page: pageAideRente },
  rapports: { retour: () => ['#1', ETAPES[0].titre()], titre: () => t('Mes rapports', 'My reports'), page: pageRapports },
  detail: { retour: () => ['#2', ETAPES[1].titre()], titre: () => t('Le détail du calcul', 'The calculation in detail'), page: pageDetail, libre: () => confirmes().length > 0 && pretRente() },
  plus: { retour: () => ['#1', t('Les étapes', 'The steps')], titre: () => S.plus.titre, page: pagePlus }, // #plus/<subject> opens it at that subject
  apropos: { retour: () => ['#1', t('Les étapes', 'The steps')], titre: () => S.apropos.titre, page: texte(apropos) },
  base: { retour: () => ['#1', t('Les étapes', 'The steps')], titre: () => t('La base de données', 'The database'), page: pageBase },
  partage: { retour: () => ['#1', t('Les étapes', 'The steps')], titre: () => t('Quelqu’un vous a envoyé ce résultat', 'Someone sent you this result'), page: () => { corps.innerHTML = recu(location.hash.slice(1)); } },
};
const numero = (e, k) => (e.fait() ? `<span aria-hidden="true">✓</span><span class="cache">${k + 1}, ${t('fait', 'done')}</span>` : k + 1);
function marquer() { $$('#parcours > li').forEach((li, k) => { li.classList.toggle('fait', ETAPES[k].fait()); $('.num', li).innerHTML = numero(ETAPES[k], k); }); retenir(); }
function rendre() {
  if (dialogue.open) dialogue.close();
  $('#bulle').style.display = 'none';
  retenir();
  let nom = location.hash.slice(1);
  if (nom === '4') { history.replaceState(null, '', '#3'); nom = '3'; } // the old number of the sharing step
  let i = /^[123]$/.test(nom) ? +nom : 1;
  if (nom.startsWith('partage=')) nom = 'partage';
  let p = Object.hasOwn(PAGES, nom) ? PAGES[nom] : nom.startsWith('plus/') ? PAGES.plus : null;
  if (p?.libre && !p.libre()) { p = null; i = 2; }
  while (!p && !ETAPES[i - 1].libre()) i--;
  if (p?.etape) i = p.etape;
  const e = p ?? ETAPES[i - 1], titre = e.titre(), retour = p?.retour?.();
  const pas = `<ol class="pas" id="parcours">${ETAPES.map((x, k) => { const ici = k + 1 === i, dedans = `<span class="num">${numero(x, k)}</span>${x.nom()}`; return `<li class="${ici ? 'ici' : ''}${x.fait() ? ' fait' : ''}">${x.libre() ? `<a href="#${k + 1}"${ici ? ' aria-current="step"' : ''}>${dedans}</a>` : `<span>${dedans}</span>`}</li>`; }).join('')}</ol>`;
  // the badge in the header: a report is ready and not yet added; not on step 3 itself
  const hA = $('#h-ajout'); hA.hidden = !(confirmes().length && pretRente() && !partage && e !== ETAPES[2]); $('span', hA).textContent = t('Ajouter votre rapport', 'Add your report'); hA.title = t('Ajouter votre rapport à la base de données', 'Add your report to the database');
  racine.innerHTML = `<p class="essai-site"><b>${t('Version d’essai.', 'Trial version.')}</b> ${t('La méthode et les chiffres sont en cours de révision : ils peuvent changer. Les chiffres provisoires sont marqués d’un astérisque (*).', 'The method and the figures are under review: they may change. Provisional figures are marked with an asterisk (*).')}</p>${!p && i === 1 ? `<section class="intro"><h2>${S.intro.titre}</h2><p>${S.intro.txt}</p></section>` : ''}${retour ? `<p class="pas"><a href="${retour[0]}">← ${retour[1]}</a></p>` : pas}<section class="feuille"><h1>${titre}</h1><div id="corps"></div></section>`;
  corps = $('#corps');
  e.page();
  for (const k of ['plus', 'apropos']) $(`header [href="#${k}"]`).toggleAttribute('aria-current', nom.split('/')[0] === k);
  document.title = e === ETAPES[0] ? S.app : `${S.app} - ${titre}`;
  let ici = e === ETAPES[0] && viser ? $('#' + viser) : null;
  while (ici && ici.tagName !== 'H2') ici = ici.previousElementSibling; // the part's title
  viser = null;
  const sujet = nom.startsWith('plus/') ? $('#sujet-' + nom.slice(5)) : null;
  if (ici) ici.scrollIntoView({ block: 'start' }); else if (sujet) sujet.scrollIntoView({ block: 'start' }); else scrollTo(0, 0);
  racine.focus({ preventScroll: true });
}
// the header leaves when reading down and comes back when going up
let avant = 0;
addEventListener('scroll', () => { const y = scrollY, h = $('header'); if (y < avant || y < h.offsetHeight) h.classList.remove('replie'); else if (y > avant + 4 && !h.contains(document.activeElement)) h.classList.add('replie'); avant = y; }, { passive: true });
addEventListener('hashchange', rendre);
addEventListener('change', () => setTimeout(retenir)); // after the field's own handler
reprendreAncienne();
reprendre();
choisirLangue('fr');
cadre();
rendre();
