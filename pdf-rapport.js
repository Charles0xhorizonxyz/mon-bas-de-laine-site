// The report as a PDF, written by hand: text, tables, bars and links, with the fonts every PDF reader has. The sock is drawn from logo.js itself. Pure: no DOM, no network, no dependency.
import { LOGO } from './logo.js';
const L = 612, H = 792, M = 42, BAS = 56; // Letter, in points
const ROUGE = '0.702 0.125 0.180', BLEU = '0.169 0.357 0.659', BRUN = '0.200 0.137 0.118', DOUX = '0.420 0.341 0.306', LIGNE = '0.906 0.847 0.765';
// Helvetica and Helvetica-Bold widths, characters 32 to 126 (Adobe's published metrics)
const W1 = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const W2 = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
const AUTRES = { '’': [0x92, 222, 278], '–': [0x96, 556, 556], '«': [0xAB, 556, 556], '»': [0xBB, 556, 556], '“': [0x93, 333, 500], '”': [0x94, 333, 500], 'œ': [0x9C, 944, 944], 'Œ': [0x8C, 1000, 1000], '…': [0x85, 1000, 1000], ' ': [0xA0, 278, 278] };
const propre = (t) => String(t).replace(/[  ]/g, ' ').replace(/−/g, '–').replace(/\s*\n\s*/g, ' ');
/** The width of a text in points. */
export function largeur(t, taille, gras = false) {
  let w = 0;
  for (const c of propre(t)) {
    const a = AUTRES[c], k = (a ? 0 : c.normalize('NFD').charCodeAt(0)) - 32;
    w += a ? a[gras ? 2 : 1] : (gras ? W2 : W1)[k] ?? 556;
  }
  return (w * taille) / 1000;
}
/** The text as a PDF string, plain ASCII, accents as octal codes. */
const chaine = (t) => `(${[...propre(t)].map((c) => {
  const n = AUTRES[c]?.[0] ?? c.codePointAt(0);
  return n > 255 ? '?' : n < 32 || n > 126 ? `\\${n.toString(8).padStart(3, '0')}` : '\\()'.includes(c) ? `\\${c}` : c;
}).join('')})`;
function couper(t, taille, gras, large) {
  const l = [];
  let ici = '';
  for (const m of propre(t).split(' ')) { const essai = ici ? `${ici} ${m}` : m; if (ici && largeur(essai, taille, gras) > large) { l.push(ici); ici = m; } else ici = essai; }
  return ici ? [...l, ici] : l;
}
const n2 = (v) => String(+(+v).toFixed(3)), teinte = (h) => (h.length === 4 ? h.replace(/[0-9a-f]/gi, '$&$&') : h).match(/[0-9a-f]{2}/gi).map((x) => n2(parseInt(x, 16) / 255)).join(' ');
/** An SVG path (M, L, C, Q, Z in absolute points) as PDF drawing operators. */
function trace(d) {
  const o = [];
  let x = 0, y = 0;
  for (const [, c, reste] of d.matchAll(/([MLCQZ])([^MLCQZ]*)/g)) {
    const p = (reste.match(/-?[\d.]+/g) ?? []).map(Number);
    if (c === 'Z') o.push('h');
    else if (c === 'Q') { const [a, b, u, v] = p; o.push(`${[x + (2 * (a - x)) / 3, y + (2 * (b - y)) / 3, u + (2 * (a - u)) / 3, v + (2 * (b - v)) / 3, u, v].map(n2).join(' ')} c`); } else o.push(`${p.map(n2).join(' ')} ${{ M: 'm', L: 'l', C: 'c' }[c]}`);
    if (p.length) [x, y] = p.slice(-2);
  }
  return o.join(' ');
}
/** The sock of the site, its top left corner at x, y, as high as asked: every shape of the logo, in the same order and colours. */
function logo(x, y, haut) {
  const [, , , h] = LOGO.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number), k = haut / h, o = [`q ${n2(k)} 0 0 ${n2(-k)} ${n2(x)} ${n2(y)} cm`];
  const decoupe = LOGO.match(/<clipPath[^>]*><path d="([^"]+)"/)[1];
  for (const [tout, nom] of LOGO.replace(/<defs>.*?<\/defs>/, '').matchAll(/<\/?(g|path|rect)\b[^>]*>/g)) {
    if (nom === 'g') { o.push(tout[1] === '/' ? 'Q' : `q ${trace(decoupe)} W n`); continue; }
    const a = (q) => tout.match(new RegExp(` ${q}="([^"]*)"`))?.[1], fond = a('fill'), trait = a('stroke');
    o.push([fond && fond !== 'none' ? `${teinte(fond)} rg` : '', trait ? `${teinte(trait)} RG ${n2(a('stroke-width'))} w` : '', nom === 'rect' ? `${['x', 'y', 'width', 'height'].map((q) => n2(a(q) ?? 0)).join(' ')} re` : trace(a('d')), fond && fond !== 'none' ? (trait ? 'B' : 'f') : 'S'].filter(Boolean).join(' '));
  }
  return [...o, 'Q'].join('\n');
}
/**
 * blocs, in order: { titre }, { texte, doux?, lien? }, { valeur }, { table: { tete?, lignes: [{ c: [text], fort? }], larges?, petit? } },
 * { graphe: { barres: [{ an, rouge, bleu }], argent } }, { legende: [['rouge' or 'bleu', text]] }, { page: true }. → Uint8Array
 */
export function pdfRapport({ titre, sousTitre, pied, blocs, langue = 'fr-CA' }) {
  // a link looks like one, red and underlined; the site's address, wherever a line names it, is one
  const souligne = (x, y0, w) => R(x, y0 - 1.6, w, 0.5, ROUGE);
  const ligne = (l, x, y0, taille, couleur) => {
    const i = l.indexOf('monbasdelaine.org');
    if (i < 0) { T(l, x, y0, taille, { couleur }); return; }
    const a = l.slice(0, i), s = l.slice(i, i + 17), x1 = x + largeur(a, taille), w = largeur(s, taille);
    if (a) T(a, x, y0, taille, { couleur });
    T(s, x1, y0, taille, { couleur: ROUGE }); souligne(x1, y0, w);
    if (l.slice(i + 17)) T(l.slice(i + 17), x1 + w, y0, taille, { couleur });
    p.liens.push([x1, y0 - 2, x1 + w, y0 + taille, 'https://monbasdelaine.org/']);
  };
  const pages = [];
  let p, y;
  const T = (t, x, yy, taille, { gras, serif, couleur = BRUN } = {}) => { p.s.push(`BT /${serif ? 'F3' : gras ? 'F2' : 'F1'} ${taille} Tf ${couleur} rg 1 0 0 1 ${x.toFixed(2)} ${yy.toFixed(2)} Tm ${chaine(t)} Tj ET`); };
  const R = (x, yy, w, h, c) => { if (w > 0 && h > 0) p.s.push(`${c} rg ${x.toFixed(2)} ${yy.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`); };
  const page = () => { p = { s: [], liens: [] }; pages.push(p); for (let x = 0, k = 0; x < L; x += 15, k++) R(x, H - 10, 12, 4, k % 2 ? BLEU : ROUGE); y = H - 40; };
  const place = (h) => { if (y - h < BAS) page(); };
  page();
  p.s.push(logo(M, H - 22, 48));
  T('Mon bas de laine', M + 44, H - 45, 20, { serif: true });
  T(titre, M + 44, H - 62, 12, { gras: true }); y = H - 88;
  for (const l of couper(sousTitre, 9, false, L - 2 * M)) { ligne(l, M, y, 9, DOUX); y -= 12; }
  y -= 8;
  for (const b of blocs) {
    if (b.page) { page(); continue; }
    if (b.titre) { place(60); y -= 10; T(b.titre, M, y, 13, { serif: true }); y -= 17; }
    if (b.valeur) { place(40); y -= 14; T(b.valeur, M, y, 26, { serif: true, couleur: ROUGE }); y -= 16; }
    if (b.texte) {
      const taille = b.doux ? 8 : 9.5, pas = taille * 1.4, couleur = b.lien ? ROUGE : b.doux ? DOUX : BRUN;
      for (const l of couper(b.texte, taille, false, L - 2 * M)) {
        place(pas);
        if (b.lien) { T(l, M, y, taille, { couleur }); souligne(M, y, largeur(l, taille)); p.liens.push([M, y - 2, M + largeur(l, taille), y + taille, b.lien]); } else ligne(l, M, y, taille, couleur);
        y -= pas;
      }
      y -= 4;
    }
    if (b.table) {
      const { tete, lignes, petit } = b.table, n = lignes[0].c.length, taille = petit ? 8 : 9.5, pas = petit ? 13.5 : 17, total = L - 2 * M;
      const larges = (b.table.larges ?? (n === 2 ? [3, 1] : Array(n).fill(1))).map((w, _, t) => (w / t.reduce((a, v) => a + v, 0)) * total), droite = larges.map((_, i) => M + larges.slice(0, i + 1).reduce((a, w) => a + w, 0));
      const dessus = () => {
        if (!tete) return;
        const mots = tete.map((t, i) => couper(t, 7, true, larges[i] - 4)), h = Math.max(...mots.map((m) => m.length));
        mots.forEach((m, i) => m.forEach((l, k) => T(l, i ? droite[i] - largeur(l, 7, true) : M, y - (h - m.length + k) * 8.5, 7, { gras: true, couleur: DOUX })));
        y -= h * 8.5 - 3.5; R(M, y, total, 0.7, LIGNE); y -= pas - 4;
      };
      place(60); y -= 4; dessus();
      for (const { c, fort } of lignes) {
        if (y - pas < BAS) { page(); dessus(); }
        c.forEach((t, i) => { if (t !== '') T(t, i ? droite[i] - largeur(t, taille, fort) : M, y, taille, { gras: fort }); });
        R(M, y - pas * 0.32, total, 0.5, LIGNE); y -= pas;
      }
      y -= 4;
    }
    if (b.legende) { // a colour square beside the words of each colour
      place(16); let x = M;
      for (const [c, txt] of b.legende) { R(x, y - 0.5, 8, 8, c === 'bleu' ? BLEU : ROUGE); T(txt, x + 12, y, 8.5, { couleur: BRUN }); x += 12 + largeur(txt, 8.5) + 18; }
      y -= 16;
    }
    if (b.graphe) {
      const { barres, argent } = b.graphe, h = 150, g = 58, max = Math.max(1, ...barres.map((x) => x.rouge + x.bleu)), pas = [50, 100, 200, 500, 1e3, 2e3, 5e3, 1e4, 2e4, 5e4, 1e5, 2e5].find((s) => max / s <= 5) ?? 5e5, haut = Math.ceil(max / pas) * pas;
      place(h + 30); const bas = y - h, lw = (L - 2 * M - g) / barres.length, bw = Math.min(16, lw * 0.7), saut = Math.ceil(barres.length / 10);
      for (let v = 0; v <= haut; v += pas) { const yy = bas + (v / haut) * h, t = argent(v); R(M + g, yy, L - 2 * M - g, 0.5, LIGNE); T(t, M + g - 6 - largeur(t, 7), yy - 2.5, 7, { couleur: DOUX }); }
      barres.forEach((x, i) => {
        const cx = M + g + lw * i + lw / 2, r = (x.rouge / haut) * h, v = (x.bleu / haut) * h;
        R(cx - bw / 2, bas, bw, r, ROUGE); R(cx - bw / 2, bas + r + 0.8, bw, v - 0.8, BLEU);
        if (i % saut === 0) T(String(x.an), cx - largeur(String(x.an), 7) / 2, bas - 10, 7, { couleur: DOUX });
      });
      y = bas - 26;
    }
  }
  pages.forEach((q, i) => { p = q; ligne(pied, M, 30, 7.5, DOUX); const n = `${i + 1} / ${pages.length}`; T(n, L - M - largeur(n, 7.5), 30, 7.5, { couleur: DOUX }); });
  // the file: objects, then where each one starts
  const o = [`<< /Type /Catalog /Pages 2 0 R /Lang (${langue}) /ViewerPreferences << /DisplayDocTitle true >> >>`, '', ...['Helvetica', 'Helvetica-Bold', 'Times-Bold'].map((f) => `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`), `<< /Title ${chaine(`Mon bas de laine - ${titre}`)} >>`], ids = [];
  for (const q of pages) {
    const s = q.s.join('\n'), notes = q.liens.map(([a, b, c, d, u]) => { o.push(`<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${[a, b, c, d].map((v) => v.toFixed(1)).join(' ')}] /A << /S /URI /URI ${chaine(u)} >> >>`); return `${o.length} 0 R`; });
    o.push(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`);
    o.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${L} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${o.length} 0 R${notes.length ? ` /Annots [${notes.join(' ')}]` : ''} >>`);
    ids.push(o.length);
  }
  o[1] = `<< /Type /Pages /Kids [${ids.map((n) => `${n} 0 R`).join(' ')}] /Count ${ids.length} >>`;
  let f = '%PDF-1.4\n';
  const debuts = o.map((x, i) => { const d = f.length; f += `${i + 1} 0 obj\n${x}\nendobj\n`; return d; }), xref = f.length;
  f += `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${debuts.map((d) => `${String(d).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${o.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(f, (c) => c.charCodeAt(0));
}
