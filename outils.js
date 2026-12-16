// What every page of the site uses: the language, the formats, and the few forms things take on screen
// (text, table, red button, white button, link). Nothing here knows the person's data.
import { FR } from './strings.js';
import { EN } from './strings-en.js';
import { DONNEES } from './donnees.js';

// French at every opening; the other language is for the visit
export let langue = 'fr', S = FR;
export function choisirLangue(l) { langue = l; S = l === 'en' ? EN : FR; document.documentElement.lang = l === 'en' ? 'en-CA' : 'fr-CA'; }
/** A sentence in the language of the visit. Called while a page is drawn, never kept. */
export const t = (fr, en) => (langue === 'en' ? en : fr);
const loc = () => t('fr-CA', 'en-CA');

export const FIN = 2025, DERNIERE = DONNEES.rates.at(-1).year;
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const argent = (x) => new Intl.NumberFormat(loc(), { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 }).format(x);
/** A plain number, no cents, with a real minus sign and never "-0". */
export const entier = (v) => new Intl.NumberFormat(loc(), { maximumFractionDigits: 0 }).format(Math.round(v) || 0).replace('-', '−');
/** A percentage with `de` to `a` decimals. '' for null. */
export const pct = (v, de = 1, a = de) => (v === null ? '' : `${new Intl.NumberFormat(loc(), { minimumFractionDigits: de, maximumFractionDigits: a }).format(v).replace('-', '−')}${t(' %', '%')}`);
export const entre = (a, b) => (a === b ? `${a}` : `${a} ${t('à', 'to')} ${b}`);
export const periode = (a) => (a.length ? entre(a[0], a.at(-1)) : '');
export const moisAnnee = (m) => new Intl.DateTimeFormat(loc(), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-15`));
export const jour = (d) => (d ? new Intl.DateTimeFormat(loc(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d)) : '');
/** The twelve months, in the language of the visit. */
export const mois = () => Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(loc(), { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2020, i, 15))));
export const ICI = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
export const aujourdhui = () => `${ICI()}-${String(new Date().getDate()).padStart(2, '0')}`;

export const REGIMES = ['rrq', 'rregop', 'rrpe'];
export const nomRegime = (k) => (k === 'rrq' ? t('RRQ', 'QPP') : k.toUpperCase());

// The whole site is made of these: one title, text, tables, fields, then the actions, always last and in the same order:
// one red button, at most one white one, at most one link. No dropdowns.
export const externe = (u, texte) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${texte}</a>`;
export const actions = (...l) => `<div class="actions">${l.join('')}</div>`;
export const B = (id, texte, sec = false) => `<button class="btn${sec ? ' sec' : ''}" id="${id}">${texte}</button>`;
export const A = (href, texte, genre = '') => `<a${genre === 'lien' ? '' : ` class="btn${genre ? ' ' + genre : ''}"`} href="${href}">${texte}</a>`;
export const L = (id, texte) => `<button class="lien" id="${id}">${texte}</button>`;
export const liste = (l) => `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;
/** One kind of table. A row is its cells, or { c: cells, fort: true } for the one that matters. */
export const tab = (tete, lignes, id = '', genre = '') => `<table${id ? ` id="${id}"` : ''}${genre ? ` class="${genre}"` : ''}>${tete ? `<thead><tr>${tete.map((x) => `<th>${x}</th>`).join('')}</tr></thead>` : ''}<tbody>${lignes.map((x) => `<tr${x.fort ? ' class="fort"' : ''}>${(x.c ?? x).map((y) => `<td>${y}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
/** Phone numbers can be tapped; the call is the person's own act. */
export const tel = (x) => x.replace(/(?:1 )?\d{3} \d{3}-\d{4}/g, (n) => `<a class="tel" href="tel:+1${n.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '')}">${n}</a>`);
export const bouton = (id, f) => { $(`#${id}`).onclick = f; };

// The returns that count: never one seen only in an excerpt. RRPE after 2020 was seen in excerpts only, so its value stops there (DECISIONS 009 and 018)
const sur = (s) => s.filter((r) => ['lu', 'recoupe', 'concordant', 'reprise', 'provisoire'].includes(r.status));
/** A return counted but not read in a final official publication: marked with * wherever it shows (founder, 2026-12-16). */
export const provisoire = (r) => !!r && r.status !== 'lu';
export const RET = { base: sur(DONNEES.returns.base), supp: sur(DONNEES.returns.supp), rregop: sur(DONNEES.returns.rregop), rrpe: sur(DONNEES.returns.rrpe) };
