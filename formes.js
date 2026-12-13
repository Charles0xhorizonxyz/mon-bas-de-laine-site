// Reads a statement whose letters are drawn as shapes (a page printed to PDF often is): each shape is compared with the letters of
// common fonts. On the device only, no library. Rule: a digit that does not clearly win is written "�", so its amount is left out.
// Everything lives inside one function because the backup file joins all modules into one script.
export const FORMES = (() => {
  const L = 12, H = 16, K = 4, LK = L * K, HK = H * K; // a small grey picture of each shape, from a finer black and white one
  const SEUIL = 0.96; // measured on invented statements in 13 fonts: above 0.975 as printed, below 0.95 once amounts begin to be wrong
  const CHIFFRES = '0123456789', NOMBRE = `${CHIFFRES},.$-`;
  const CARACTERES = [...'0123456789,.$-–()*:;/%’\'&+=|ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzéèêëàâçôùûîÉÈÀÊÇ'];

  /** From the fine picture: the grey one, slightly blurred, and the number of closed holes (0 in "1", 1 in "6", 2 in "8"). */
  function finir(fin) {
    const brut = new Float32Array(L * H), g = new Float32Array(L * H);
    for (let y = 0; y < HK; y++) for (let x = 0; x < LK; x++) if (fin[y * LK + x]) brut[Math.floor(y / K) * L + Math.floor(x / K)] += 1 / (K * K);
    let n2 = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
      let s = 0, p = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (y + j < 0 || y + j >= H || x + i < 0 || x + i >= L) continue; const k = (2 - Math.abs(i)) * (2 - Math.abs(j)); s += k * brut[(y + j) * L + x + i]; p += k; }
      g[y * L + x] = s / p; n2 += (s / p) ** 2;
    }
    const lw = LK + 2, vu = new Uint8Array(lw * (HK + 2)); let trous = -1; // the outside is the first region found
    for (let d = 0; d < vu.length; d++) {
      const plein = (k) => { const x = (k % lw) - 1, y = Math.floor(k / lw) - 1; return x >= 0 && y >= 0 && x < LK && y < HK && fin[y * LK + x]; };
      if (vu[d] || plein(d)) continue;
      let taille = 0; const pile = [d]; vu[d] = 1;
      while (pile.length) { const k = pile.pop(), x = k % lw; taille++; for (const v of [x > 0 ? k - 1 : -1, x < lw - 1 ? k + 1 : -1, k - lw, k + lw]) if (v >= 0 && v < vu.length && !vu[v] && !plein(v)) { vu[v] = 1; pile.push(v); } }
      if (trous < 0 || taille > 12) trous++;
    }
    let morceaux = 0; const pris = new Uint8Array(fin.length);
    for (let d = 0; d < fin.length; d++) {
      if (pris[d] || !fin[d]) continue;
      let taille = 0; const pile = [d]; pris[d] = 1;
      while (pile.length) { const k = pile.pop(), x = k % LK; taille++; for (const v of [x > 0 ? k - 1 : -1, x < LK - 1 ? k + 1 : -1, k - LK, k + LK]) if (v >= 0 && v < fin.length && !pris[v] && fin[v]) { pris[v] = 1; pile.push(v); } }
      if (taille > 12) morceaux++;
    }
    return { g, n2, trous, morceaux };
  }
  /** Closed outlines (y going up) to the fine picture. */
  function tracer(sp, pair, b) {
    const fin = new Uint8Array(LK * HK), l = b.x2 - b.x || 1e-6, h = b.y2 - b.y || 1e-6;
    for (let r = 0; r < HK; r++) {
      const y = b.y2 - ((r + 0.5) / HK) * h, c = [];
      for (const s of sp) for (let i = 0; i < s.length; i++) { const p = s[i], q = s[(i + 1) % s.length]; if ((p[1] <= y) !== (q[1] <= y)) c.push([p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0]), q[1] > p[1] ? 1 : -1]); }
      c.sort((p, q) => p[0] - q[0]);
      for (let i = 0, n = 0; i + 1 < c.length; i++) {
        n += pair ? 1 : c[i][1];
        if (pair ? n % 2 : n) { const a = Math.max(0, Math.ceil(((c[i][0] - b.x) / l) * LK - 0.5)), z = Math.min(LK - 1, Math.floor(((c[i + 1][0] - b.x) / l) * LK - 0.5)); for (let x = a; x <= z; x++) fin[r * LK + x] = 1; }
      }
    }
    return fin;
  }
  const boite = (sp) => { const b = { x: Infinity, y: Infinity, x2: -Infinity, y2: -Infinity }; for (const s of sp) for (const [x, y] of s) { b.x = Math.min(b.x, x); b.y = Math.min(b.y, y); b.x2 = Math.max(b.x2, x); b.y2 = Math.max(b.y2, y); } return b; };

  /** The letters of one font as models. liste: [{c, sp, pair}] or [{c, fin, b}], on a baseline at 0; sizes are told in heights of "0". */
  function police(liste) {
    const v = liste.map((m) => ({ c: m.c, b: m.b ?? boite(m.sp), fin: m.fin, m })).filter(({ b }) => b.x2 > b.x && b.y2 > b.y);
    const zero = v.find((m) => m.c === '0'); if (!zero) return [];
    const u = zero.b.y2 - zero.b.y;
    return v.map(({ c, b, fin, m }) => ({ c: c === '–' ? '-' : c, ...finir(fin ?? tracer(m.sp, m.pair, b)), l: (b.x2 - b.x) / u, h: (b.y2 - b.y) / u, bas: b.y / u }));
  }
  /** Models from the fonts of this device, drawn on a canvas that is never shown. */
  function modelesEcran() {
    const T = 64, LC = 110, HC = 120, BASE = 84, cv = document.createElement('canvas'), tout = [], vues = new Set();
    cv.width = LC * CARACTERES.length; cv.height = HC;
    const x = cv.getContext('2d', { willReadFrequently: true });
    for (const f of ['Arial', 'Verdana', 'Segoe UI', 'Calibri', 'Open Sans', 'Roboto', 'Tahoma', 'Trebuchet MS', 'Times New Roman', 'Georgia', 'sans-serif', 'serif']) for (const gras of ['400', '700']) {
      x.font = `${gras} ${T}px "${f}", sans-serif`.replace(/"(sans-serif|serif)", sans-serif/, '$1');
      const cle = CARACTERES.map((c) => x.measureText(c).width.toFixed(2)).join(); if (vues.has(`${gras}${cle}`)) continue; vues.add(`${gras}${cle}`);
      x.clearRect(0, 0, cv.width, HC); CARACTERES.forEach((c, i) => x.fillText(c, i * LC + 20, BASE));
      const { data } = x.getImageData(0, 0, cv.width, HC), plein = (px, py) => data[(py * cv.width + px) * 4 + 3] > 127;
      tout.push(...police(CARACTERES.map((c, i) => {
        let x1 = LC, x2 = -1, y1 = HC, y2 = -1;
        for (let py = 0; py < HC; py++) for (let px = 0; px < LC; px++) if (plein(i * LC + px, py)) { x1 = Math.min(x1, px); x2 = Math.max(x2, px); y1 = Math.min(y1, py); y2 = Math.max(y2, py); }
        if (x2 < 0) return { c, b: { x: 0, x2: 0, y: 0, y2: 0 } };
        const fin = new Uint8Array(LK * HK);
        for (let r = 0; r < HK; r++) for (let k = 0; k < LK; k++) fin[r * LK + k] = plein(i * LC + x1 + Math.floor(((k + 0.5) / LK) * (x2 + 1 - x1)), y1 + Math.floor(((r + 0.5) / HK) * (y2 + 1 - y1))) ? 1 : 0;
        return { c, fin, b: { x: x1, x2: x2 + 1, y: BASE - y2 - 1, y2: BASE - y1 } };
      })));
    }
    return tout;
  }

  const pareil = (a, b) => { let s = 0; for (let i = 0; i < a.g.length; i++) s += a.g[i] * b.g[i]; return (2 * s) / (a.n2 + b.n2 || 1); };
  /** For each character, its best model for this shape: [{c, s, m}], best first. Size and place on the line come later. */
  function comparer(f, modeles) {
    const par = new Map(), forme = (f.x2 - f.x) / (f.y2 - f.y);
    for (const m of modeles) {
      const e = Math.abs(Math.log(forme / (m.l / m.h))); if (e > 0.6) continue;
      const s = pareil(f, m) - 0.25 * e - (m.c === '$' || m.trous === f.trous ? 0 : 0.12) - (m.morceaux === f.morceaux ? 0 : 0.1), d = par.get(m.c);
      if (!d || s > d.s) par.set(m.c, { c: m.c, s, m });
    }
    return [...par.values()].sort((a, b) => b.s - a.s);
  }
  /** A "$" is taller than the digits, a comma much smaller: an 8 can never pass for a "$". */
  const possible = (c, h) => (c === '$' ? h > 1.08 : c === ',' || c === '.' ? h < 0.6 : !CHIFFRES.includes(c) || (h > 0.6 && h < 1.12));
  /** Same scores, counting the size and the place of the shape on its line. */
  const placer = (f, t, base) => f.cand.filter(({ c }) => possible(c, (f.y2 - f.y) / t)).map(({ c, s, m }) => ({ c, s: s - 0.5 * Math.abs((f.y2 - f.y) / t - m.h) - 0.5 * Math.abs((f.y - base) / t - m.bas) })).sort((a, b) => b.s - a.s);

  function rangees(fs) {
    const rs = [], mediane = fs.map((f) => f.y2 - f.y).sort((a, b) => a - b)[Math.floor(fs.length / 2)];
    const tri = [...fs].sort((a, b) => (b.y2 - b.y > 2.2 * mediane) - (a.y2 - a.y > 2.2 * mediane) || (b.y2 - b.y) - (a.y2 - a.y));
    for (const f of tri) {
      const h = f.y2 - f.y; let r = null, mieux = 0.5;
      for (const k of rs) { const marge = h < 0.5 * (k.y2 - k.y) ? 0.3 * (k.y2 - k.y) : 0, c = (Math.min(f.y2, k.y2) - Math.max(f.y, k.y - marge)) / Math.max(h, 0.3 * (k.y2 - k.y)); if (c >= mieux || (h < 0.5 * (k.y2 - k.y) && f.y2 <= k.y2 + marge && f.y >= k.y - marge && !r)) { r = k; mieux = Math.max(mieux, c); } }
      if (r) r.f.push(f); else rs.push({ y: f.y, y2: f.y2, f: [f] });
    }
    return rs.sort((a, b) => b.y - a.y);
  }
  /** The height of a "0" and the baseline that explain the whole line best. */
  function caler(r) {
    const essais = new Map();
    for (const f of r.f) for (const { m } of f.cand.slice(0, 4)) { const t = (f.y2 - f.y) / m.h, b = f.y - m.bas * t; if (m.h > 0.6) essais.set(`${Math.round(Math.log(t) * 25)} ${Math.round((b / t) * 12)}`, [t, b]); }
    let mieux = null;
    for (const [t, b] of essais.values()) { let s = 0; for (const f of r.f) s += Math.max(0, placer(f, t, b)[0]?.s ?? 0); if (!mieux || s > mieux.s) mieux = { s, t, b }; }
    return mieux;
  }
  const chiffre = (c) => c.length === 1 && CHIFFRES.includes(c);
  const sur = (notes, ecart) => { const d = notes.filter(({ c }) => chiffre(c)); return d.length && d[0].s >= 0.72 && d[0].s - (d[1]?.s ?? 0) >= ecart ? d[0].c : '\uFFFD'; };
  /** One digit. exemples: how this statement draws its digits, shown by its years in a row; they count more than the fonts. */
  function lireChiffre(f, exemples) {
    if (f.prouve) return f.prouve;
    if (!exemples) return sur(f.notes, 0.06);
    const lu = sur(f.notes, 0.035), e = exemples.map((x) => ({ c: x.c, s: pareil(f, x) - (x.trous === f.trous ? 0 : 0.1) })).sort((a, b) => b.s - a.s), ecart = e[0].s - (e[1]?.s ?? 0), tous = exemples.length === 10;
    if (tous && e[0].s >= 0.95 && ecart >= 0.05) return e[0].c;
    if (tous && e[0].s >= 0.93 && ecart >= 0.03 && lu === '\uFFFD') return e[0].c;
    return lu === e[0].c || (!tous && !exemples.some((x) => x.c === lu) && e[0].s < 0.9) ? lu : '\uFFFD';
  }
  function ecrire(mot, exemples) {
    const nb = mot.map((f) => f.notes.find(({ c }) => NOMBRE.includes(c)));
    const net = mot.map((f, i) => !!f.prouve || (nb[i] && nb[i].s >= f.notes[0].s) || (exemples?.length === 10 && Math.max(...exemples.map((x) => pareil(f, x))) >= 0.95)), large = net.filter(Boolean).length * 2 >= mot.length ? 0.2 : 0.08;
    const nombre = nb.some((x) => x && chiffre(x.c)) && mot.every((f, i) => net[i] || (nb[i] && nb[i].s >= 0.6 && nb[i].s >= f.notes[0].s - large));
    const lettres = nombre && mot.length > 1 && !mot.some((f) => f.prouve) && mot.every((f) => f.notes[0]?.s >= 0.7 && /\p{L}/u.test(f.notes[0].c)) && mot.some((f) => lireChiffre(f, exemples) === '\uFFFD'); // "de" is a word
    if (!nombre || lettres) {
      const t = mot.map((f) => (f.notes[0]?.s >= 0.55 ? f.notes[0].c : '\uFFFD')).join('');
      return /[a-zà-ÿ]{2}/.test(t) ? t.replace(/(?<=.)[I|1]/g, 'l').replace(/0/g, 'o') : t;
    }
    return mot.map((f, i) => {
      if (f.prouve) return f.prouve;
      const lu = lireChiffre(f, exemples);
      if (nb[i]?.c === '$' && i < mot.length - 1 && chiffre(nb[i + 1]?.c ?? '')) return lu; // never in the middle of an amount
      return nb[i] && !chiffre(nb[i].c) && (lu === '\uFFFD' || nb[i].s >= f.notes.find(({ c }) => chiffre(c))?.s) ? nb[i].c : lu;
    }).join('');
  }
  /** Years one after the other down a column: where most digits are sure and fit, the column proves the others. */
  function prouver(lignes) {
    const colonnes = [];
    for (const l of lignes) for (const c of l.cellules) for (const mot of c) {
      if (mot.length !== 4 || mot.some((f) => f.y2 - f.y < 0.75 * l.t)) continue;
      const k = colonnes.find((z) => z.page === l.page && Math.abs(z.x - mot[0].x) < 0.6 * l.t) ?? (colonnes.push({ page: l.page, x: mot[0].x, mots: [] }), colonnes.at(-1));
      k.mots.push({ mot, lu: mot.map((f) => sur(f.notes, 0.035)).join('') });
    }
    const exemples = new Map();
    for (const { mots } of colonnes) {
      let mieux = null;
      for (const sens of [1, -1]) for (const a of new Set(mots.map(({ lu }, i) => (/^(?:19|20)\d\d$/.test(lu) ? +lu - sens * i : null)).filter((x) => x !== null))) {
        let suite = [];
        const finir = () => {
          let bons = 0, faux = 0; for (const { lu, an } of suite) [...lu].forEach((c, i) => { if (c === an[i]) bons++; else if (c !== '\uFFFD') faux++; });
          if (suite.length >= 4 && bons >= 0.6 * 4 * suite.length && faux <= 0.2 * bons && (!mieux || bons - faux > mieux.note)) mieux = { note: bons - faux, suite };
          suite = [];
        };
        mots.forEach(({ mot, lu }, i) => { const an = String(a + sens * i); if (+an >= 1960 && +an <= 2035 && [...lu].filter((c, k) => c === an[k]).length >= 2) suite.push({ mot, lu, an }); else finir(); });
        finir();
      }
      for (const { mot, an } of mieux?.suite ?? []) mot.forEach((f, i) => { f.prouve = an[i]; exemples.set(an[i], [...(exemples.get(an[i]) ?? []), f]); });
    }
    return [...exemples].map(([c, v]) => { const g = new Float32Array(L * H); for (const f of v) for (let i = 0; i < g.length; i++) g[i] += f.g[i] / v.length; return { c, g, n2: g.reduce((a, x) => a + x * x, 0), trous: v.map((f) => f.trous).sort()[v.length >> 1] }; });
  }

  const estPlein = (g) => g.sp.every((s) => s.every(([x, y]) => [x - g.x, g.x2 - x, y - g.y, g.y2 - y].some((e) => Math.abs(e) < 0.02 * Math.max(g.x2 - g.x, g.y2 - g.y)))) && g.sp.every((s) => s.length <= 6);
  /** dessins: [{page, sp, pair}] from lireTextePdf → the same lines of cells as a PDF with text, or [] when it cannot be read. */
  function lire(dessins, modeles) {
    let fs = []; const connus = new Map(), lignes = [];
    for (const d of dessins) {
      // one drawing may hold several letters side by side: cut where nothing overlaps
      const bouts = d.sp.filter((s) => s.length > 2).map((s) => ({ sp: [s], ...boite([s]) })).sort((a, b) => a.x - b.x), groupes = [];
      for (const b of bouts) { const g = groupes.at(-1); if (g && b.x < g.x2) { g.sp.push(...b.sp); g.x2 = Math.max(g.x2, b.x2); g.y = Math.min(g.y, b.y); g.y2 = Math.max(g.y2, b.y2); } else groupes.push(b); }
      for (const g of groupes) if (g.x2 - g.x > 0.05 && g.y2 - g.y > 0.05) fs.push({ page: d.page, x: g.x, x2: g.x2, y: g.y, y2: g.y2, plein: estPlein(g), ...finir(tracer(g.sp, d.pair, g)) });
    }
    // the background of a cell or a ruled line is not a letter: a plain rectangle much larger than the letters, which would tie two rows
    const haut = fs.map((f) => f.y2 - f.y).sort((a, b) => a - b)[fs.length >> 1];
    fs = fs.filter((f) => !(f.plein && (f.x2 - f.x > 3 * haut || f.y2 - f.y > 2.5 * haut)) && f.x2 - f.x < 8 * haut && f.y2 - f.y < 6 * haut);
    for (const f of fs) {
      const cle = `${Math.round(Math.log((f.x2 - f.x) / (f.y2 - f.y)) * 20)} ${f.trous} ${Array.from(f.g, (v) => Math.round(v * 5)).join('')}`;
      if (!connus.has(cle)) connus.set(cle, comparer(f, modeles));
      f.cand = connus.get(cle);
    }
    for (const page of [...new Set(fs.map((f) => f.page))]) for (const r of rangees(fs.filter((f) => f.page === page && f.cand.length))) {
      const k = caler(r); if (!k) continue;
      r.f.sort((a, b) => a.x - b.x);
      const cellules = []; let avant = null;
      for (const f of r.f) {
        if (avant && Math.abs(f.x - avant.x) < 0.12 * k.t && Math.abs(f.x2 - avant.x2) < 0.12 * k.t && Math.abs(f.y2 - avant.y2) < 0.12 * k.t) continue; // false bold: drawn twice
        f.notes = placer(f, k.t, k.b);
        const e = avant ? f.x - avant.x2 : Infinity;
        if (e > 1.3 * k.t) cellules.push([[f]]); else if (e > (chiffre(f.notes[0].c) && chiffre(avant.notes[0].c) ? 0.55 : 0.38) * k.t) cellules.at(-1).push([f]); else cellules.at(-1).at(-1).push(f);
        avant = f;
      }
      lignes.push({ page, t: k.t, cellules });
    }
    const exemples = prouver(lignes), ex = exemples.length ? exemples : null;
    // the same digit must look the same everywhere: too coarse a drawing is refused whole
    const prouves = lignes.flatMap((l) => l.cellules.flat(2)).filter((f) => f.prouve), net = prouves.map((f) => pareil(f, exemples.find((x) => x.c === f.prouve))).sort((a, b) => a - b);
    if (net.length && net[Math.floor(net.length * 0.1)] < SEUIL) return [];
    const lues = lignes.map(({ page, t, cellules }) => {
      const r = [];
      for (const c of cellules) {
        const x = { x: c[0][0].x, x2: c.at(-1).at(-1).x2, t: c.map((mot) => ecrire(mot, ex)).join(' ') }, p = r.at(-1);
        // "45" and "000 $" set wide apart are one amount, never two
        if (p && x.x - p.x2 < 2.2 * t && /(?:^|[ \uFFFD])[\d\uFFFD]{1,3}$/.test(p.t) && /^(?:[\d\uFFFD]{3}(?![\d\uFFFD])|\$)/.test(x.t)) { p.t += ` ${x.t}`; p.x2 = x.x2; } else r.push(x);
      }
      return { page, t, cellules: r };
    });
    // where the amounts of a column end with "$", one without it has a "$" read as a digit: not sure, left out
    const montants = lues.flatMap((l) => l.cellules.filter((c) => /\d/.test(c.t) && /^[\d\uFFFD .,$]+$/.test(c.t)).map((c) => ({ c, page: l.page, t: l.t })));
    const sans = montants.filter((m) => { if (m.c.t.endsWith('$')) return false; const v = montants.filter((k) => k.page === m.page && Math.abs(k.c.x2 - m.c.x2) < m.t); return v.filter((k) => k.c.t.endsWith('$')).length >= 0.4 * v.length; });
    for (const { c } of sans) c.t = `${c.t}\uFFFD`;
    const tout = lues.flatMap((l) => l.cellules.map((c) => c.t)).join('');
    return tout.length && tout.split('�').length - 1 <= tout.length / 3 ? lues.map(({ page, cellules }) => ({ page, cellules })) : [];
  }
  return { lire, police, modelesEcran, CARACTERES };
})();
