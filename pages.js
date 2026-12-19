// The pages that are the same for everyone: learn more, about, the analysis, and a result received by link.
// Each one returns its HTML; none of them reads the person's data.
import { DONNEES } from './donnees.js';
import { commeReer, HYP } from './rente.js';
import { S, t, FIN, RET, argent, pct, entre, esc, externe, actions, A, B, liste, tab, tel } from './outils.js';

const INITIATIVE = () => externe('https://0xhorizon.xyz', '0xhorizon'), DEPOT = 'https://github.com/Charles0xhorizonxyz/mon-bas-de-laine-site';
const officiel = (u) => `<p>${externe(u, S.official)}</p>`;

// ---------- learn more: one page per subject ----------
/** "En savoir plus": every subject on one page, one after the other, with a search box at the top. Each subject is a section; its own titles go one level down. */
export function plus() {
  const bas = (h) => h.replace(/<(\/?)h2([ >])/g, '<$1h3$2');
  const sujets = Object.entries(S.plus.s).map(([k, n]) => [k, n, SUJETS[k]()]); // the comparison with an RRSP (analyse) is out for now (2026-12-18)
  return `<p>${S.plus.intro}</p><p><label for="cherche">${t('Chercher dans ces pages', 'Search these pages')}</label><input type="search" id="cherche" autocomplete="off" placeholder="${t('Par exemple : décès, rendement, loi', 'For example: death, return, law')}"></p><p id="trouves" class="doux" role="status"></p>
    ${sujets.map(([k, n, h]) => `<section class="sujet" id="sujet-${k}"><h2>${n}</h2>${bas(h)}</section>`).join('')}`;
}
export const SUJETS = {
  loi() {
    const l = S.comprendre.loi;
    return `<p>${l.intro}</p>${l.citations.map(([c, a, u]) => `<blockquote>${c}<br>${externe(u, a)}</blockquote>`).join('')}<p>${l.lecture}</p><p class="doux">${l.source}</p>`;
  },
  proche() {
    const p = S.releves.proche;
    return `<p>${p.intro}</p><ol>${p.vivant.map((x) => `<li>${tel(x)}</li>`).join('')}</ol><p class="doux">${p.vivantNote}</p><p id="vivant-rente">${p.vivantRente}</p>${officiel('https://www.retraitequebec.gouv.qc.ca/')}`;
  },
  deces() {
    const p = S.releves.proche, r = S.releves;
    return `<p>${p.droitsIntro}</p><h3 id="droits">${p.droitsTitre}</h3><ul>${p.droits.map(([titre, texte]) => `<li><b>${titre}</b> ${texte}</li>`).join('')}</ul><p>${p.droitsNote}</p>${officiel('https://www.retraitequebec.gouv.qc.ca/')}<p class="doux">${externe(p.droitsLien, p.droitsSource)}</p>
      <h3 id="cotisations-deces">${p.lettreTitre2}</h3><p>${p.lettrePourquoi}</p><p>${p.deces}</p><ol>${p.etapes.map((x) => `<li>${tel(x)}</li>`).join('')}</ol><p>${p.conjoint}</p><p class="doux">${p.source}</p>${officiel(p.lien)}
      <h3>${r.lettreTitre}</h3><pre class="lettre">${esc(p.lettre)}</pre><p class="doux">${r.lettreNote}</p>${actions(B('imprimer', r.imprimerBtn))}
      <h3 id="ensuite">${p.ensuiteTitre}</h3><ul>${p.ensuite.map(([titre, texte]) => `<li><b>${titre}</b> ${texte}</li>`).join('')}</ul><p class="doux">${externe(p.ensuiteLien, p.ensuiteSource)}</p>`;
  },
  documents() {
    return `<p>${S.plus.documentsTxt}</p><ul>${S.plus.documents.map(([n, u]) => `<li>${externe(u, n)}</li>`).join('')}</ul><p class="doux">${S.comprendre.dq} ${S.comprendre.ipc}</p>`;
  },
  rendements() {
    const r = S.regimesTab, R = DONNEES.returns, k = Object.keys(r.cols), v = (s, y) => { const x = R[s].find((z) => z.year === y), txt = pct(x?.pct ?? null) + (x && x.status !== 'lu' ? '*' : ''), u = x && R.sources[x.source]?.url; return u ? externe(u, txt) : txt; }; // each figure: its official source
    const sources = [...new Set(k.flatMap((s) => R[s].map((x) => x.source)).filter(Boolean))];
    return `<p>${r.intro}</p><p class="doux">${t('Chaque rendement mène à sa source officielle.', 'Each return leads to its official source.')}</p><div class="defile" tabindex="0" role="region" aria-label="${S.plus.s.rendements}">${tab([t('Année', 'Year'), ...k.map((s) => r.cols[s])], Array.from({ length: FIN - 1965 }, (_, i) => 1966 + i) /* oldest year first, as every table (founder, 2026-12-19) */.map((y) => [y, ...k.map((s) => v(s, y))]), 'rendements', 'serre')}</div>
      <p class="doux">${t('* Pas encore lu dans une publication finale : provisoire, concordant avec une moyenne ou vu en extrait (voir les sources plus bas).', '* Not yet read in a final publication: provisional, consistent with an average or seen in an excerpt (see the sources below).')}</p><p class="doux">${r.ccqNote}</p><p>${r.sansCaisse}</p><p>${r.manque}</p><p class="doux">${S.bas.frais}</p>
      <h2>${r.sources}</h2><ul>${sources.map((s) => { const st = [...new Set(k.flatMap((c) => R[c].filter((x) => x.source === s).map((x) => S.comprendre.statut[x.status])))].join(', '); return `<li>${externe(R.sources[s].url, esc(R.sources[s].name))} (${st})</li>`; }).join('')}</ul>`;
  },
  methode() {
    const b = S.bas, P = S.plus;
    return `<h2>${b.mode}</h2><ol>${b.modeTxt.map((x) => `<li>${x}</li>`).join('')}</ol><h2>${P.methodeHyp}</h2>${liste(b.hypTxt)}<h2>${P.methodeManque}</h2>${liste(b.ilManqueTxt)}<h2>${P.methodeRecu}</h2><p>${S.recu.estime}</p>
      <h2>${t('Nos chiffres', 'Our figures')}</h2><p><b>${b.mesure}${t(' :', ':')}</b> ${b.mesureTxt}</p><p><b>${b.manque}${t(' :', ':')}</b> ${b.manqueTxt}</p><p class="doux">${b.frais}</p>`;
  },
  comprendre: () => S.comprendre.rows.map(([h, x]) => `<h2>${h}</h2><p>${x}</p>`).join(''),
};
export function imprimer() {
  document.body.classList.add('impression'); print(); document.body.classList.remove('impression');
}

export function apropos() {
  const a = S.apropos;
  return `<h2>${a.qui}</h2><p>${a.quiTxt(INITIATIVE())}</p><h2>${a.hyp}</h2>${liste(S.bas.hypTxt)}<p>${A('#plus/methode', a.hypPlus, 'lien')}</p><h2>${a.code}</h2><p>${a.codeTxt}</p><p>${externe(DEPOT, a.codeLien)}</p><h2>${a.joindre}</h2><p>${a.joindreTxt(INITIATIVE())}</p>`;
}

// ---------- a result someone sent by link, from the first version of the site ----------
export function recu(hash) {
  let d = null;
  try { const o = JSON.parse(decodeURIComponent(hash.slice('partage='.length))), n = /^(\d{4}) (?:à|to) (\d{4})$/.exec(o.n); d = { v: Number.isFinite(o.v) ? o.v : null, c: Number.isFinite(o.c) ? o.c : null, n }; } catch { /* unreadable link */ }
  const l = d ? [...(d.n ? [[t('Période', 'Period'), entre(d.n[1], d.n[2])]] : []), ...(d.c !== null ? [[t('Cotisations comptées', 'Contributions counted'), argent(d.c)]] : [])] : [];
  return `${!d || (d.v === null && !l.length) ? `<p>${t('Ce lien ne peut pas être lu.', 'This link cannot be read.')}</p>`
    : `${d.v !== null ? `<p>${t('Ce que valent ses cotisations au régime de base du RRQ :', 'What their contributions to the QPP base plan are worth:')}</p><p class="valeur">${argent(d.v)}</p>` : ''}${l.length ? tab(null, l) : ''}<p>${t('Une estimation, pas un solde.', 'An estimate, not a balance.')}</p>`}${actions(A('#1', t('Voir le mien', 'See mine')))}`;
}

// ---------- the analysis: the QPP beside an RRSP ----------
const EVALUATION = 'https://www.retraitequebec.gouv.qc.ca/en/publications/our-programs/quebec-pension-plan/actuarial-valuations', ETUDE = 'https://www.erudit.org/en/journals/ae/2013-v89-n2-ae01383/1024886ar/';
const LOI = 'https://www.legisquebec.gouv.qc.ca/fr/document/lc/R-9';
/** What each figure of the analysis rests on, and how well we know it. */
const sourcesAnalyse = () => [
  [t('Rendements passés du fonds', 'The fund’s past returns'), t('Retraite Québec, réponse LAI-ADM-22-001', 'Retraite Québec, answer LAI-ADM-22-001'), 'https://www.retraitequebec.gouv.qc.ca/sites/default/files/SiteCollectionDocuments/RetraiteQuebec/loi-acces-information/demande-acces/LAI-ADM-22-001.pdf', t('Lu en entier, 1966 à 2019. Les années suivantes : voir En savoir plus.', 'Read in full, 1966 to 2019. Later years: see Learn more.')],
  [t('Taux et plafonds', 'Rates and ceilings'), 'Données Québec, Régime de rentes du Québec', 'https://www.donneesquebec.ca/recherche/dataset/regime-de-rentes-du-quebec', t('Lu.', 'Read.')],
  [t('Règle de calcul de la rente', 'How the pension is calculated'), t('Godbout, Trudel et St-Cerny, 2013', 'Godbout, Trudel and St-Cerny, 2013'), ETUDE, t('Lu en partie. Avec les plafonds officiels, elle donne 1 441,25 $ par mois pour une carrière complète au maximum.', 'Read in part. With the official ceilings, it gives $1,441.25 a month for a full career at the maximum.')],
  [t('Rendement par génération', 'Return by generation'), t('la même étude', 'the same study'), ETUDE, t('Tableau 2 et conclusion lus.', 'Table 2 and conclusion read.')],
  [t('Rentes moyennes en 2026', 'Average pensions in 2026'), t('Gouvernement du Québec, 17 novembre 2026', 'Government of Québec, November 17, 2026'), 'https://www.quebec.ca/nouvelles/actualites/details/regime-de-rentes-du-quebec-une-hausse-annoncee-pour-plus-de-23-millions-de-beneficiaires-en-janvier-2027-73079', t('Lu.', 'Read.')],
  [t('Rendement minimum', 'Minimum return'), t('Banque du Canada, obligations à rendement réel', 'Bank of Canada, real return bonds'), 'https://www.bankofcanada.ca/rates/interest-rates/canadian-bonds/', t('Lu le 13 décembre 2026.', 'Read on December 13, 2026.')],
  [t('Rendement prévu, espérance de vie, partage des prestations', 'Expected return, life expectancy, split of benefits'), t('Retraite Québec, évaluation actuarielle du RRQ au 31 décembre 2024', 'Retraite Québec, actuarial valuation of the QPP at December 31, 2024'), EVALUATION, t('Lu en partie : hypothèses, prestations, rendements de 2022 à 2024.', 'Read in part: assumptions, benefits, returns from 2022 to 2024.')],
  [t('Taux de cotisation et marge', 'Contribution rate and margin'), t('Retraite Québec, rapport modifiant cette évaluation', 'Retraite Québec, report amending this valuation'), EVALUATION, t('Lu en partie.', 'Read in part.')],
  [t('Rendement prévu du RPC', 'Expected return of the CPP'), t('Actuaire en chef du Canada, 32e rapport sur le RPC', 'Chief Actuary of Canada, 32nd report on the CPP'), 'https://www.osfi-bsif.gc.ca/en/oca/actuarial-reports/actuarial-report-32nd-canada-pension-plan-revised-version', t('Lu en partie.', 'Read in part.')],
];
/** Typical careers, computed on the spot from the same data. */
export function analyse() {
  const carriere = (k) => DONNEES.rates.filter((x) => x.year >= 1979 && x.year <= FIN).map((x) => ({ year: x.year, earnings: x.mga * k }));
  const cas = [[t('Revenu au maximum', 'Earnings at the maximum'), 1], [t('Revenu à la moitié du maximum', 'Earnings at half the maximum'), 0.5]].map(([n, k]) => [n, commeReer(carriere(k), DONNEES, RET, 'employee', null), commeReer(carriere(k), DONNEES, RET, 'both', null)]);
  const [, seul, deux] = cas[0], p2 = (x) => pct(x, 0, 2), fort = (x) => `<b>${x}</b>`, comme = t('Comme un REER', 'Like an RRSP'), partSeule = t('Avec votre part seule', 'With your share alone'), laRente = t('La rente du RRQ', 'The QPP pension');
  const valuation = externe(EVALUATION, t('évaluation actuarielle du RRQ', 'actuarial valuation of the QPP'));
  return `<p>${t('Cette page compare deux façons de verser la même somme : comme un REER, et comme le RRQ. Dans un REER, la personne reçoit toute la valeur de ce qui a été versé. La loi prévoit autre chose pour le RRQ : il verse une rente calculée selon les revenus de travail, pas selon la valeur des cotisations (art. 120).', 'This page compares two ways of paying out the same amount: like an RRSP, and like the QPP. With an RRSP, the person receives the full value of what was paid in. The law provides something else for the QPP: it pays a pension calculated from work earnings, not from the value of the contributions (s. 120).')}</p>
    <h2>${t('Deux carrières complètes', 'Two full careers')}</h2><p>${t(`De 1979 à ${FIN}, retraite à 65 ans. Montants par mois, en dollars d’aujourd’hui.`, `From 1979 to ${FIN}, retirement at 65. Amounts per month, in today’s dollars.`)}</p><p>${t('Nous comptons toutes les cotisations versées pour la personne : les siennes et celles de l’employeur, qui doit payer autant', 'We count all the contributions paid for the person: their own and those of the employer, who must pay as much')} (${externe(`${LOI}#se:52`, t('art. 52', 's. 52'))}).</p>
    ${cas.map(([n, x, y]) => `<h3>${n}</h3>${tab(['', t('Obligations', 'Bonds'), t('Fonds', 'Fund')], [{ c: [comme, argent(y.obligations), argent(y.fonds)], fort: true }, [partSeule, argent(x.obligations), argent(x.fonds)], { c: [laRente, argent(x.mensuel), argent(x.mensuel)], fort: true }])}`).join('')}
    <h2>${t(`Et si une personne vit jusqu’à ${HYP.long} ans ?`, `What if a person lives to ${HYP.long}?`)}</h2><p>${t(`Pour que personne ne manque d’argent, la même valeur peut être versée jusqu’à ${HYP.long} ans. Pour un revenu au maximum, au rendement prévu du fonds, cela donne par mois :`, `So that no one runs out of money, the same value can be paid out until age ${HYP.long}. For earnings at the maximum, at the fund’s expected return, that gives per month:`)}</p>${tab(null, [{ c: [comme, argent(deux.long)], fort: true }, [partSeule, argent(seul.long)], { c: [laRente, argent(seul.mensuel)], fort: true }], 'long')}
    <p>${fort(t(`C’est encore plus que la rente du RRQ, même jusqu’à ${HYP.long} ans.`, `That is still more than the QPP pension, even to age ${HYP.long}.`))} ${t('Avec votre part seule, c’est un peu moins. Au décès, ce qui reste va à la succession, comme dans un REER.', 'With your share alone, it is a little less. At death, what is left goes to the estate, as with an RRSP.')}</p>
    <h2>${t('Le rendement pendant la retraite', 'The return during retirement')}</h2><p>${t('L’argent d’un REER continue de croître pendant qu’il est versé. Nous montrons deux rendements, au-dessus de la hausse des prix :', 'Money in an RRSP keeps growing while it is paid out. We show two returns, above the rise in prices:')}</p>
    ${liste([`${fort(t(`Le minimum, ${p2(HYP.obligations)} :`, `The minimum, ${p2(HYP.obligations)}:`))} ${t('les obligations fédérales protégées contre l’inflation', 'federal bonds protected against inflation')} (${externe('https://www.bankofcanada.ca/rates/interest-rates/canadian-bonds/', t('Banque du Canada', 'Bank of Canada'))}, ${t('10 décembre 2026', 'December 10, 2026')}). ${t('Une équipe payée pour gérer un fonds vise plus que cela.', 'A team paid to manage a fund aims for more than that.')}`,
      `${fort(t(`Le rendement prévu du fonds du RRQ, ${p2(HYP.fonds)} :`, `The expected return of the QPP fund, ${p2(HYP.fonds)}:`))} ${t(`selon l’${valuation}, 2,3 % jusqu’en 2027, puis 4,3 %, après les frais de gestion. Sur 23 ans, cela revient à 3,9 % par année. Le fonds du RPC prévoit à peu près la même chose : 4,05 %.`, `according to the ${valuation}, 2.3% until 2027, then 4.3%, after management fees. Over 23 years, that comes to 3.9% a year. The CPP fund expects about the same: 4.05%.`)}`])}
    <p>${t(`Le versement dure ${HYP.jusqua - 65} ans : à 65 ans, au Québec, un homme peut s’attendre à vivre encore 21,3 ans et une femme 24 ans (même évaluation).`, `The payments last ${HYP.jusqua - 65} years: at 65, in Québec, a man can expect to live another 21.3 years and a woman 24 years (same valuation).`)}</p>
    <h2>${t('Toutes les générations ne sont pas égales', 'Not all generations are equal')}</h2><p>${t('Les premières personnes retraitées ont reçu beaucoup plus que la valeur de leurs cotisations. Celles d’après en reçoivent moins.', 'The first retirees received much more than the value of their contributions. Those after them receive less.')} ${externe(ETUDE, t('Une étude universitaire de 2013', 'A 2013 university study'))} ${t('le montre, année par année.', 'shows it, year by year.')}</p>
    <h2>${t('Et l’invalidité, et les survivants ?', 'What about disability and survivors?')}</h2><p>${t('Les cotisations paient aussi ces protections. Un REER, non. Au RRQ, 86 % des prestations de base vont aux rentes de retraite', 'Contributions also pay for these protections. An RRSP does not. In the QPP, 86% of base benefits go to retirement pensions')} (${valuation}, 2025). ${t('En ne gardant que cette part, une carrière au maximum donne encore', 'Keeping only that share, a career at the maximum still gives')} <b id="reste">${argent(deux.fonds * HYP.retraite)}</b> ${t(`par mois au rendement prévu du fonds, et ${argent(deux.obligations * HYP.retraite)} à celui des obligations. La rente du RRQ : ${argent(seul.mensuel)}. Avec votre part seule : ${argent(seul.fonds * HYP.retraite)} et ${argent(seul.obligations * HYP.retraite)}.`, `a month at the fund’s expected return, and ${argent(deux.obligations * HYP.retraite)} at that of the bonds. The QPP pension: ${argent(seul.mensuel)}. With your share alone: ${argent(seul.fonds * HYP.retraite)} and ${argent(seul.obligations * HYP.retraite)}.`)}</p>
    <h2>${t('La marge du régime', 'The plan’s margin')}</h2><p>${t('Selon Retraite Québec, un taux de cotisation de 10,48 % suffit à payer les rentes promises. En 2026, le taux est passé de 10,80 % à 10,60 %. Les cotisations baissent ainsi de 410 millions de dollars dès 2026.', 'According to Retraite Québec, a contribution rate of 10.48% is enough to pay the promised pensions. In 2026, the rate went from 10.80% to 10.60%. Contributions drop by $410 million as of 2026.')}</p>
    <p>${t('Selon la loi, toute hausse des rentes doit venir avec une hausse des cotisations', 'Under the law, any increase in pensions must come with an increase in contributions')} (${externe(`${LOI}#se:218_4`, t('Loi sur le régime de rentes du Québec, art. 218.4', 'Loi sur le régime de rentes du Québec, s. 218.4'))}). ${t('Seule l’Assemblée nationale peut changer cette règle.', 'Only the National Assembly can change this rule.')}</p>
    <p>${t('La marge qui reste est mince : 0,12 point de pourcentage. Elle ne suffit pas à verser à chaque personne toute la valeur de ses cotisations', 'The margin left is thin: 0.12 percentage points. It is not enough to pay each person the full value of their contributions')} (${externe(EVALUATION, t('rapport qui modifie l’évaluation', 'report amending the valuation'))}).</p>
    <h2>${t('Ce que cette comparaison laisse de côté', 'What this comparison leaves out')}</h2>${liste([t(`La rente du RRQ est versée à vie, même après ${HYP.jusqua} ans. Un REER peut s’épuiser, mais ce qui reste au décès va à la succession.`, `The QPP pension is paid for life, even after ${HYP.jusqua}. An RRSP can run out, but what is left at death goes to the estate.`), t('Une partie des cotisations a servi à payer les rentes des générations d’avant. Verser toute la valeur à chaque personne demande donc de l’argent nouveau.', 'Part of the contributions paid the pensions of earlier generations. Paying each person the full value therefore takes new money.'), t('Les rendements passés sont avant certains frais du fonds, au moins jusqu’en 2019. Un rendement prévu n’est pas garanti.', 'Past returns are before some of the fund’s expenses, at least until 2019. An expected return is not guaranteed.')])}
    <h2>${t('Nos sources', 'Our sources')}</h2><ul id="sources">${sourcesAnalyse().map(([quoi, nom, u, etat]) => `<li>${fort(`${quoi}${t(' :', ':')}`)} ${externe(u, nom)}. <span class="doux">${etat}</span></li>`).join('')}</ul>`;
}
