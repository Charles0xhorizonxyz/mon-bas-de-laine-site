// The last part of the report: the person may add their result to the public database. Everything that leaves is shown before, word for word.
import { construirePartage } from './anonyme.js';
import { etatEnvoi, envoyer, retirer } from './envoi.js';
import { t, $, argent, externe, actions, A, B, tab, liste, entier, pct } from './outils.js';

const BASE = '#base';
// the words for the answers allowed in anonyme.js, all optional
const annees = (d) => t(`Années ${d}`, `The ${d}s`);
const QUESTIONS = {
  naissance: () => [t('Vous êtes né ou née dans quelle décennie ?', 'In which decade were you born?'), [[1930, t('Avant 1940', 'Before 1940')], ...[1940, 1950, 1960, 1970, 1980, 1990].map((d) => [d, annees(d)]), [2000, t('2000 ou après', '2000 or later')]]],
  situation: () => [t('Votre situation', 'Your situation'), [['travail', t('Je travaille', 'I work')], ['rente', t('Je reçois ma rente du RRQ', 'I receive my QPP pension')], ['autre', t('Autre situation', 'Other situation')]]],
  travail: () => [t('Le travail que vous avez fait le plus longtemps', 'The work you have done the longest'), [['bureau', t('Bureau et administration', 'Office and administration')], ['sante', t('Santé et services sociaux', 'Health and social services')], ['education', t('Éducation et garde d’enfants', 'Education and child care')], ['construction', 'Construction'], ['usine', t('Usine, transport et entrepôt', 'Factory, transport and warehouse')], ['commerce', t('Commerce, restauration et services', 'Retail, restaurants and services')], ['autonome', t('Travail autonome', 'Self-employment')], ['autre', t('Autre travail', 'Other work')]]],
};
const SOURCES = () => ({ pdf: t('Relevé lu dans le PDF', 'Statement read from the PDF'), corrige: t('Relevé lu dans le PDF, puis corrigé', 'Statement read from the PDF, then corrected'), main: t('Montants entrés à la main', 'Amounts entered by hand'), ancien: t('Données de la première version du site', 'Data from the first version of the site') });
export const SANS_REPONSE = { naissance: '', situation: '', travail: '', rente: '' };
/** The years exactly as they will be shared, rounded: the report's columns, in its order. */
const TETE_ANNEES = () => [t('Année', 'Year'), t('Revenu admissible', 'Pensionable earnings'), t('Taux de cotisation', 'Contribution rate'), t('Votre cotisation', 'Your contribution'), t('Part de l’employeur (ou 2e part)', 'Employer’s share (or 2nd share)'), t('Total versé', 'Total paid in'), t('dont régime supplémentaire', 'of which additional plan'), t('Rente reçue', 'Pension received'), t('Valeur actuelle', 'Present value'), t('Rendement du fonds', 'Return of the fund'), t('Rendement annualisé cumulé', 'Cumulative annualized return'), t('Gain ou perte', 'Gain or loss'), t('Valeur cumulée', 'Running value')];
const tableAnnees = (l) => `<div class="defile" tabindex="0" role="region" aria-label="${t('Vos années, arrondies', 'Your years, rounded')}"><table class="serre" id="public-annees"><thead><tr>${TETE_ANNEES().map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${l.map((a) => `<tr>${[String(a.an), entier(a.revenu), pct(a.taux, 1, 3), entier(a.cotisation), entier(a.part_employeur), entier(a.total_verse), entier(a.dont_supplementaire), entier(a.rente_recue), ...(a.valeur_actuelle === null ? ['', '', '', '', ''] : [entier(a.valeur_actuelle), pct(a.rendement_fonds), pct(a.rendement_cumule), entier(a.gain), entier(a.valeur_cumulee)])].map((v) => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const voirBase = () => `<a class="btn sec" href="${BASE}">${t('Voir la base de données', 'See the database')}</a>`;

/**
 * Draws the step. resultat: { premiereAnnee, cotise, valeur, source, net } of the RRQ, or null. reponses: the answers so far, changed here and kept by the caller.
 * deja: this report was already added. rapports: is there any report. ajoute(): what the caller does once it is added.
 */
export function pageContribuer(corps, { resultat, reponses, deja, rapports, ajoute, dans = false, codes = null, source = 'rapport', retire = () => {}, refaire = () => {}, reprise = false, retiree = false }) {
  const H = dans ? 'h3' : 'h2'; // inside the report, its titles are one level down
  const etat = etatEnvoi(location.hostname), essai = etat === 'essai' ? `<p id="essai"><b>${t('Essai : rien n’est envoyé.', 'Trial: nothing is sent.')}</b> ${t('Le reste de la page est comme sur le vrai site.', 'The rest of the page is as on the real site.')}</p>` : '', retour = rapports ? A('#2', t('Revenir à mon rapport', 'Back to my report')) : A('#1', t('Commencer par mon relevé', 'Start with my statement'));
  if (etat === 'bientot') {
    corps.innerHTML = `<p><b>${t('Bientôt.', 'Coming soon.')}</b> ${t('Vous pourrez ajouter votre résultat, sans votre nom, à une base de données ouverte à tous.', 'You will be able to add your result, without your name, to a database open to everyone.')}</p>
      <p>${t('Pour l’instant, rien n’est envoyé. Vous n’avez rien à faire.', 'For now, nothing is sent. There is nothing for you to do.')}</p>${dans ? '' : actions(retour)}`;
    return;
  }
  if (deja) {
    corps.innerHTML = `${essai}<${H} id="merci">${t('Merci beaucoup', 'Thank you very much')}</${H}><p>${t('Votre résultat est dans la base de données. Votre geste rend ces chiffres plus solides, pour tout le monde.', 'Your result is in the database. What you did makes these figures stronger, for everyone.')}</p><p>${t('Vos chiffres ont changé ? Mettez votre résultat à jour : votre ligne est remplacée, pas ajoutée une deuxième fois. Vous pouvez aussi le retirer.', 'Your figures changed? Update your result: your line is replaced, not added a second time. You can also withdraw it.')}</p><p id="m-retrait" role="status"></p>${actions(B('refaire', t('Mettre à jour mon résultat', 'Update my result')), B('retirer', t('Retirer mon résultat', 'Withdraw my result'), true), `<a href="${BASE}">${t('Voir la base de données', 'See the database')}</a>`)}`;
    $('#refaire').onclick = refaire;
    $('#retirer').onclick = async (e) => {
      const b = e.currentTarget, m = $('#m-retrait');
      b.disabled = true; m.textContent = t('Un instant…', 'One moment…');
      const ok = etat === 'essai' || (codes && await retirer((await codes()).cle));
      if (ok) retire(); else if (b.isConnected) { b.disabled = false; m.textContent = t('Le retrait n’a pas fonctionné. Essayez plus tard.', 'The withdrawal did not work. Try again later.'); }
    };
    return;
  }
  const intro = `<p>${t('Seul, votre résultat vous renseigne. Ensemble, nos résultats montrent ce que valent vraiment nos cotisations, à côté des rentes que nous recevons.', 'On its own, your result informs you. Together, our results show what our contributions are really worth, beside the pensions we receive.')}</p>`;
  if (!resultat) {
    corps.innerHTML = `${intro}<p id="rien-a-partager">${rapports ? t('Pour l’instant, seul un résultat du RRQ peut être ajouté.', 'For now, only a QPP result can be added.') : t('Pour ajouter le vôtre, commencez par votre relevé.', 'To add yours, start with your statement.')}</p>${dans ? `<p><a href="${BASE}">${t('Voir la base de données', 'See the database')}</a></p>` : actions(A('#1', rapports ? t('Ajouter mon relevé du RRQ', 'Add my QPP statement') : t('Charger mon relevé', 'Load my statement')), voirBase())}`;
    return;
  }
  const choix = (id) => { const [titre, opts] = QUESTIONS[id](); return `<p><label for="${id}">${titre}</label><select id="${id}"><option value="">${t('Je préfère ne pas répondre', 'I prefer not to answer')}</option>${opts.map(([k, n]) => `<option value="${k}"${reponses[id] === String(k) ? ' selected' : ''}>${n}</option>`).join('')}</select></p>`; };
  corps.innerHTML = `${retiree ? `<p id="retire"><b>${t('Votre résultat a été retiré de la base de données.', 'Your result was withdrawn from the database.')}</b></p>` : ''}${intro}${essai}<${H}>${t('Pourquoi partager', 'Why share')}</${H}>${liste([
    `<b>${t('Des chiffres réels.', 'Real figures.')}</b> ${t('Ils viennent des relevés de vraies personnes, pas de moyennes théoriques.', 'They come from real people’s statements, not from theoretical averages.')}`,
    `<b>${t('Une base ouverte à tous.', 'A database open to all.')}</b> ${t('Les citoyens, les journalistes, les chercheurs et les élus peuvent la consulter et la vérifier.', 'Citizens, journalists, researchers and elected officials can consult it and check it.')}`,
    `<b>${t('Une vue d’ensemble.', 'An overall view.')}</b> ${t('Elle montre ce que valent les cotisations et ce que versent les rentes, pour beaucoup de personnes et de métiers.', 'It shows what contributions are worth and what pensions pay, for many people and kinds of work.')}`])}
    <p>${t('Cette base n’existe que par les personnes qui y participent. Chaque résultat la rend plus juste, et un groupe de moins de 5 personnes n’est jamais montré : le vôtre peut faire la différence. C’est sans votre nom, gratuit et libre. Si vous le faites, nous vous en sommes vraiment reconnaissants.', 'This database exists only through the people who take part. Each result makes it more accurate, and a group of fewer than 5 people is never shown: yours can make the difference. It is without your name, free and your choice. If you do it, we are truly grateful.')}</p>
    <${H}>${t('Exactement ce qui sera partagé', 'Exactly what will be shared')}</${H}><div id="public"></div><p id="annees-dit">${t('Et chaque année de votre rapport, toutes ses colonnes, arrondies : le revenu au 1 000 $ près, votre cotisation et celle de l’employeur au 50 $ près, les autres montants au 100 $ près.', 'And each year of your report, all its columns, rounded: earnings to the nearest $1,000, your contribution and the employer’s to the nearest $50, the other amounts to the nearest $100.')}</p><div id="public-ans"></div><p id="reconnaitre"><b>${t('À savoir :', 'Good to know:')}</b> ${t('une suite d’années de revenus ressemble à peu de suites. Une personne qui a vu votre relevé pourrait reconnaître votre ligne, même arrondie.', 'a run of yearly earnings looks like few others. Someone who has seen your statement could recognise your line, even rounded.')}</p><p>${t('Rien d’autre. Jamais votre nom, votre numéro de client, votre employeur, votre relevé ni votre rapport PDF.', 'Nothing else. Never your name, your client number, your employer, your statement or your PDF report.')}</p>
    <${H}>${t('Une question, si vous voulez', 'One question, if you like')}</${H}><p>${t('La décennie de naissance, la situation et la rente viennent de votre relevé et de votre rapport.', 'The decade of birth, the situation and the pension come from your statement and your report.')}</p>${choix('travail')}
    <${H}>${t('Où ça va', 'Where it goes')}</${H}><p>${t(`Dans une ${`<a href="${BASE}">base de données publique</a>`}. Tout le monde peut la lire et la télécharger. Rien n’y dit quelle ligne est la vôtre. Le fichier lui-même est sur ${externe('https://github.com/Charles0xhorizonxyz/mon-bas-de-laine-donnees', 'GitHub')} : chaque ajout, mise à jour ou retrait y reste visible.`, `Into a ${`<a href="${BASE}">public database</a>`}. Everyone can read it and download it. Nothing there says which line is yours. The file itself is on ${externe('https://github.com/Charles0xhorizonxyz/mon-bas-de-laine-donnees', 'GitHub')}: every addition, update or withdrawal stays visible there.`)}</p><p>${source === 'client' ? t('<b>Le code anonyme</b> sert à une seule chose : une personne, une ligne. Votre appareil le fabrique à partir de votre numéro de client, sans le garder ni l’envoyer ; notre relais le brouille ensuite avec une clé secrète. Si vous partagez de nouveau, même d’un autre appareil ou avec un relevé plus récent, votre ligne est mise à jour au lieu d’être ajoutée deux fois, et vous pouvez la retirer. Sans cette clé, personne ne peut relier le code à vous.', '<b>The anonymous code</b> is for one thing only: one person, one line. Your device makes it from your client number, without keeping or sending it; our relay then scrambles it with a secret key. If you share again, even from another device or with a newer statement, your line is updated instead of added twice, and you can withdraw it. Without that key, no one can link the code to you.') : t('<b>Le code anonyme</b> sert à une seule chose : une personne, une ligne. Il est tiré au hasard pour ce rapport, puis brouillé par notre relais avec une clé secrète. Si vous partagez de nouveau depuis ce rapport, votre ligne est mise à jour au lieu d’être ajoutée deux fois, et vous pouvez la retirer.', '<b>The anonymous code</b> is for one thing only: one person, one line. It is drawn at random for this report, then scrambled by our relay with a secret key. If you share again from this report, your line is updated instead of added twice, and you can withdraw it.')}</p><p id="m-envoi" role="status"></p>
    ${dans ? `<p>${B('envoyer', t('Ajouter mon résultat à la base de données', 'Add my result to the database'), true)}</p><p><a href="${BASE}">${t('Voir la base de données', 'See the database')}</a></p>` : actions(B('envoyer', reprise ? t('Mettre à jour mon résultat dans la base de données', 'Update my result in the database') : t('Ajouter mon résultat à la base de données', 'Add my result to the database')), voirBase())}`;
  let partage = null;
  const maj = () => {
    const { situation } = reponses, avec = situation === 'travail' || situation === 'rente', dit = (k) => (reponses[k] ? QUESTIONS[k]()[1].find(([v]) => String(v) === reponses[k])[1] : t('Sans réponse', 'Not answered')), environ = (v) => `${t('Environ', 'About')} ${argent(v)}`;
    const montant = reponses.rente === '' ? null : Number(reponses.rente), bon = !avec || montant === null || (montant > 0 && montant < 5000);
    partage = bon ? construirePartage({ regime: 'rrq', ...resultat, annee: new Date().getFullYear(), renteMensuelle: avec ? montant : null, naissance: reponses.naissance ? Number(reponses.naissance) : null, situation: situation || null, travail: reponses.travail || null }) : null;
    $('#envoyer').disabled = !partage;
    $('#public-ans').innerHTML = partage ? tableAnnees(partage.annees) : '';
    $('#public').innerHTML = !partage ? `<p>${bon ? t('Ce résultat est trop petit pour être ajouté.', 'This result is too small to be added.') : t('Vérifiez le montant de la rente.', 'Check the amount of the pension.')}</p>`
      : tab(null, [[t('Régime', 'Plan'), t('RRQ', 'QPP')], [t('Début des cotisations', 'Start of contributions'), annees(partage.decennie)], [t('Cotisé, employeur compris', 'Contributed, employer included'), environ(partage.cotise)], [resultat.net ? t('Valeur estimée, avant les rentes reçues', 'Estimated value, before the pensions received') : t('Valeur estimée', 'Estimated value'), environ(partage.valeur)], ['Source', SOURCES()[partage.source]],
        [t('Naissance', 'Birth'), dit('naissance')], [t('Situation', 'Situation'), dit('situation')], ...(situation === 'rente' ? [[t('Rente reçue, par mois', 'Pension received, per month'), partage.rente === null ? t('Sans réponse', 'Not answered') : environ(partage.rente)]] : []), [t('Travail', 'Work'), dit('travail')], [t('Année de l’ajout', 'Year added'), partage.annee], [t('Code anonyme', 'Anonymous code'), source === 'client' ? t('tiré de votre numéro de client, rendu illisible', 'made from your client number, made unreadable') : t('propre à ce rapport', 'belonging to this report')]]);
  };
  $('#travail').onchange = (e) => { reponses.travail = e.target.value; maj(); };
  maj();
  const envoi = async (choix = null) => {
    const b = $('#envoyer'), m = $('#m-envoi');
    if (!partage || b.disabled) return;
    b.disabled = true; m.textContent = t('Un instant…', 'One moment…');
    const r = etat === 'essai' ? 'ajoute' : codes ? await envoyer({ partage, ...(await codes()), choix }) : false;
    if (r === 'meme' && b.isConnected) { // the same statement is already in the database: the person says whether it is theirs
      m.innerHTML = `<b>${t('Un résultat tiré du même relevé est déjà dans la base.', 'A result from the same statement is already in the database.')}</b> ${t('L’avez-vous déjà partagé, depuis un autre appareil ou un autre rapport ?', 'Did you already share it, from another device or another report?')}${B('meme-oui', t('Oui, le remplacer', 'Yes, replace it'), true)}${B('meme-non', t('Non, c’est une autre personne', 'No, it is another person'), true)}`;
      $('#meme-oui').onclick = () => { b.disabled = false; envoi('remplacer'); };
      $('#meme-non').onclick = () => { b.disabled = false; envoi('nouveau'); };
      return;
    }
    if (r) ajoute(); else if (b.isConnected) { b.disabled = false; m.textContent = t('L’envoi n’a pas fonctionné. Essayez plus tard.', 'Sending did not work. Try again later.'); }
  };
  $('#envoyer').onclick = () => envoi();
}
