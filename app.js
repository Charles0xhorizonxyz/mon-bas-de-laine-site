// The site: four steps on one page, and a few other pages. Everything is read and calculated on this device; nothing is sent.
// The work in progress survives a refresh (this tab only); named reports stay in this browser, when the person asks for it.
import { DONNEES } from './donnees.js';
import { LOGO, ICONE } from './logo.js';
import { VERSION } from './version.js';
import { picture, anneesDeRente, bilan, rapprocher, valueOf, lastYear } from './valeur.js';
import { lireTextePdf } from './pdf.js';
import { FORMES } from './formes.js';
import { lireReleve, masquer, douteux } from './releve.js';
import { regimeDe, lirePublic } from './public.js';
import { renteCommencee } from './rente.js';
import { MAX_RECUE, nettoyer, nettoyerListe, nomPropre, memeNom, ranger, fusionner, enFichier, duFichier, rendementMoyen } from './rapports.js';
import { rapportsAnciens, sansPersonne } from './anciens.js';
import { pdfRapport } from './pdf-rapport.js';
import { extraire, chiffrer, dechiffrer, estChiffre } from './sauvegarde.js';
import { langue, choisirLangue, S, t, FIN, DERNIERE, RET, REGIMES, nomRegime, $, $$, esc, argent, entier, pct, entre, periode, moisAnnee, jour, mois, ICI, aujourdhui, externe, actions, A, B, L, tab, tel, bouton } from './outils.js';
import { plus, SUJETS, imprimer, apropos, contribuer, recu, analyse } from './pages.js';

// one person at a time
// one file per plan: for the RRQ `earnings` is the year's work earnings; for the RREGOP and the RRPE, the year's contributions
const vide = () => ({ lignes: [], avis: { raison: {} }, confirme: false });
const dossiers = { rrq: vide(), rregop: vide(), rrpe: vide() };
let plan = 'rrq', D = dossiers.rrq; // the plan being entered or checked
const prendrePlan = (p) => { plan = p; D = dossiers[p]; };
const entres = () => REGIMES.filter((k) => dossiers[k].lignes.length), confirmes = () => REGIMES.filter((k) => dossiers[k].confirme);
// recoit: does the person already get the RRQ pension? null until answered. rente: { debut, age, montant } once confirmed
// recues: { year: amount } typed from the yearly slips (relevé 2, C-4a); they replace our estimate for those years
let recoit = null, rente = null, recues = {}, prestations = [], colonnes = null;
const estimeesDe = (debut, montant) => anneesDeRente(debut, ICI(), montant, DONNEES.indexation, DONNEES.cpi) ?? [];
const recuesDe = (debut, montant) => estimeesDe(debut, montant).map((x) => (x.year <= FIN && x.year in recues ? { year: x.year, amount: recues[x.year], lu: true } : x));
/** The years a slip can exist for and that count in the result: from the first pension to the last published return. */
const anneesRecues = () => (rente ? prestations.filter((x) => x.year <= FIN) : []);
/** Where the amounts received come from, in one sentence. */
function origineRecues() {
  const l = anneesRecues(), lus = l.filter((x) => x.lu).map((x) => x.year);
  if (!l.length) return '';
  return !lus.length ? t('Les rentes des années passées sont estimées : nous retirons la hausse de chaque 1er janvier.', 'The pensions of past years are estimated: we take off the increase of each January 1.')
    : lus.length === l.length ? t('Les rentes reçues viennent des montants de vos relevés 2.', 'The pensions received come from the amounts on your RL-2 slips.')
      : t(`Rentes reçues : montants de vos relevés 2 pour ${lus.join(', ')} ; les autres années sont estimées.`, `Pensions received: amounts from your RL-2 slips for ${lus.join(', ')}; the other years are estimated.`);
}

// ---------- kept on this device ----------
const CLE_LISTE = 'mbl-rapports', CLE_COURS = 'mbl-en-cours';
let ouvert = null; // the name of the report being worked on, null when it has none yet
const instantane = () => nettoyer({ dossiers, recoit, rente, recues });
function rapports() { try { return nettoyerListe(JSON.parse(localStorage.getItem(CLE_LISTE))); } catch { return []; } }
function ecrireRapports(l) { try { if (l.length) localStorage.setItem(CLE_LISTE, JSON.stringify(l)); else localStorage.removeItem(CLE_LISTE); return true; } catch { return false; } }
/** The work in progress, so that a refresh loses nothing. This tab only: it goes when the tab is closed. */
function retenir() { try { sessionStorage.setItem(CLE_COURS, JSON.stringify({ plan, ouvert, colonnes, donnees: instantane() })); } catch { /* not allowed: only the refresh is lost */ } }
function mettre(d) {
  for (const k of REGIMES) dossiers[k] = d?.dossiers[k] ?? vide();
  recoit = d?.recoit ?? null; rente = d?.rente ?? null; recues = { ...d?.recues }; prestations = rente ? recuesDe(rente.debut, rente.montant) : [];
  colonnes = null;
  prendrePlan(REGIMES.find((k) => dossiers[k].lignes.length) ?? 'rrq');
}
function reprendre() {
  try {
    const x = JSON.parse(sessionStorage.getItem(CLE_COURS));
    if (!x) return;
    mettre(nettoyer(x.donnees)); ouvert = x.ouvert && rapports().some((y) => y.nom === x.ouvert) ? x.ouvert : null;
    if (REGIMES.includes(x.plan)) prendrePlan(x.plan);
    colonnes = x.colonnes ?? null;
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
<header><div class="haut"><a class="marque" href="#1"><span class="logo">${LOGO}</span><span class="nom">${S.app}<small class="devise"></small></span></a><nav class="droite"><a class="menu-lien" href="#plus"></a><a class="menu-lien" href="#apropos"></a><button class="langue" id="langue"></button></nav></div></header>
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
const ouTrouver = () => `<p class="ou-rente"><b>${t('Où trouver ces montants ?', 'Where are these amounts?')}</b> ${t(`Dans Mon dossier, sur ${externe(MON_DOSSIER, 'le site de Retraite Québec')}. Par mois : section « Vous recevez ». Par année : ${externe(RELEVE2, 'vos relevés 2')}.`, `In Mon dossier, on ${externe(MON_DOSSIER, 'the Retraite Québec site')}. Per month: the section “Vous recevez”. Per year: ${externe(RELEVE2, 'your RL-2 slips')}.`)}</p>`;
const lienRecues = () => `<p>${A('#recues', t('Entrer les montants de mes relevés 2', 'Enter the amounts from my RL-2 slips'), 'lien')}</p>`;
/** The pension received, the same on steps 1 and 2: what is known, and the way to change it. */
function sectionRente() {
  const l = anneesRecues(), lus = l.filter((x) => x.lu).map((x) => x.year), ok = dossiers.rrq.confirme, lien = (texte) => (ok ? `<p>${A('#rente', texte, 'lien')}</p>` : '');
  return `<h2>${t('Votre rente du RRQ', 'Your QPP pension')}</h2>${rente ? `${ouTrouver()}${tab(null, [[t('Reçue depuis', 'Received since'), t(`${moisAnnee(rente.debut)}, à ${rente.age} ans`, `${moisAnnee(rente.debut)}, at age ${rente.age}`)], [t('Par mois aujourd’hui, avant impôt', 'Per month today, before tax'), argent(rente.montant)], ...(l.length ? [[t(`Reçu jusqu’à la fin de ${FIN}`, `Received to the end of ${FIN}`), argent(l.reduce((a, x) => a + x.amount, 0))], [t('Années entrées selon vos relevés 2', 'Years entered from your RL-2 slips'), lus.length ? lus.join(', ') : t('Aucune', 'None')]] : [])], 'ma-rente')}${lien(t('Modifier ma rente', 'Change my pension'))}${ok && l.length ? lienRecues() : ''}`
    : recoit === 'non' ? `<p>${t('Vous ne la recevez pas encore.', 'You do not receive it yet.')}</p>${lien(t('Changer ma réponse', 'Change my answer'))}`
      : `<p>${t('Vous la recevez déjà ?', 'Do you already receive it?')} ${ok ? t('Indiquez-la : elle compte dans le résultat.', 'Enter it: it counts in the result.') : t('Nous vous poserons la question après vos cotisations.', 'We will ask you after your contributions.')}</p>${ouTrouver()}${lien(t('Répondre', 'Answer'))}`}`;
}
const nomDuRapport = (id = '') => (ouvert ? `<p${id}>${t('Rapport :', 'Report:')} <b>${esc(ouvert)}</b></p>` : '');
function pageReleve() {
  const e = entres();
  corps.innerHTML = `${venus ? `<p id="venus">${t('Vos données gardées par la version d’avant sont maintenant dans « Mes rapports ». Une rente déjà indiquée est à entrer de nouveau.', 'The data kept by the earlier version is now in “My reports”. A pension you had entered is to be entered again.')}</p>` : ''}${nomDuRapport()}<h2>${t('Vos cotisations', 'Your contributions')}</h2><p>${t('Votre relevé du RRQ, du RREGOP ou du RRPE. Il est lu sur votre appareil et n’est pas envoyé.', 'Your statement from the QPP, the RREGOP or the RRPE. It is read on your device and is not sent.')}</p>
    ${e.length ? tab([t('Déjà entré', 'Already entered'), t('Années', 'Years'), ''], e.map((k) => [nomRegime(k), periode(dossiers[k].lignes.map((x) => x.year)), `<a href="#2" data-voir="${k}">${t('Corriger', 'Correct')}</a>`]), 'deja') : ''}
    <div id="etat" role="status"></div>
    <div id="z-rente1">${sectionRente()}</div>
    ${actions(`<label class="btn" for="pdf">${e.length ? t('Ajouter un relevé (PDF)', 'Add a statement (PDF)') : t('Charger mon relevé (PDF)', 'Load my statement (PDF)')}</label><input type="file" id="pdf" class="cache" accept="application/pdf,.pdf">`, A('#aide', t('Je n’ai pas de PDF', 'I do not have a PDF'), 'sec'), A('#rapports', t('Mes rapports', 'My reports'), 'lien'))}`;
  $$('[data-voir]').forEach((l) => { l.onclick = () => { prendrePlan(l.dataset.voir); colonnes = null; }; });
  $('#pdf').onchange = (x) => { const f = x.target.files[0]; x.target.value = ''; if (f) lirePdf(f); };
}
/** No PDF: where to get the statement, one kind of work at a time, or type what is on paper. */
function pageAide() {
  const l = S.releves.liens, parTel = (n) => `<p>${t('Par téléphone :', 'By phone:')} ${tel(n)}</p>`;
  const pas = `<p class="doux">${t('L’outil ne calcule pas encore ce régime.', 'The tool does not calculate this plan yet.')}</p>`;
  const AILLEURS = { // name, text, plans that can be typed in
    quebec: [t('Au Québec', 'In Québec'), `<ol><li>${t(`Ouvrez la page ${externe(l.rrq, 'Relevé de participation')} de Retraite Québec.`, `Open Retraite Québec’s page ${externe(l.rrq, 'Relevé de participation')} (Statement of Participation).`)}</li><li>${t(`Connectez-vous à Mon dossier. Pas de compte ? ${externe(l.compte, 'Créez-le ici')}.`, `Sign in to Mon dossier. No account? ${externe(l.compte, 'Create it here')}.`)}</li><li>${t('Téléchargez le relevé, puis revenez ici.', 'Download the statement, then come back here.')}</li></ol>${parTel('1 800 463-5185')}`, ['rrq']],
    public: [t('Dans le secteur public', 'In the public sector'), `<p>${t(`RREGOP, RRPE et autres. Demandez l’« état de participation », qui couvre toutes vos années, sur la page ${externe(l.public, 'Relevés des régimes du secteur public')}.`, `RREGOP, RRPE and others. Ask for the “état de participation”, which covers all your years, on the page ${externe(l.public, 'Statements of the public sector plans')}.`)}</p>${parTel('1 800 463-5533')}`, ['rregop', 'rrpe']],
    construction: [t('Dans la construction', 'In construction'), `<p>${t(`Le relevé est envoyé chaque année par la poste. Voyez la page ${externe(l.ccq, 'Relevés de retraite de la CCQ')}.`, `The statement is mailed every year. See the page ${externe(l.ccq, 'CCQ pension statements')}.`)}</p>${parTel('1 888 842-8282')}${pas}`],
    canada: [t('Ailleurs au Canada', 'Elsewhere in Canada'), `<p>${t(`Vous vivez au Québec ? Commencez par le relevé du RRQ : il montre aussi vos revenus au RPC. Sinon, voyez la page ${externe(l.rpc, 'Relevé de cotisations au RPC')}.`, `Do you live in Québec? Start with the QPP statement: it also shows your CPP earnings. If not, see the page ${externe(l.rpc, 'CPP Statement of Contributions')}.`)}</p>${pas}`],
    autre: [t('Chez un autre employeur', 'For another employer'), `<p>${t('Régime municipal, universitaire ou privé : demandez votre relevé annuel aux ressources humaines.', 'Municipal, university or private plan: ask human resources for your annual statement.')}</p>${pas}`],
  };
  corps.innerHTML = `<p><label for="ou-sel">${t('Où avez-vous travaillé ?', 'Where did you work?')}</label><select id="ou-sel">${Object.entries(AILLEURS).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select></p><div id="ou" aria-live="polite"></div>${actions(A('#1', t('J’ai mon relevé en PDF', 'I have my statement as a PDF')), B('papier', t('Entrer les montants à la main', 'Enter the amounts by hand'), true))}`;
  const maj = () => { const [, texte, plans] = AILLEURS[$('#ou-sel').value]; $('#ou').innerHTML = texte; $('#papier').hidden = !plans; $('#papier').onclick = () => saisir(plans); };
  $('#ou-sel').onchange = maj; maj();
}
// ---------- the reports of this browser ----------
/** Before leaving a report: nothing is lost without a yes. */
function quitter(suite) {
  if (!nonEnregistre()) { suite(); return; }
  ouvrir(t('Garder ce rapport ?', 'Keep this report?'), `<p>${t('Le rapport en cours n’est pas enregistré.', 'The current report is not saved.')}</p>${actions(B('q-garder', t('Enregistrer d’abord', 'Save it first')), B('q-sans', t('Continuer sans l’enregistrer', 'Continue without saving'), true))}`);
  bouton('q-garder', () => garderRapport(suite));
  bouton('q-sans', () => { dialogue.close(); suite(); });
}
function pageRapports() {
  const R = rapports(), effacer = t('Effacer', 'Erase');
  corps.innerHTML = `${R.length ? tab([t('Nom', 'Name'), t('Enregistré le', 'Saved on'), ''], R.map((x, i) => [`<button class="lien" data-rapport="${i}">${esc(x.nom)}</button>`, jour(x.date), `<button class="lien" data-eff="${i}" aria-label="${effacer} ${esc(x.nom)}">${effacer}</button>`]), 'liste') : `<p>${t('Aucun rapport n’est enregistré dans ce navigateur.', 'No report is saved in this browser.')}</p>`}
    <p>${t('Les rapports restent dans ce navigateur tant que vous n’effacez pas ses données. Pour les garder ailleurs ou les ouvrir sur un autre appareil, utilisez un fichier.', 'The reports stay in this browser until you clear its data. To keep them elsewhere or open them on another device, use a file.')}</p><p id="m-rapports" role="status"></p>
    ${actions(B('nouveau', t('Nouveau rapport', 'New report')), R.length ? B('tout-garder', t('Enregistrer tous mes rapports dans un fichier', 'Save all my reports in a file'), true) : '', `<label class="lien" for="f-rapports">${t('Ouvrir un fichier de rapports', 'Open a file of reports')}</label><input type="file" id="f-rapports" class="cache" accept=".json,.html,application/json,text/html">`)}`;
  $$('[data-rapport]').forEach((b) => { b.onclick = () => { const x = R[+b.dataset.rapport]; if (x.nom === ouvert) { aller('#3'); return; } quitter(() => { mettre(x.donnees); ouvert = x.nom; aller(confirmes().length ? '#3' : '#2'); }); }; });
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
  const garder = t('Enregistrer', 'Save');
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
    ouvrir(t('C’est enregistré', 'Saved'), `<p>${t(`« ${esc(nom)} » vous attend à l’étape 1, sous « Mes rapports ».`, `“${esc(nom)}” is waiting for you at step 1, under “My reports”.`)}</p>${actions(B('g-fini', t('Continuer', 'Continue')), B('g-tout', t('Enregistrer aussi dans un fichier', 'Save in a file too'), true))}`);
    bouton('g-fini', () => dialogue.close()); bouton('g-tout', toutGarder);
  };
}
/** Every report in one file on the person's device, locked with a password if they want one. */
function toutGarder() {
  const l = rapports();
  ouvrir(t('Tous mes rapports dans un fichier', 'All my reports in a file'), `<form id="t-form"><p>${t(`${l.length === 1 ? '1 rapport' : `${l.length} rapports`}, dans un seul fichier. Pour les retrouver, ici ou sur un autre appareil : étape 1, « Mes rapports ».`, `${l.length === 1 ? '1 report' : `${l.length} reports`}, in one file. To get them back, here or on another device: step 1, “My reports”.`)}</p><p><label for="mdp">${t('Mot de passe (facultatif)', 'Password (optional)')}</label><input type="password" id="mdp" autocomplete="new-password"></p><p><label for="mdp2">${t('Le même, encore une fois', 'The same one again')}</label><input type="password" id="mdp2" autocomplete="new-password"></p><p class="doux">${t('Personne ne peut retrouver un mot de passe perdu. Sans mot de passe, toute personne qui a le fichier peut le lire.', 'No one can recover a lost password. Without a password, anyone who has the file can read it.')}</p><p id="f-msg" role="status"></p>${actions(B('fichier', t('Enregistrer le fichier', 'Save the file')))}</form>`);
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
    aller('#2');
  });
}
let modeles = null, lecture = 0;
/** While a statement is read or a question is asked, the rest of step 1 steps aside. */
const cacherReste = (x) => { $('#corps > .actions').hidden = $('#z-rente1').hidden = x; };
async function lirePdf(f) {
  const z = $('#etat'), cette = ++lecture;
  const dire = async (m) => { // drawn before the heavy work starts; the stripes move on their own even while the page is busy
    if (!$('#lecture')) { z.innerHTML = `<div id="lecture"><div class="laine" aria-hidden="true"><i></i></div><p id="lecture-txt"></p><p class="doux">${t('Votre relevé reste sur votre appareil.', 'Your statement stays on your device.')}</p></div>`; cacherReste(true); z.scrollIntoView({ block: 'nearest' }); }
    $('#lecture-txt').textContent = m;
    await new Promise((g) => { requestAnimationFrame(() => setTimeout(g, 60)); });
  };
  const debut = Date.now();
  await dire(t('Nous lisons votre relevé…', 'We are reading your statement…'));
  let lu;
  try { lu = f.size > 30e6 ? { erreur: 'echec' } : await lireTextePdf(new Uint8Array(await f.arrayBuffer())); } catch { lu = { erreur: 'echec' }; }
  if (lu.erreur === 'sans-texte' && lu.dessins?.length > 20 && z.isConnected) { // letters drawn as shapes
    await dire(t('Nous reconnaissons les chiffres, un par un…', 'We are recognising the digits, one by one…'));
    try { const l = FORMES.lire(lu.dessins, modeles ??= FORMES.modelesEcran()); if (l.length) lu = { lignes: l, formes: true }; } catch { /* stays "no text" */ }
  }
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
    } else {
      const r = lirePublic(lu.lignes, DERNIERE), info = { pdf: true, formes: !!lu.formes, doublons: r.doublons, ecartees: r.ecartees };
      if (!r.annees.length) { rate(t('Aucune cotisation par année n’a été reconnue.', 'No yearly contributions were recognised.'), [k]); return; }
      if (r.cotisation < 0) { prendre([], {}, k); colonnes = { k, rangs: r.annees, noms: r.colonnes, info }; } else prendre(r.annees.map((x) => ({ year: x.year, earnings: x.montants[r.cotisation] })), info, k);
    }
    location.hash = '#2';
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
  if (p === 'rrq') { recoit = rente = null; recues = {}; prestations = []; }
}
// ---------- 2. check ----------
const pourquoi = (r) => ({
  ecartee: t('Vue dans le relevé, mais pas comprise.', 'Seen in the statement, but not understood.'), doublon: t('Plusieurs lignes pour cette année : additionnez-les au besoin.', 'Several lines for this year: add them up if needed.'),
  incertain: t('Montant incertain : entrez-le.', 'Uncertain amount: enter it.'), loin: t('Loin des autres années, ou au-dessus du maximum.', 'Far from the other years, or above the maximum.'),
}[r]);
function pageVerifier() {
  if (colonnes) {
    const { k, rangs: lignes, noms, info } = colonnes;
    corps.innerHTML = `<p>${noms.length > 1 ? t('Votre relevé montre plusieurs montants par année.', 'Your statement shows several amounts per year.') : t('Voici les montants trouvés.', 'Here are the amounts found.')} ${k === 'rrq' ? t('Lequel est votre revenu de travail au RRQ ?', 'Which one is your work earnings under the QPP?') : t(`Lequel est ce que vous avez cotisé au ${nomRegime(k)} ?`, `Which one is what you contributed to the ${nomRegime(k)}?`)}</p><div class="actions">${noms.map((n, i) => `<button class="btn sec" data-col="${i}">${n ? `${esc(n)}<br>` : ''}${lignes.slice(0, 2).map((x) => `${x.year}${t(' :', ':')} ${x.montants[i] == null ? t('vide', 'empty') : argent(x.montants[i])}`).join('<br>')}</button>`).join('')}${L('aucun', t('Aucun : entrer à la main', 'None: enter by hand'))}</div>`;
    $$('[data-col]').forEach((b) => { b.onclick = () => { prendre(lignes.map((x) => ({ year: x.year, earnings: x.montants[+b.dataset.col] ?? null })), info, k); rendre(); }; });
    bouton('aucun', () => saisir([k]));
    return;
  }
  const a = D.avis, r = plan === 'rrq', trouve = bonnes().length, vues = D.lignes.filter((x) => a.raison[x.year]), autres = D.lignes.filter((x) => !a.raison[x.year]), plusAn = t('Ajouter une année', 'Add a year');
  const champ = (x) => `<label class="an"><span>${x.year}</span><input type="text" inputmode="decimal" autocomplete="off" data-an="${x.year}" aria-label="${r ? t('Revenu de', 'Earnings of') : t('Cotisation de', 'Contribution of')} ${x.year}" placeholder="${t('aucun', 'none')}" value="${x.earnings === null ? '' : argent(x.earnings)}"></label>`;
  const notes = [a.formes ? t('Dans ce PDF, les chiffres sont des dessins, reconnus à leur forme : comparez-les bien.', 'In this PDF, the digits are drawings, recognised by their shape: compare them closely.') : '', a.notees?.length ? S.entrer.pdfNotes(a.notees.join(', ')) : '', a.rpc ? S.entrer.pdfRpc(a.rpc) : ''].filter(Boolean);
  corps.innerHTML = `<h2>${t(`Vos cotisations au ${nomRegime(plan)}`, `Your contributions to the ${nomRegime(plan)}`)}</h2><p>${trouve ? `${trouve === 1 ? t('1 année trouvée', '1 year found') : t(`${trouve} années trouvées`, `${trouve} years found`)}. ${t('Comparez avec votre relevé. Touchez un montant pour le corriger.', 'Compare with your statement. Touch an amount to correct it.')}` : `${r ? t('Entrez le revenu inscrit pour chaque année.', 'Enter the earnings recorded for each year.') : t('Entrez ce que vous avez cotisé pour chaque année.', 'Enter what you contributed for each year.')} ${t('Laissez vide si vous n’avez pas cotisé.', 'Leave empty if you did not contribute.')}`}</p>
    ${vues.length ? `<h3>${t('À vérifier d’abord', 'To check first')}</h3><div class="doutes">${vues.map((x) => `${champ(x)}<p class="doux">${pourquoi(a.raison[x.year])}</p>`).join('')}</div><h3>${t('Les autres années', 'The other years')}</h3>` : ''}${notes.map((n) => `<p class="doux">${n}</p>`).join('')}
    <div class="annees">${autres.map(champ).join('')}</div><p id="concorde" class="doux" role="status"></p>${r ? sectionRente() : ''}
    ${actions(B('exact', t('C’est exact', 'This is correct')), B('plus-an', plusAn, true), a.pdf ? L('rien', t('Rien ne correspond : entrer à la main', 'Nothing matches: enter by hand')) : '')}`;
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
    i.onkeydown = (e) => { if (e.key === 'Enter') { const l = $$('[data-an]'); (l[l.indexOf(i) + 1] ?? $('#exact')).focus(); } };
  });
  if (a.pdf) bouton('rien', () => saisir([plan]));
  bouton('plus-an', () => {
    ouvrir(plusAn, `<p><label for="n-an">${t('Année', 'Year')}</label><input type="number" id="n-an" min="1966" max="${DERNIERE}"></p><p id="n-msg" role="status"></p>${actions(B('n-ok', t('Ajouter', 'Add')))}`);
    bouton('n-ok', () => {
      const y = +$('#n-an').value;
      if (!(Number.isInteger(y) && y >= 1966 && y <= DERNIERE) || D.lignes.some((x) => x.year === y)) { $('#n-msg').textContent = S.entrer.pdfAjoutMal; return; }
      D.lignes.push({ year: y, earnings: null }); D.lignes.sort((p, q) => p.year - q.year);
      dialogue.close(); pageVerifier(); $(`[data-an="${y}"]`).focus();
    });
  });
  bouton('exact', () => {
    const change = !D.confirme;
    D.confirme = true;
    if (change && plan === 'rrq' && rente?.estime) { rente = null; prestations = []; } // the estimate came from the earnings: to confirm again
    aller(plan === 'rrq' && !pretRente() ? '#rente' : '#3'); // already answered, and shown on this page: not asked again
  });
  total();
}

/** Second screen of step 2: one question, two answers, and our estimate to confirm. */
function pageRente() {
  const maintenant = new Date(), cetAn = maintenant.getFullYear(), ceMois = maintenant.getMonth() + 1, l = bonnes(dossiers.rrq), premier = Math.max(1967, Math.min(...l.map((x) => x.year)) + 1);
  if (recoit !== 'oui') {
    corps.innerHTML = `<p>${t('Votre rente de retraite du RRQ. Ni la rente de conjoint survivant, ni la Sécurité de la vieillesse.', 'Your QPP retirement pension. Not a surviving spouse’s pension, nor Old Age Security.')}</p>${actions(B('rente-non', t('Non, pas encore', 'No, not yet'), true), B('rente-oui', t('Oui, je la reçois', 'Yes, I receive it'), true))}`;
    bouton('rente-non', () => { recoit = 'non'; recues = {}; aller('#3'); });
    bouton('rente-oui', () => { recoit = 'oui'; rendre(); $('#r-an').focus(); });
    return;
  }
  const suite = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const [a0, m0] = rente ? rente.debut.split('-').map(Number) : [0, 7], g0 = rente?.age ?? 65, choisi = (x) => (x ? ' selected' : '');
  corps.innerHTML = `<div class="deux"><p><label for="r-an">${t('Depuis quelle année\u00a0?', 'Since what year?')}</label><select id="r-an"><option value="">${t('Choisir', 'Choose')}</option>${suite(cetAn - premier + 1, (i) => `<option${choisi(cetAn - i === a0)}>${cetAn - i}</option>`)}</select></p><p><label for="r-mois">${t('Depuis quel mois\u00a0?', 'Since what month?')}</label><select id="r-mois"><option value="7">${t('Je ne sais plus', 'I do not remember')}</option>${mois().map((m, i) => `<option value="${i + 1}"${choisi(rente && i + 1 === m0)}>${m}</option>`).join('')}</select></p></div>
    <p><label for="r-age">${t('À quel âge ?', 'At what age?')}</label><select id="r-age">${suite(13, (i) => `<option value="${60 + i}"${choisi(60 + i === g0)}>${60 + i}${t(' ans', '')}</option>`)}</select></p>
    ${ouTrouver()}<div id="r-estime" role="status"></div><div class="actions" id="r-actions"></div>`;
  const agir = (...b) => { $('#r-actions').innerHTML = b.join('') + L('r-retour', t('Je ne reçois pas encore ma rente', 'I do not receive my pension yet')); bouton('r-retour', () => { recoit = 'non'; rente = null; recues = {}; prestations = []; aller('#3'); }); };
  const maj = () => {
    const z = $('#r-estime'), an = +$('#r-an').value, m1 = +$('#r-mois').value, age = +$('#r-age').value;
    if (!an) { z.innerHTML = ''; agir(); return; }
    const debut = `${an}-${String(an === cetAn ? Math.min(m1, ceMois) : m1).padStart(2, '0')}`, e = renteCommencee(l, DONNEES, debut, age, cetAn), m = e && Math.round(e.actuel);
    const garder = (montant) => { rente = { debut, age, montant, estime: montant === m }; prestations = recuesDe(debut, montant); aller(anneesRecues().length ? '#recues' : '#3'); };
    const total = (x) => { const s = argent(recuesDe(debut, x).reduce((a, k) => a + k.amount, 0)); return t(`En tout, vous avez reçu environ ${s} depuis le début.`, `In all, you have received about ${s} since the start.`); };
    const entrer = (depart = m) => {
      z.innerHTML = `<p><label for="r-montant">${t('Combien recevez-vous par mois, avant impôt ?', 'How much do you receive per month, before tax?')}</label><input type="number" id="r-montant" min="1" inputmode="numeric" value="${depart ?? ''}"></p><p id="r-total">${depart ? total(depart) : ''}</p>`;
      agir(B('r-ok', t('C’est exact', 'This is correct')));
      const v = () => Number($('#r-montant').value), bon = () => v() > 0 && v() < 5000;
      $('#r-montant').oninput = () => { $('#r-ok').disabled = !bon(); $('#r-total').textContent = bon() ? total(v()) : ''; };
      $('#r-ok').disabled = !bon();
      bouton('r-ok', () => garder(v()));
    };
    if (!m || (rente && !rente.estime && rente.debut === debut && rente.age === age)) { entrer(rente?.montant ?? m); return; }
    z.innerHTML = `<p>${t('Selon vos revenus et la loi, votre rente est d’environ :', 'From your earnings and the law, your pension is about:')}</p><p class="valeur" id="r-valeur">${argent(m)}</p><p>${t('par mois aujourd’hui, avant impôt.', 'per month today, before tax.')} ${total(m)} ${t('Est-ce à peu près ça ?', 'Is that about right?')}</p>`;
    agir(B('r-oui', t('Oui, c’est ça', 'Yes, that is right')), B('r-corriger', t('Non, corriger le montant', 'No, correct the amount'), true));
    bouton('r-oui', () => garder(m));
    bouton('r-corriger', () => { entrer(); $('#r-montant').select(); });
  };
  for (const id of ['r-an', 'r-mois', 'r-age']) $('#' + id).onchange = maj;
  maj();
}

/** Optional, third screen of step 2: the real yearly amounts. A year left empty keeps our estimate, shown in grey. */
function pageRecues() {
  const est = new Map(estimeesDe(rente.debut, rente.montant).map((x) => [x.year, x.amount])), ans = anneesRecues().map((x) => x.year).reverse();
  corps.innerHTML = `<p><b>${t('Facultatif.', 'Optional.')}</b> ${t('Si vous avez vos relevés 2 de Retraite Québec, entrez le montant <b>C-4a</b> de chaque année (la rente de retraite, à la case C). C’est le total de l’année, avant impôt.', 'If you have your RL-2 slips from Retraite Québec, enter the amount <b>C-4a</b> for each year (the retirement pension, in box C). It is the total for the year, before tax.')}</p>
    <p>${t('En gris : notre estimation. Elle reste pour les années laissées vides.', 'In grey: our estimate. It stays for the years left empty.')}</p>
    <div class="annees">${ans.map((y) => `<label class="an"><span>${y}</span><input type="text" inputmode="decimal" autocomplete="off" data-recue="${y}" aria-label="${t('Montant C-4a de', 'C-4a amount of')} ${y}" placeholder="${argent(est.get(y))}" value="${y in recues ? argent(recues[y]) : ''}"></label>`).join('')}</div><p id="c-msg" role="status"></p>
    <p class="doux">${t('Vous n’avez plus vos relevés ? Retraite Québec les offre dans Mon dossier, et des copies des quatre années précédentes par la poste :', 'You no longer have your slips? Retraite Québec offers them in Mon dossier, and copies of the four previous years by mail:')} ${externe(RELEVE2, t('relevés d’impôt, Retraite Québec', 'tax slips, Retraite Québec'))}.</p>
    ${actions(B('c-ok', t('Continuer', 'Continue')))}`;
  const dire = (refus = '') => {
    const loin = ans.filter((y) => y in recues && (recues[y] < est.get(y) / 2 || recues[y] > est.get(y) * 2)).sort().join(', ');
    $('#c-msg').textContent = refus || (loin ? t(`Loin de notre estimation : ${loin}. Est-ce bien le total de l’année, et non d’un seul mois ? Si oui, continuez.`, `Far from our estimate: ${loin}. Is it really the total for the year, and not for one month? If so, continue.`) : '');
  };
  $$('[data-recue]').forEach((i) => {
    const y = +i.dataset.recue;
    i.onfocus = () => { i.value = recues[y] ?? ''; i.select(); };
    i.onblur = () => {
      const rien = i.value.trim() === '', v = rien ? null : nombre(i.value), bon = v !== null && v < MAX_RECUE;
      if (rien) delete recues[y]; else if (bon) recues[y] = v;
      prestations = recuesDe(rente.debut, rente.montant);
      i.value = y in recues ? argent(recues[y]) : '';
      dire(rien || bon ? '' : t(`Le montant entré pour ${y} n’est pas possible. Il n’a pas été gardé.`, `The amount entered for ${y} is not possible. It was not kept.`));
      marquer();
    };
    i.onkeydown = (e) => { if (e.key === 'Enter') { const l = $$('[data-recue]'); (l[l.indexOf(i) + 1] ?? $('#c-ok')).focus(); } };
  });
  bouton('c-ok', () => aller('#3'));
  dire();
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
  return t(`Depuis le début de votre rente, vous avez reçu ${tous ? '' : 'environ '}${r}. Malgré cela, la valeur est passée de ${a} à la fin de ${avant.an} à ${f} à la fin de ${fin.an}${depuis > 0 ? ', cotisations versées depuis comprises' : ''}.`,
    `Since your pension started, you have received ${tous ? '' : 'about '}${r}. Despite that, the value went from ${a} at the end of ${avant.an} to ${f} at the end of ${fin.an}${depuis > 0 ? ', including contributions paid since then' : ''}.`);
}
function resumes() {
  const b = S.bas, rrq = dossiers.rrq.confirme, { r, annees } = calcul();
  const manques = rrq ? [r.base.uncounted > 0 ? b.nonCompte(argent(r.base.uncounted)) : '', r.missing.length ? b.ignorees(r.missing.length) : '', r.years.some((y) => y.row.mga2 && y.earnings === y.row.mga) ? b.deuxieme : ''].filter(Boolean) : [];
  return confirmes().map((k) => {
    const c = k === 'rrq', R = RET[c ? 'base' : k], x = c ? { value: r.base.value, counted: r.base.counted, end: r.base.end, annees, rows: r.base.rows } : calculAutre(k);
    // pension started: what is left once the pensions received, and what they would have earned, are taken off
    const net = c && rente ? bilan(x.value, prestations, R, x.end) : null, reste = net ? net.solde : x.value, fin = t(`à la fin de ${x.end}`, `at the end of ${x.end}`), moins = (v) => `−\u00a0${argent(v)}`;
    const notes = c ? [...(net && prestations.some((y) => y.lu) ? [origineRecues()] : []), ...manques] : [t('Votre part seulement : nous n’avons pas de chiffre fiable pour celle de l’employeur.', 'Your share only: we have no reliable figure for the employer’s.'), ...(x.uncounted > 0 ? [t(`${argent(x.uncounted)} de cotisations ne sont pas comptés : nous avons les rendements du ${nomRegime(k)} de ${x.debut} à ${x.end} seulement.`, `${argent(x.uncounted)} of contributions are not counted: we have the ${nomRegime(k)} returns from ${x.debut} to ${x.end} only.`)] : [])];
    if (!x.annees.length) return { k, x: { ...x, net: false }, vide: true, phrase: t('Aucune de ces années ne peut être calculée.', 'None of these years can be calculated.'), notes };
    const p = periode(x.annees);
    return { k, x: { ...x, net: !!net }, notes, depasse: reste < 0, montee: net ? monteeMalgre(x, net.recu) : '', valeur: argent(Math.max(0, reste)),
      phrase: net ? t('De vos cotisations et de celles de l’employeur, après les rentes reçues, il reste :', 'Of your contributions and those of the employer, after the pensions received, there remains:')
        : c ? t(`Vos cotisations et celles de l’employeur, de ${p}, valent :`, `Your contributions and those of the employer, from ${p}, are worth:`) : t(`Vos cotisations, de ${p}, valent :`, `Your contributions, from ${p}, are worth:`),
      lignes: [{ c: [t('Cotisé', 'Contributed'), argent(x.counted)], puce: '#B3202E' }, { c: [t('Rendements du fonds', 'Returns of the fund'), argent(x.value - x.counted)], puce: '#2B5BA8' }, { c: [t(`Valeur totale, ${fin}`, `Total value, ${fin}`), argent(x.value)], fort: true },
        ...(net ? [{ c: [t('Rentes reçues', 'Pensions received'), moins(net.recu)] }, { c: [t('Rendements en moins depuis ces versements', 'Returns lost since these payments'), moins(x.value - net.recu - net.solde)] }, { c: [t(`Reste, ${fin}`, `Remaining, ${fin}`), argent(reste)], fort: true }] : []),
        { c: [t(`Rendement moyen par année, ${entre(x.annees[0], x.end)}`, `Average return per year, ${entre(x.annees[0], x.end)}`), pct(rendementMoyen(R, x.annees[0], x.end))] }] };
  });
}
const depasse = () => t('Les rentes reçues dépassent déjà la valeur des cotisations.', 'The pensions received already exceed the value of the contributions.');
const pasTotal = () => t('Ces montants ne s’additionnent pas : les régimes et les périodes diffèrent.', 'These amounts do not add up: the plans and the periods differ.');
const formule = () => t('Les régimes du secteur public promettent une rente calculée selon une formule. Ce chiffre ne dit pas ce que vous recevrez.', 'Public sector plans promise a pension calculated by formula. This figure does not say what you will receive.');
const PUCE = (c) => `<i class="puce" style="background:${c}"></i>`;
function pageResultat() {
  const liste = resumes();
  corps.innerHTML = `${nomDuRapport(' id="nom-rapport"')}${liste.map((q) => `<section data-regime="${q.k}"><h2>${nomRegime(q.k)}</h2><p>${q.phrase}</p>${q.vide ? '' : `<p class="valeur"${q.k === 'rrq' ? ' id="valeur"' : ''}>${q.valeur}</p>${q.depasse ? `<p>${depasse()}</p>` : ''}${q.montee ? `<p id="montee">${q.montee}</p>` : ''}${tab(null, q.lignes.map((l) => ({ ...l, c: [(l.puce ? PUCE(l.puce) : '') + l.c[0], l.c[1]] })), `compte-${q.k}`)}`}${q.notes.map((m) => `<p class="doux">${m}</p>`).join('')}${q.vide ? '' : annees2(q.k, q.x, q.x.net)}</section>`).join('')}${liste.length > 1 ? `<p class="doux" id="pas-total">${pasTotal()}</p>` : ''}
    ${actions(B('garder', t('Enregistrer ce rapport', 'Save this report')), A('#4', t('Continuer', 'Continue'), 'sec'), A('#detail', t('Voir le détail du calcul', 'See the calculation in detail'), 'lien'))}`;
  bouton('garder', enregistrer);
  brancherAnnees(liste.filter((q) => !q.vide).map((q) => [q.k, q.x]));
}
/** Two ways to keep the report: the PDF, or this browser. */
function enregistrer() {
  ouvrir(t('Enregistrer ce rapport', 'Save this report'), `<p><b>${t('En PDF :', 'As a PDF:')}</b> ${t('le rapport complet, avec toutes vos données et sans votre nom. Pour l’imprimer, le classer ou le montrer.', 'the full report, with all your data and without your name. To print it, file it or show it.')}</p><p><b>${t('Dans ce navigateur :', 'In this browser:')}</b> ${t('pour le rouvrir ici, le corriger ou le mettre à jour.', 'to open it again here, correct it or update it.')}</p><p id="p-msg" role="status"></p>${actions(B('p-pdf', t('Télécharger le PDF', 'Download the PDF')), B('p-ici', t('Garder dans ce navigateur', 'Keep in this browser'), true))}`);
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
      if (q.k === 'rrq' && rente) blocs.push({ texte: t(`Rente de retraite du RRQ : environ ${argent(rente.montant)} par mois aujourd’hui, avant impôt, reçue depuis ${moisAnnee(rente.debut)}, à partir de ${rente.age} ans${rente.estime ? ' (estimée selon les revenus et la loi)' : ''}.`, `QPP retirement pension: about ${argent(rente.montant)} a month today, before tax, received since ${moisAnnee(rente.debut)}, from age ${rente.age}${rente.estime ? ' (estimated from the earnings and the law)' : ''}.`) });
      blocs.push({ titre: q.x.net ? t('Ce qui reste, à la fin de chaque année', 'What remains, at the end of each year') : t('La valeur cumulée, à la fin de chaque année', 'The running value, at the end of each year') }, { texte: t(`En rouge : les cotisations. En bleu : les rendements${q.x.net ? ', moins les rentes reçues' : ''}.`, `In red: the contributions. In blue: the returns${q.x.net ? ', less the pensions received' : ''}.`), doux: true },
        { graphe: { argent, barres: evolution(q.x.rows, R, q.x.end, q.x.net ? prestations : []).map((y) => ({ an: y.year, rouge: Math.min(y.amount, y.value), bleu: Math.max(0, y.value - y.amount) })) } },
        { titre: t('Année par année', 'Year by year') }, { table: { petit: true, tete: T2.tete, larges: T2.tete.map((_, i) => (i ? 1.1 : 0.7)), lignes: [...T2.lignes, { c: T2.total, fort: true }] } }, ...T2.notes.map((m) => ({ texte: m, doux: true })));
    }
    blocs.push(...q.notes.map((m) => ({ texte: m, doux: true })));
  }
  if (liste.length > 1) blocs.push({ texte: pasTotal() });
  blocs.push({ titre: t('Une estimation, pas un solde', 'An estimate, not a balance') });
  if (rrq) {
    blocs.push({ texte: S.bas.pourquoiTxt }, { texte: t(`Votre part seule : ${argent(r.base.counted / 2)} cotisés, qui valent ${argent(r.base.value / 2)}${rente ? ' avant les rentes reçues' : ''}. Votre employeur doit payer autant que vous (Loi sur le régime de rentes du Québec, art. 52). À votre compte, vous avez payé les deux parts.`, `Your share alone: ${argent(r.base.counted / 2)} contributed, worth ${argent(r.base.value / 2)}${rente ? ' before the pensions received' : ''}. Your employer must pay as much as you (Loi sur le régime de rentes du Québec, s. 52). If you were self-employed, you paid both shares.`) });
    if (r.supp.counted > 0) blocs.push({ texte: t(`Régime supplémentaire, depuis 2019, compté à part : ${argent(r.supp.counted)} cotisés, qui valent ${argent(r.supp.value)}.`, `Additional plan, since 2019, counted separately: ${argent(r.supp.counted)} contributed, worth ${argent(r.supp.value)}.`) });
    if (rente) blocs.push({ texte: `${origineRecues()} ${S.recu.limites}`.trim() });
  }
  if (liste.some((q) => q.k !== 'rrq')) blocs.push({ texte: formule() });
  blocs.push({ titre: t('D’où viennent les rendements', 'Where the returns come from') });
  for (const q of liste.filter((y) => !y.vide)) for (const g of sourcesDe(q.k, q.x.annees[0], q.x.end)) blocs.push({ texte: `${nomRegime(q.k)}, ${entre(g.de, g.a)}${t(' :', ':')} ${g.nom}`, lien: g.url, doux: true });
  const origine = origines.every((a) => a.pdf) ? t(', à partir du relevé officiel', ', from the official statement') : origines.some((a) => a.ancien) ? '' : t(', à partir de montants entrés à la main', ', from amounts entered by hand');
  return pdfRapport({ langue: t('fr-CA', 'en-CA'), titre: t('Ce que valent les cotisations de retraite', 'What the pension contributions are worth'), sousTitre: t(`Rapport préparé le ${jour(aujourdhui())} sur monbasdelaine.org (version ${VERSION})${origine}. Sans nom.`, `Report prepared on ${jour(aujourdhui())} at monbasdelaine.org (version ${VERSION})${origine}. No name.`), pied: t('monbasdelaine.org : une estimation, pas un solde', 'monbasdelaine.org: an estimate, not a balance'), blocs });
}
/**
 * The account, one line a year from the first contribution to the last published return: what came in (a pension received counts as less than nothing),
 * the fund's return that year, what that year's money earned on average each year since, its value now, and the running total at the end of the year.
 * Money earns half of its first year's return, as everywhere else. The values now add up to the last running total.
 */
function compteAnnuel(k, x, net) {
  const R = RET[k === 'rrq' ? 'base' : k], revenus = new Map(dossiers.rrq.lignes.map((l) => [l.year, l.earnings])), lignes = [];
  let cumul = 0;
  for (let an = Math.min(...x.rows.map((y) => y.year)); an <= Math.max(x.end, ...x.rows.map((y) => y.year)); an++) {
    const y = x.rows.find((l) => l.year === an), fonds = R.find((l) => l.year === an)?.pct ?? null, compte = fonds !== null && an <= x.end;
    const verse = y?.amount ?? 0, pris = net && compte ? prestations.filter((p) => p.year === an).reduce((s, p) => s + p.amount, 0) : 0, flux = verse - pris;
    if (!compte) { if (y) lignes.push({ an, revenu: revenus.get(an) ?? null, verse, recu: 0, compte }); continue; }
    const gain = (cumul * fonds) / 100 + (flux * fonds) / 200; // what the fund made or lost that year, in dollars
    cumul += flux + gain;
    let f = 1 + fonds / 200;
    for (const l of R) if (l.year > an && l.year <= x.end) f *= 1 + l.pct / 100;
    lignes.push({ an, revenu: revenus.get(an) ?? null, verse, recu: pris, compte, fonds, gain, realise: flux ? (f ** (1 / (x.end - an + 0.5)) - 1) * 100 : null, actuelle: flux * f, cumul });
  }
  return lignes;
}
/** The table of the account, as text: the same on the screen and in the PDF. */
function rangs(k, x, net) {
  const c = k === 'rrq', n = entier, L2 = compteAnnuel(k, x, net), zero = pct(0, 0);
  const taux = (an) => pct(DONNEES.rates.find((l) => l.year === an)?.baseEmployee ?? null, 1, 3); // each one's rate, base plan
  const tete = [t('Année', 'Year'), ...(c ? [t('Revenu admissible', 'Pensionable earnings'), t('Taux de cotisation', 'Contribution rate')] : []), net ? t('Votre cotisation ou rente reçue (−)', 'Your contribution or pension received (−)') : t('Votre cotisation', 'Your contribution'), ...(c ? [t('Cotisation employeur', 'Employer contribution')] : []), t('Rendement du fonds', 'Return of the fund'), t('Gain ou perte', 'Gain or loss'), t('Valeur cumulée', 'Running value'), t('Rendement par année', 'Return per year'), t('Valeur actuelle', 'Present value')];
  const moi = (l) => (c ? l.verse / 2 : l.verse) - l.recu; // nothing that year: 0, never a blank
  const lignes = L2.map((l) => ({ an: l.an, compte: l.compte, c: [String(l.an), ...(c ? [n(l.revenu ?? 0), l.revenu ? taux(l.an) : zero] : []), n(moi(l)), ...(c ? [n(l.verse / 2)] : []), ...(l.compte ? [pct(l.fonds), n(l.gain), n(l.cumul), pct(l.realise) || zero, n(l.actuelle)] : ['', '', S.bas.nonValide, '', ''])] }));
  // dollars of different years do not add up: only the present values have a total
  const total = ['Total', ...tete.slice(1, -1).map(() => ''), n(L2.filter((l) => l.compte).reduce((p, l) => p + l.actuelle, 0))];
  const notes = [
    t(`Montants en dollars.${net ? ' Un montant négatif est une rente reçue.' : ''}${c ? ' Le taux de cotisation est celui du régime de base, pour vous comme pour l’employeur, sur le revenu au-dessus de l’exemption (3\u00a0500\u00a0$ depuis 1996).' : ''}`,
      `Amounts in dollars.${net ? ' A negative amount is a pension received.' : ''}${c ? ' The contribution rate is that of the base plan, for you as for the employer, on earnings above the exemption ($3,500 since 1996).' : ''}`),
    t(`Gain ou perte : ce que le fonds a rapporté ou perdu cette année-là, en dollars. Valeur cumulée : celle de l’année d’avant, plus les cotisations${net ? ', moins la rente reçue' : ''}, plus le gain ou moins la perte.`,
      `Gain or loss: what the fund earned or lost that year, in dollars. Running value: that of the year before, plus the contributions${net ? ', less the pension received' : ''}, plus the gain or less the loss.`),
    t(`Rendement par année : ce que l’argent de cette année-là a rapporté en moyenne, chaque année, jusqu’à la fin de ${x.end}. Valeur actuelle : ce que cet argent vaut à la fin de ${x.end}. Seules les valeurs actuelles s’additionnent : un dollar d’une année ne vaut pas un dollar d’une autre.${x.end === FIN ? ` Le rendement de ${FIN + 1} n’est pas encore publié.` : ''}`,
      `Return per year: what that year’s money earned on average, each year, to the end of ${x.end}. Present value: what that money is worth at the end of ${x.end}. Only present values add up: a dollar of one year is not worth a dollar of another.${x.end === FIN ? ` The ${FIN + 1} return is not published yet.` : ''}`)];
  return { tete, lignes, total, notes };
}
/** The graph and the whole account, one above the other: touch a year and the graph shows it. */
function annees2(k, x, net) {
  const { tete, lignes, total, notes } = rangs(k, x, net), td = (l) => l.map((v) => `<td>${v}</td>`).join(''), titre = t('Année par année', 'Year by year');
  return `<h2>${titre}</h2><p>${t('Touchez une année du tableau pour la voir sur le graphique.', 'Touch a year in the table to see it on the graph.')}</p><div data-graphe="${k}"><p class="dit" aria-live="polite"></p><div class="dessin"></div></div>
    <div class="defile" tabindex="0" role="region" aria-label="${nomRegime(k)}, ${titre}"><table class="serre" data-table="${k}"><thead><tr>${tete.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${lignes.map((l) => `<tr${l.compte ? ` data-annee="${l.an}"` : ''}>${td(l.compte ? [`<button aria-pressed="false">${l.an}</button>`, ...l.c.slice(1)] : l.c)}</tr>`).join('')}</tbody><tfoot><tr>${td(total)}</tr></tfoot></table></div>
    ${notes.map((m) => `<p class="doux">${m}</p>`).join('')}`;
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
          : `<b>${x.net ? t('Ce qui reste', 'What remains') : t('La valeur cumulée', 'The running value')}</b>, ${t('à la fin de chaque année.', 'at the end of each year.')}${x.net ? t(' En bleu : les rendements, moins les rentes reçues.', ' In blue: the returns, less the pensions received.') : ''}`;
      $('.dessin', g).innerHTML = graphique(y ? [y] : x.rows, R, x.end, !y && x.net ? prestations : []);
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
      ${r.supp.counted > 0 ? `<h2>${t('Le régime supplémentaire', 'The additional plan')}</h2><p>${t(`Depuis 2019, compté à part : ${argent(r.supp.counted)} cotisés, qui valent ${argent(r.supp.value)}.`, `Since 2019, counted separately: ${argent(r.supp.counted)} contributed, worth ${argent(r.supp.value)}.`)}</p>` : ''}
      <h2>${t('Et dans un REER ?', 'And in an RRSP?')}</h2><p>${A('#analyse', t('Lire l’analyse : le RRQ comparé à un REER', 'Read the analysis: the QPP compared with an RRSP'), 'lien')}</p>
      ${rente ? `${l.length ? `<h2>${t('Les rentes reçues', 'The pensions received')}</h2>${tab([t('Année', 'Year'), t('Reçu', 'Received'), 'Source'], l.map((y) => [y.year, argent(y.amount), y.lu ? t('Relevé 2', 'RL-2 slip') : t('Estimation', 'Estimate')]), 'recues')}${lienRecues()}` : ''}<h2>${t('Les limites de ce calcul', 'The limits of this calculation')}</h2><p>${origineRecues()} ${S.recu.limites}</p>` : ''}` : ''}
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
  return `<h2>${t(`Les rendements officiels du fonds, ${nomRegime(k)}`, `The fund’s official returns, ${nomRegime(k)}`)}</h2><p>${t('La moyenne est le taux qui, répété chaque année, donne la même croissance.', 'The average is the rate that, repeated every year, gives the same growth.')}</p><ul class="docs">${sourcesDe(k, de, a).map((g) => `<li>${entre(g.de, g.a)}${t(' :', ':')} ${externe(g.url, esc(g.nom))}</li>`).join('')}</ul>${tab([t('Année', 'Year'), t('Rendement du fonds', 'Return of the fund')], [...l].reverse().map((x) => [x.year, pct(x.pct)]))}`;
}
/** At the end of each year: all that was paid in so far, and what it was worth. A year's payments earn half of that year's return, as everywhere else. */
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
function graphique(rows, returns, fin, rentes = []) {
  const r = evolution(rows, returns, fin, rentes);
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

// ---------- the four steps ----------
const pretRente = () => !dossiers.rrq.confirme || recoit === 'non' || !!rente;
const ETAPES = [
  { nom: () => t('Relevés', 'Statements'), titre: () => t('Mes relevés', 'My statements'), page: pageReleve, libre: () => true, fait: () => entres().length > 0 || !!colonnes },
  { nom: () => t('Vérifier', 'Check'), titre: () => t('Est-ce exact ?', 'Is this correct?'), page: pageVerifier, libre: () => D.lignes.length > 0 || !!colonnes, fait: () => entres().length > 0 && entres().every((k) => dossiers[k].confirme) && pretRente() },
  { nom: () => t('Rapport', 'Report'), titre: () => t('Mon rapport', 'My report'), page: pageResultat, libre: () => confirmes().length > 0, fait: () => confirmes().length > 0 && pretRente() },
  { nom: () => t('Contribuer', 'Contribute'), titre: () => t('Contribuer', 'Contribute'), page: () => { corps.innerHTML = contribuer(confirmes().length ? A('#3', t('Revenir à mon rapport', 'Back to my report')) : A('#1', t('Commencer par mon relevé', 'Start with my statement'))); }, libre: () => true, fait: () => false },
];
// every other page: one way back, in the place of the steps
const texte = (f) => () => { corps.innerHTML = f(); };
const versPlus = () => ['#plus', S.plus.titre];
const PAGES = {
  rente: { etape: 2, titre: () => (recoit === 'oui' ? t('Votre rente du RRQ', 'Your QPP pension') : t('Recevez-vous déjà votre rente ?', 'Do you already receive your pension?')), page: pageRente, libre: () => dossiers.rrq.confirme },
  recues: { etape: 2, titre: () => t('Les rentes que vous avez reçues', 'The pensions you have received'), page: pageRecues, libre: () => dossiers.rrq.confirme && anneesRecues().length > 0 },
  aide: { retour: () => ['#1', ETAPES[0].titre()], titre: () => t('Obtenir mon relevé de cotisations', 'Get my statement of contributions'), page: pageAide },
  rapports: { retour: () => ['#1', ETAPES[0].titre()], titre: () => t('Mes rapports', 'My reports'), page: pageRapports },
  detail: { retour: () => ['#3', ETAPES[2].titre()], titre: () => t('Le détail du calcul', 'The calculation in detail'), page: pageDetail, libre: () => confirmes().length > 0 && pretRente() },
  analyse: { retour: () => (PAGES.detail.libre() ? ['#detail', PAGES.detail.titre()] : versPlus()), titre: () => t('Le RRQ comparé à un REER', 'The QPP compared with an RRSP'), page: texte(analyse) },
  plus: { retour: () => ['#1', t('Les étapes', 'The steps')], titre: () => S.plus.titre, page: texte(plus) },
  ...Object.fromEntries(Object.entries(SUJETS).map(([k, f]) => [`plus/${k}`, { retour: versPlus, titre: () => S.plus.s[k], page: () => { texte(f)(); if (k === 'deces') bouton('imprimer', imprimer); } }])),
  apropos: { retour: () => ['#1', t('Les étapes', 'The steps')], titre: () => S.apropos.titre, page: texte(apropos) },
  partage: { retour: () => ['#1', t('Les étapes', 'The steps')], titre: () => t('Quelqu’un vous a envoyé ce résultat', 'Someone sent you this result'), page: () => { corps.innerHTML = recu(location.hash.slice(1)); } },
};
const numero = (e, k) => (e.fait() ? `<span aria-hidden="true">✓</span><span class="cache">${k + 1}, ${t('fait', 'done')}</span>` : k + 1);
function marquer() { $$('#parcours > li').forEach((li, k) => { li.classList.toggle('fait', ETAPES[k].fait()); $('.num', li).innerHTML = numero(ETAPES[k], k); }); retenir(); }
function rendre() {
  if (dialogue.open) dialogue.close();
  $('#bulle').style.display = 'none';
  retenir();
  let nom = location.hash.slice(1), i = /^[1-4]$/.test(nom) ? +nom : 1;
  if (nom.startsWith('partage=')) nom = 'partage';
  let p = Object.hasOwn(PAGES, nom) ? PAGES[nom] : nom.startsWith('plus/') ? PAGES.plus : null;
  if (p?.libre && !p.libre()) { p = null; i = 3; }
  while (!p && !ETAPES[i - 1].libre()) i--;
  if (!p && i === 3 && !pretRente()) p = PAGES.rente; // no value before the pension question is answered
  if (p?.etape) i = p.etape;
  const e = p ?? ETAPES[i - 1], titre = e.titre(), retour = p?.retour?.();
  const pas = `<ol class="pas" id="parcours">${ETAPES.map((x, k) => { const ici = k + 1 === i, dedans = `<span class="num">${numero(x, k)}</span>${x.nom()}`; return `<li class="${ici ? 'ici' : ''}${x.fait() ? ' fait' : ''}">${x.libre() ? `<a href="#${k + 1}"${ici ? ' aria-current="step"' : ''}>${dedans}</a>` : `<span>${dedans}</span>`}</li>`; }).join('')}</ol>`;
  racine.innerHTML = `${!p && i === 1 ? `<section class="intro"><h2>${S.intro.titre}</h2><p>${S.intro.txt}</p></section>` : ''}${retour ? `<p class="pas"><a href="${retour[0]}">← ${retour[1]}</a></p>` : pas}<section class="feuille"><h1>${titre}</h1><div id="corps"></div></section>`;
  corps = $('#corps');
  e.page();
  for (const k of ['plus', 'apropos']) $(`header [href="#${k}"]`).toggleAttribute('aria-current', nom.split('/')[0] === k);
  document.title = e === ETAPES[0] ? S.app : `${S.app} - ${titre}`;
  scrollTo(0, 0);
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
