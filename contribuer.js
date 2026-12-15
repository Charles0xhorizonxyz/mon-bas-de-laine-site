// The last part of the report: the person may add their result to the public database. Everything that leaves is shown before, word for word.
import { construirePartage } from './anonyme.js';
import { etatEnvoi, envoyer } from './envoi.js';
import { t, $, argent, externe, actions, A, B, tab, liste } from './outils.js';

const BASE = 'https://charles0xhorizonxyz.github.io/mon-bas-de-laine-donnees/';
// the words for the answers allowed in anonyme.js, all optional
const annees = (d) => t(`Années ${d}`, `The ${d}s`);
const QUESTIONS = {
  naissance: () => [t('Vous êtes né ou née dans quelle décennie ?', 'In which decade were you born?'), [[1930, t('Avant 1940', 'Before 1940')], ...[1940, 1950, 1960, 1970, 1980, 1990].map((d) => [d, annees(d)]), [2000, t('2000 ou après', '2000 or later')]]],
  situation: () => [t('Votre situation', 'Your situation'), [['travail', t('Je travaille', 'I work')], ['rente', t('Je reçois ma rente du RRQ', 'I receive my QPP pension')], ['autre', t('Autre situation', 'Other situation')]]],
  travail: () => [t('Le travail que vous avez fait le plus longtemps', 'The work you have done the longest'), [['bureau', t('Bureau et administration', 'Office and administration')], ['sante', t('Santé et services sociaux', 'Health and social services')], ['education', t('Éducation et garde d’enfants', 'Education and child care')], ['construction', 'Construction'], ['usine', t('Usine, transport et entrepôt', 'Factory, transport and warehouse')], ['commerce', t('Commerce, restauration et services', 'Retail, restaurants and services')], ['autonome', t('Travail autonome', 'Self-employment')], ['autre', t('Autre travail', 'Other work')]]],
};
const SOURCES = () => ({ pdf: t('Relevé lu dans le PDF', 'Statement read from the PDF'), corrige: t('Relevé lu dans le PDF, puis corrigé', 'Statement read from the PDF, then corrected'), main: t('Montants entrés à la main', 'Amounts entered by hand'), ancien: t('Données de la première version du site', 'Data from the first version of the site') });
export const SANS_REPONSE = { naissance: '', situation: '', travail: '', rente: '' };
const voirBase = () => `<a class="btn sec" href="${BASE}" target="_blank" rel="noopener noreferrer">${t('Voir la base de données', 'See the database')}</a>`;

/**
 * Draws the step. resultat: { premiereAnnee, cotise, valeur, source, net } of the RRQ, or null. reponses: the answers so far, changed here and kept by the caller.
 * deja: this report was already added. rapports: is there any report. ajoute(): what the caller does once it is added.
 */
export function pageContribuer(corps, { resultat, reponses, deja, rapports, ajoute, dans = false }) {
  const H = dans ? 'h3' : 'h2'; // inside the report, its titles are one level down
  const etat = etatEnvoi(location.hostname), essai = etat === 'essai' ? `<p id="essai"><b>${t('Essai : rien n’est envoyé.', 'Trial: nothing is sent.')}</b> ${t('Le reste de la page est comme sur le vrai site.', 'The rest of the page is as on the real site.')}</p>` : '', retour = rapports ? A('#2', t('Revenir à mon rapport', 'Back to my report')) : A('#1', t('Commencer par mon relevé', 'Start with my statement'));
  if (etat === 'bientot') {
    corps.innerHTML = `<p><b>${t('Bientôt.', 'Coming soon.')}</b> ${t('Vous pourrez ajouter votre résultat, sans votre nom, à une base de données ouverte à tous.', 'You will be able to add your result, without your name, to a database open to everyone.')}</p>
      <p>${t('Pour l’instant, rien n’est envoyé. Vous n’avez rien à faire.', 'For now, nothing is sent. There is nothing for you to do.')}</p>${dans ? '' : actions(retour)}`;
    return;
  }
  if (deja) {
    corps.innerHTML = `${essai}<${H} id="merci">${t('Merci beaucoup', 'Thank you very much')}</${H}><p>${t('Votre résultat est dans la base de données. Votre geste rend ces chiffres plus solides, pour tout le monde.', 'Your result is in the database. What you did makes these figures stronger, for everyone.')}</p>${dans ? `<p><a href="${BASE}" target="_blank" rel="noopener noreferrer">${t('Voir la base de données', 'See the database')}</a></p>` : actions(retour, voirBase())}`;
    return;
  }
  const intro = `<p>${t('Seul, votre résultat vous renseigne. Ensemble, nos résultats montrent ce que valent vraiment nos cotisations, à côté des rentes que nous recevons.', 'On its own, your result informs you. Together, our results show what our contributions are really worth, beside the pensions we receive.')}</p>`;
  if (!resultat) {
    corps.innerHTML = `${intro}<p id="rien-a-partager">${rapports ? t('Pour l’instant, seul un résultat du RRQ peut être ajouté.', 'For now, only a QPP result can be added.') : t('Pour ajouter le vôtre, commencez par votre relevé.', 'To add yours, start with your statement.')}</p>${dans ? `<p><a href="${BASE}" target="_blank" rel="noopener noreferrer">${t('Voir la base de données', 'See the database')}</a></p>` : actions(A('#1', rapports ? t('Ajouter mon relevé du RRQ', 'Add my QPP statement') : t('Charger mon relevé', 'Load my statement')), voirBase())}`;
    return;
  }
  const choix = (id) => { const [titre, opts] = QUESTIONS[id](); return `<p><label for="${id}">${titre}</label><select id="${id}"><option value="">${t('Je préfère ne pas répondre', 'I prefer not to answer')}</option>${opts.map(([k, n]) => `<option value="${k}"${reponses[id] === String(k) ? ' selected' : ''}>${n}</option>`).join('')}</select></p>`; };
  corps.innerHTML = `${intro}${essai}<${H}>${t('Pourquoi partager', 'Why share')}</${H}>${liste([
    `<b>${t('Des chiffres réels.', 'Real figures.')}</b> ${t('Ils viennent des relevés de vraies personnes, pas de moyennes théoriques.', 'They come from real people’s statements, not from theoretical averages.')}`,
    `<b>${t('Une base ouverte à tous.', 'A database open to all.')}</b> ${t('Les citoyens, les journalistes, les chercheurs et les élus peuvent la consulter et la vérifier.', 'Citizens, journalists, researchers and elected officials can consult it and check it.')}`,
    `<b>${t('Une vue d’ensemble.', 'An overall view.')}</b> ${t('Elle montre ce que valent les cotisations et ce que versent les rentes, pour beaucoup de personnes et de métiers.', 'It shows what contributions are worth and what pensions pay, for many people and kinds of work.')}`])}
    <p>${t('Cette base n’existe que par les personnes qui y participent. Chaque résultat la rend plus juste, et un groupe de moins de 5 personnes n’est jamais montré : le vôtre peut faire la différence. C’est sans votre nom, gratuit et libre. Si vous le faites, nous vous en sommes vraiment reconnaissants.', 'This database exists only through the people who take part. Each result makes it more accurate, and a group of fewer than 5 people is never shown: yours can make the difference. It is without your name, free and your choice. If you do it, we are truly grateful.')}</p>
    <${H}>${t('Exactement ce qui sera partagé', 'Exactly what will be shared')}</${H}><div id="public"></div><p>${t('Rien d’autre. Jamais votre nom, votre employeur, votre relevé, votre rapport PDF ni vos revenus par année.', 'Nothing else. Never your name, your employer, your statement, your PDF report or your yearly earnings.')}</p>
    <${H}>${t('Quelques questions, si vous voulez', 'A few questions, if you like')}</${H}>${choix('naissance')}${choix('situation')}<p id="z-rente"><label for="rente" id="l-rente"></label><input type="number" id="rente" min="0" inputmode="numeric" value="${reponses.rente}"></p>${choix('travail')}
    <${H}>${t('Où ça va', 'Where it goes')}</${H}><p>${t(`Dans une ${externe(BASE, 'base de données publique')}. Tout le monde peut la lire et la télécharger. Comme rien ne dit quelle ligne est la vôtre, elle ne pourra pas être retirée.`, `Into a ${externe(BASE, 'public database')}. Everyone can read it and download it. Since nothing says which line is yours, it cannot be removed.`)}</p><p id="m-envoi" role="status"></p>
    ${dans ? `<p>${B('envoyer', t('Ajouter mon résultat à la base de données', 'Add my result to the database'), true)}</p><p><a href="${BASE}" target="_blank" rel="noopener noreferrer">${t('Voir la base de données', 'See the database')}</a></p>` : actions(B('envoyer', t('Ajouter mon résultat à la base de données', 'Add my result to the database')), voirBase())}`;
  let partage = null;
  const maj = () => {
    const { situation } = reponses, avec = situation === 'travail' || situation === 'rente', dit = (k) => (reponses[k] ? QUESTIONS[k]()[1].find(([v]) => String(v) === reponses[k])[1] : t('Sans réponse', 'Not answered')), environ = (v) => `${t('Environ', 'About')} ${argent(v)}`;
    const montant = reponses.rente === '' ? null : Number(reponses.rente), bon = !avec || montant === null || (montant > 0 && montant < 5000);
    partage = bon ? construirePartage({ regime: 'rrq', ...resultat, annee: new Date().getFullYear(), renteMensuelle: avec ? montant : null, naissance: reponses.naissance ? Number(reponses.naissance) : null, situation: situation || null, travail: reponses.travail || null }) : null;
    $('#z-rente').hidden = !avec;
    $('#l-rente').textContent = situation === 'rente' ? t('Votre rente du RRQ, par mois, avant impôt ($)', 'Your QPP pension, per month, before tax ($)') : t('La rente prévue à 65 ans selon votre relevé, par mois ($)', 'The pension expected at 65 on your statement, per month ($)');
    $('#envoyer').disabled = !partage;
    $('#public').innerHTML = !partage ? `<p>${bon ? t('Ce résultat est trop petit pour être ajouté.', 'This result is too small to be added.') : t('Vérifiez le montant de la rente.', 'Check the amount of the pension.')}</p>`
      : tab(null, [[t('Régime', 'Plan'), t('RRQ', 'QPP')], [t('Début des cotisations', 'Start of contributions'), annees(partage.decennie)], [t('Cotisé, employeur compris', 'Contributed, employer included'), environ(partage.cotise)], [resultat.net ? t('Valeur estimée, avant les rentes reçues', 'Estimated value, before the pensions received') : t('Valeur estimée', 'Estimated value'), environ(partage.valeur)], ['Source', SOURCES()[partage.source]],
        [t('Naissance', 'Birth'), dit('naissance')], [t('Situation', 'Situation'), dit('situation')], ...(avec ? [[situation === 'rente' ? t('Rente reçue, par mois', 'Pension received, per month') : t('Rente prévue, par mois', 'Pension expected, per month'), partage.rente === null ? t('Sans réponse', 'Not answered') : environ(partage.rente)]] : []), [t('Travail', 'Work'), dit('travail')], [t('Année de l’ajout', 'Year added'), partage.annee]]);
  };
  for (const id of ['naissance', 'situation', 'travail']) $(`#${id}`).onchange = (e) => { reponses[id] = e.target.value; maj(); };
  $('#rente').oninput = (e) => { reponses.rente = e.target.value; maj(); };
  maj();
  $('#envoyer').onclick = async (e) => {
    const b = e.currentTarget, m = $('#m-envoi');
    if (!partage || b.disabled) return;
    b.disabled = true; m.textContent = t('Un instant…', 'One moment…');
    const ok = etat === 'essai' || await envoyer(partage);
    if (ok) ajoute(); else if (b.isConnected) { b.disabled = false; m.textContent = t('L’envoi n’a pas fonctionné. Essayez plus tard.', 'Sending did not work. Try again later.'); }
  };
}
