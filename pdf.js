// Reads the text of a PDF on the device: no library, no network, nothing kept. Returns lines of cells with their positions.
// Everything lives inside one function because the backup file joins all modules into one script.
export async function lireTextePdf(octets) {
  const CP = new TextDecoder('windows-1252'), MAC = new TextDecoder('macintosh');
  const latin = (u8) => { let r = ''; for (let i = 0; i < u8.length; i += 8192) r += String.fromCharCode(...u8.subarray(i, i + 8192)); return r; };
  const enOctets = (t) => { const u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; };
  const src = latin(octets);
  if (!src.slice(0, 1024).includes('%PDF-')) return { erreur: 'pas-pdf', lignes: [] };

  // ---- objects ----
  const num = /[+-]?(?:\d+\.?\d*|\.\d+)/y, ref = /(\d+)\s+\d+\s+R(?![A-Za-z])/y, nom = /\/([^\s()<>[\]{}/%]*)/y, mot = /[^\s()<>[\]{}/%]+/y;
  function lecteur(t, pos = 0) {
    const L = { pos };
    const essai = (re) => { re.lastIndex = L.pos; const m = re.exec(t); if (m) L.pos = re.lastIndex; return m; };
    const blancs = () => { for (;;) { while (L.pos < t.length && /[\0\t\n\f\r ]/.test(t[L.pos])) L.pos++; if (t[L.pos] !== '%') return; while (L.pos < t.length && !/[\r\n]/.test(t[L.pos])) L.pos++; } };
    const chaine = () => {
      let r = '', n = 1; L.pos++;
      while (L.pos < t.length) {
        const c = t[L.pos++];
        if (c === '\\') {
          const e = t[L.pos++], oct = /^[0-7]{1,3}/.exec(t.slice(L.pos - 1, L.pos + 2));
          if (oct) { r += String.fromCharCode(parseInt(oct[0], 8) & 255); L.pos += oct[0].length - 1; }
          else if (e === '\r') { if (t[L.pos] === '\n') L.pos++; }
          else if (e !== '\n') r += { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' }[e] ?? e ?? '';
        } else if (c === '(') { n++; r += c; } else if (c === ')') { if (--n === 0) break; r += c; } else r += c;
      }
      return { s: r };
    };
    const hexa = () => { const f = t.indexOf('>', L.pos); let h = t.slice(L.pos + 1, f < 0 ? t.length : f).replace(/[^0-9A-Fa-f]/g, ''); L.pos = f < 0 ? t.length : f + 1; if (h.length % 2) h += '0'; return { s: (h.match(/../g) ?? []).map((x) => String.fromCharCode(parseInt(x, 16))).join('') }; };
    /** Next object; undefined at the end. Operators come as {op}. */
    L.lire = (prof = 0) => {
      blancs();
      if (L.pos >= t.length || prof > 60) return undefined;
      const c = t[L.pos];
      if (c === '<' && t[L.pos + 1] === '<') {
        L.pos += 2; const m = new Map();
        for (;;) { blancs(); if (t.startsWith('>>', L.pos)) { L.pos += 2; break; } const k = L.lire(prof + 1); if (k === undefined) break; if (k?.n === undefined) continue; m.set(k.n, L.lire(prof + 1)); }
        return m;
      }
      if (c === '<') return hexa();
      if (c === '(') return chaine();
      if (c === '[') { L.pos++; const a = []; for (;;) { blancs(); if (t[L.pos] === ']') { L.pos++; break; } const o = L.lire(prof + 1); if (o === undefined) break; a.push(o); } return a; }
      let m;
      if ((m = essai(nom))) return { n: m[1].replace(/#([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))) };
      if ((m = essai(ref))) return { r: +m[1] };
      if ((m = essai(num))) return +m[0];
      if ((m = essai(mot))) return m[0] === 'true' ? true : m[0] === 'false' ? false : m[0] === 'null' ? null : { op: m[0] };
      L.pos++; return { op: c };
    };
    return L;
  }
  const objets = new Map();
  const trailers = [];
  const reTete = /(?:(\d+)\s+\d+\s+obj\b)|(?:\btrailer\b)/g;
  const enAttente = [];
  for (let m; (m = reTete.exec(src));) {
    const L = lecteur(src, reTete.lastIndex), o = L.lire();
    if (!m[1]) { if (o instanceof Map) trailers.push(o); continue; }
    let flux = null;
    const apres = /\s*stream(\r\n|\n|\r)/y; apres.lastIndex = L.pos;
    if (o instanceof Map && apres.test(src)) {
      const d = apres.lastIndex, l = o.get('Length');
      let f = typeof l === 'number' && /^\s*endstream/.test(src.slice(d + l, d + l + 20)) ? d + l : -1;
      if (f < 0) { f = src.indexOf('endstream', d); if (f < 0) f = src.length; if (l?.r !== undefined) enAttente.push([+m[1], l.r, d]); }
      flux = [d, f]; reTete.lastIndex = f;
    } else reTete.lastIndex = Math.max(reTete.lastIndex, L.pos);
    objets.set(+m[1], { o, flux });
  }
  for (const [id, r, d] of enAttente) { const l = objets.get(r)?.o; if (typeof l === 'number' && /^\s*endstream/.test(src.slice(d + l, d + l + 20))) objets.get(id).flux = [d, d + l]; }
  if (trailers.some((t) => t.has('Encrypt')) || [...objets.values()].some(({ o }) => o instanceof Map && o.get('Type')?.n === 'XRef' && o.has('Encrypt'))) return { erreur: 'protege', lignes: [] };
  const val = (x) => { for (let i = 0; i < 20 && x && x.r !== undefined; i++) x = objets.get(x.r)?.o; return x; };
  const dict = (x) => { const v = val(x); return v instanceof Map ? v : new Map(); };
  const liste = (x) => { const v = val(x); return Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]; };

  // ---- streams ----
  const LIMITE = 60e6;
  async function degonfler(u8) {
    const ds = new DecompressionStream('deflate'), w = ds.writable.getWriter(), r = ds.readable.getReader();
    w.write(u8).catch(() => {}); w.close().catch(() => {});
    const morceaux = []; let n = 0;
    try { for (;;) { const { done, value } = await r.read(); if (done) break; morceaux.push(value); if ((n += value.length) > LIMITE) break; } } catch { /* keep what was read: some files have stray bytes at the end */ }
    const tout = new Uint8Array(n); let p = 0; for (const m of morceaux) { tout.set(m, p); p += m.length; }
    return tout;
  }
  const ascii85 = (t) => {
    let r = '', g = []; t = t.replace(/\s/g, '').replace(/~>[^]*$/, '');
    const vide = (k) => { let v = 0; for (const d of g) v = v * 85 + d; for (let i = 0; i < k; i++) r += String.fromCharCode(Math.floor(v / 256 ** (3 - i)) & 255); g = []; };
    for (const c of t) { if (c === 'z' && !g.length) { r += '\0\0\0\0'; continue; } g.push(c.charCodeAt(0) - 33); if (g.length === 5) vide(4); }
    if (g.length > 1) { const k = g.length - 1; while (g.length < 5) g.push(84); vide(k); }
    return r;
  };
  const predire = (u8, p) => {
    const pr = val(p.get('Predictor')) ?? 1; if (pr < 10) return u8;
    const bpp = Math.max(1, Math.ceil(((val(p.get('Colors')) ?? 1) * (val(p.get('BitsPerComponent')) ?? 8)) / 8)), cols = Math.ceil(((val(p.get('Columns')) ?? 1) * (val(p.get('Colors')) ?? 1) * (val(p.get('BitsPerComponent')) ?? 8)) / 8);
    const n = Math.floor(u8.length / (cols + 1)), r = new Uint8Array(n * cols);
    for (let y = 0; y < n; y++) for (let x = 0; x < cols; x++) {
      const a = x >= bpp ? r[y * cols + x - bpp] : 0, b = y ? r[(y - 1) * cols + x] : 0, c = x >= bpp && y ? r[(y - 1) * cols + x - bpp] : 0, t = u8[y * (cols + 1)];
      const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
      r[y * cols + x] = u8[y * (cols + 1) + 1 + x] + (t === 1 ? a : t === 2 ? b : t === 3 ? (a + b) >> 1 : t === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0);
    }
    return r;
  };
  /** The decoded text of a stream object (bytes as characters), or '' when its filter is not a text one. */
  async function contenu(x) {
    const e = x?.r !== undefined ? objets.get(x.r) : null;
    if (!e || !e.flux) return '';
    let u8 = enOctets(src.slice(...e.flux));
    const ps = liste(e.o.get('DecodeParms'));
    for (const [i, f] of liste(e.o.get('Filter')).entries()) {
      const n = val(f)?.n;
      if (n === 'FlateDecode' || n === 'Fl') u8 = predire(await degonfler(u8), dict(ps[i]));
      else if (n === 'ASCII85Decode' || n === 'A85') u8 = enOctets(ascii85(latin(u8)));
      else if (n === 'ASCIIHexDecode' || n === 'AHx') u8 = enOctets((latin(u8).replace(/[^0-9A-Fa-f]/g, '').match(/../g) ?? []).map((h) => String.fromCharCode(parseInt(h, 16))).join(''));
      else return '';
    }
    return latin(u8);
  }
  for (const [id, e] of [...objets]) {
    if (!(e.o instanceof Map) || e.o.get('Type')?.n !== 'ObjStm') continue;
    const t = await contenu({ r: id }), L = lecteur(t), n = val(e.o.get('N')) ?? 0, premier = val(e.o.get('First')) ?? 0, tete = [];
    for (let i = 0; i < n; i++) { const a = L.lire(), b = L.lire(); if (typeof a === 'number' && typeof b === 'number') tete.push([a, b]); }
    for (const [a, b] of tete) if (!objets.has(a) || objets.get(a).emballe) objets.set(a, { emballe: true, o: lecteur(t, premier + b).lire(), flux: null });
  }

  // ---- fonts ----
  const NOMS = { space: ' ', zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', comma: ',', period: '.', dollar: '$', hyphen: '-', parenleft: '(', parenright: ')', colon: ':', slash: '/', asterisk: '*', percent: '%', quoteright: '’', quotesingle: "'", nbspace: ' ', eacute: 'é', egrave: 'è', ecircumflex: 'ê', agrave: 'à', acircumflex: 'â', ccedilla: 'ç', ocircumflex: 'ô', ugrave: 'ù', ucircumflex: 'û', icircumflex: 'î', Eacute: 'É', Agrave: 'À' };
  const utf16 = (t) => { let r = ''; for (let i = 0; i + 1 < t.length; i += 2) r += String.fromCharCode(t.charCodeAt(i) * 256 + t.charCodeAt(i + 1)); return r; };
  const code = (t) => { let v = 0; for (const c of t) v = v * 256 + c.charCodeAt(0); return v; };
  function cmap(t) {
    const m = new Map(); let largeur = 0, pile = [];
    const L = lecteur(t);
    for (let o; (o = L.lire()) !== undefined;) {
      if (o?.op === undefined) { pile.push(o); continue; }
      if (o.op === 'endcodespacerange') { for (const x of pile) if (x?.s) largeur = Math.max(largeur, x.s.length); }
      else if (o.op === 'endbfchar') for (let i = 0; i + 1 < pile.length; i += 2) { if (pile[i]?.s !== undefined && pile[i + 1]?.s !== undefined) m.set(code(pile[i].s), utf16(pile[i + 1].s)); }
      else if (o.op === 'endbfrange') for (let i = 0; i + 2 < pile.length; i += 3) {
        if (pile[i]?.s === undefined || pile[i + 1]?.s === undefined) continue;
        const a = code(pile[i].s), b = Math.min(code(pile[i + 1].s), a + 65535), c = pile[i + 2];
        for (let k = a; k <= b; k++) {
          if (Array.isArray(c)) { if (c[k - a]?.s !== undefined) m.set(k, utf16(c[k - a].s)); }
          else if (c?.s !== undefined) { const u = utf16(c.s); m.set(k, u.slice(0, -1) + String.fromCharCode(u.charCodeAt(u.length - 1) + k - a)); }
        }
      }
      pile = [];
    }
    return { m, largeur };
  }
  const polices = new Map();
  async function police(x) {
    const cle = x?.r ?? x;
    if (polices.has(cle)) return polices.get(cle);
    const d = dict(x), type0 = val(d.get('Subtype'))?.n === 'Type0', desc = type0 ? dict(liste(d.get('DescendantFonts'))[0]) : d;
    const tu = d.get('ToUnicode')?.r !== undefined ? cmap(await contenu(d.get('ToUnicode'))) : null;
    const larg = new Map(); let defaut = type0 ? val(desc.get('DW')) ?? 1000 : val(dict(d.get('FontDescriptor')).get('MissingWidth')) || 500, echelle = 0.001;
    if (type0) {
      const w = liste(desc.get('W')).map(val);
      for (let i = 0; i < w.length;) {
        if (Array.isArray(w[i + 1])) { w[i + 1].forEach((v, k) => larg.set(w[i] + k, val(v))); i += 2; }
        else { for (let k = w[i]; k <= Math.min(w[i + 1], w[i] + 65535); k++) larg.set(k, w[i + 2]); i += 3; }
      }
    } else {
      const p = val(d.get('FirstChar')) ?? 0; liste(d.get('Widths')).forEach((v, k) => larg.set(p + k, val(v)));
      if (val(d.get('Subtype'))?.n === 'Type3') { echelle = Math.abs(val(liste(d.get('FontMatrix'))[0]) ?? 0.001); defaut = 0; }
    }
    const enc = val(d.get('Encoding')), base = enc?.n ?? val(enc instanceof Map ? enc.get('BaseEncoding') : null)?.n, diff = new Map();
    if (enc instanceof Map) { let k = 0; for (const e of liste(enc.get('Differences')).map(val)) { if (typeof e === 'number') k = e; else if (e?.n !== undefined) { const u = /^uni([0-9A-F]{4})$/.exec(e.n); diff.set(k++, NOMS[e.n.split('.')[0]] ?? (u ? String.fromCharCode(parseInt(u[1], 16)) : e.n.length === 1 ? e.n : '\uFFFD')); } } }
    const pas = type0 ? tu?.largeur || 2 : 1, td = base === 'MacRomanEncoding' ? MAC : CP;
    const lettre = (c) => tu?.m.get(c) ?? (type0 ? '�' : diff.get(c) ?? td.decode(new Uint8Array([c])));
    const f = (t) => { const r = []; for (let i = 0; i + pas <= t.length; i += pas) { const c = code(t.slice(i, i + pas)); r.push({ u: lettre(c), w: (larg.get(c) ?? defaut) * echelle, espace: pas === 1 && c === 32 }); } return r; };
    polices.set(cle, f);
    return f;
  }

  // ---- pages ----
  const racine = [...trailers].reverse().map((t) => t.get('Root')).find(Boolean) ?? [...objets.values()].map(({ o }) => (o instanceof Map && o.get('Type')?.n === 'XRef' ? o.get('Root') : null)).filter(Boolean).pop();
  const pages = [], vus = new Set();
  const visite = (x, herite) => {
    if (x?.r !== undefined) { if (vus.has(x.r)) return; vus.add(x.r); }
    const d = dict(x), res = d.get('Resources') ?? herite;
    if (d.has('Kids')) liste(d.get('Kids')).forEach((k) => visite(k, res));
    else if (d.get('Type')?.n === 'Page' || d.has('Contents')) pages.push({ d, res });
  };
  if (racine) visite(dict(racine).get('Pages'));
  if (!pages.length) for (const { o } of objets.values()) if (o instanceof Map && o.get('Type')?.n === 'Page') pages.push({ d: o, res: o.get('Resources') });
  const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
  let formesVues = 0;
  // what the file is made of, told when no text is found: counts and standard PDF words only, never a piece of its content
  const vu = { images: 0, formes: 0, textes: 0, sansPolice: 0, invisibles: 0 };
  async function dessiner(t, res, ctm, items, prof) {
    const L = lecteur(t), pile = []; let ops = [];
    const R = dict(res), fontes = dict(R.get('Font')), formes = dict(R.get('XObject'));
    let g = { ctm, f: null, fs: 1, tc: 0, tw: 0, th: 1, tl: 0, tr: 0 }, tm = [1, 0, 0, 1, 0, 0], tlm = tm;
    const ligne = (x, y) => { tlm = mul([1, 0, 0, 1, x, y], tlm); tm = tlm; };
    const montrer = (s) => {
      vu.textes++; if (g.tr === 3) vu.invisibles++;
      if (!g.f) { vu.sansPolice++; return; }
      const M = mul(tm, g.ctm); let u = '', dx = 0;
      for (const c of g.f(s)) { u += c.u; dx += (c.w * g.fs + g.tc + (c.espace ? g.tw : 0)) * g.th; }
      tm = mul([1, 0, 0, 1, dx, 0], tm);
      const N = mul(tm, g.ctm), couche = Math.abs(M[1]) > Math.abs(M[0]), sg = Math.sign(M[1]);
      const [x, x2, y] = couche ? [sg * M[5], sg * N[5], -sg * M[4]] : [M[4], N[4], M[5]];
      if (u.trim() && g.tr !== 3 && items.length < 100000) items.push({ t: u, x, x2, y, h: Math.abs(g.fs) * Math.hypot(M[2], M[3]) || 1 });
    };
    for (let o; (o = L.lire()) !== undefined;) {
      if (!o || o.op === undefined) { ops.push(o); if (ops.length > 2000) ops = []; continue; }
      const a = ops; ops = [];
      const n = (i) => (typeof a[i] === 'number' ? a[i] : 0);
      switch (o.op) {
        case 'q': pile.push({ ...g }); break;
        case 'Q': if (pile.length) g = pile.pop(); break;
        case 'cm': g.ctm = mul([n(0), n(1), n(2), n(3), n(4), n(5)], g.ctm); break;
        case 'BT': tm = tlm = [1, 0, 0, 1, 0, 0]; break;
        case 'Tf': g.f = fontes.has(a[0]?.n) ? await police(fontes.get(a[0].n)) : null; g.fs = n(1); break;
        case 'Tc': g.tc = n(0); break; case 'Tw': g.tw = n(0); break; case 'Tz': g.th = n(0) / 100; break; case 'TL': g.tl = n(0); break; case 'Tr': g.tr = n(0); break;
        case 'Td': ligne(n(0), n(1)); break;
        case 'TD': g.tl = -n(1); ligne(n(0), n(1)); break;
        case 'Tm': tm = tlm = [n(0), n(1), n(2), n(3), n(4), n(5)]; break;
        case 'T*': ligne(0, -g.tl); break;
        case 'Tj': if (a[0]?.s !== undefined) montrer(a[0].s); break;
        case "'": ligne(0, -g.tl); if (a[0]?.s !== undefined) montrer(a[0].s); break;
        case '"': g.tw = n(0); g.tc = n(1); ligne(0, -g.tl); if (a[2]?.s !== undefined) montrer(a[2].s); break;
        case 'TJ': for (const e of Array.isArray(a[0]) ? a[0] : []) { if (typeof e === 'number') tm = mul([1, 0, 0, 1, (-e / 1000) * g.fs * g.th, 0], tm); else if (e?.s !== undefined) montrer(e.s); } break;
        case 'BI': { const f = /\sEI(?=\s)/g; f.lastIndex = L.pos; L.pos = f.exec(t) ? f.lastIndex : t.length; break; }
        case 'Do': {
          const x = formes.get(a[0]?.n), d = dict(x), genre = val(d.get('Subtype'))?.n;
          if (genre === 'Image') vu.images++; else if (genre === 'Form') vu.formes++;
          if (prof < 8 && formesVues++ < 500 && val(d.get('Subtype'))?.n === 'Form') { const m = liste(d.get('Matrix')).map(val); await dessiner(await contenu(x), d.get('Resources') ?? res, m.length === 6 ? mul(m, g.ctm) : g.ctm, items, prof + 1); }
          break;
        }
        default:
      }
    }
  }
  const lignes = [];
  let trous = 0, lettres = 0;
  for (const [i, { d, res }] of pages.slice(0, 60).entries()) {
    const items = []; let t = '';
    for (const c of liste(d.get('Contents')).length && Array.isArray(val(d.get('Contents'))) ? val(d.get('Contents')) : [d.get('Contents')]) t += `${await contenu(c)}\n`;
    await dessiner(t, res, [1, 0, 0, 1, 0, 0], items, 0);
    for (const a of liste(d.get('Annots'))) { // what was typed in the fields of a form is drawn apart from the page
      const x = dict(a), n = dict(x.get('AP')).get('N'), etat = objets.get(n?.r)?.flux ? n : dict(n).get(val(x.get('AS'))?.n);
      if (val(x.get('Subtype'))?.n !== 'Widget' || (val(x.get('F')) ?? 0) & 2 || etat?.r === undefined) continue;
      const f = dict(etat), [x1, y1, x2, y2] = liste(x.get('Rect')).map(val), b = liste(f.get('BBox')).map(val);
      await dessiner(await contenu(etat), f.get('Resources') ?? res, [1, 0, 0, 1, Math.min(x1, x2) - (b[0] ?? 0), Math.min(y1, y2) - (b[1] ?? 0)], items, 1);
    }
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const rangs = [];
    for (const it of items) { const r = rangs.at(-1); lettres += it.t.length; trous += it.t.split('�').length - 1; if (r && Math.abs(r.y - it.y) < 0.4 * Math.min(r.h, it.h)) r.items.push(it); else rangs.push({ y: it.y, h: it.h, items: [it] }); }
    for (const r of rangs) {
      r.items.sort((a, b) => a.x - b.x);
      const cel = []; let c = null;
      for (const it of r.items) {
        if (c && it.t === c.dernier && Math.abs(it.x - c.dx) < 0.15 * it.h) continue; // false bold: the same text drawn twice
        const e = c ? it.x - c.x2 : Infinity;
        if (!c || e > 0.9 * it.h) { c = { x: it.x, x2: it.x2, t: it.t }; cel.push(c); } else { c.t += (e > 0.15 * it.h ? ' ' : '') + it.t; c.x2 = Math.max(c.x2, it.x2); }
        c.dernier = it.t; c.dx = it.x;
      }
      const propres = cel.flatMap((k) => k.t.split(/\t| {3,}/).map((t2) => ({ x: k.x, x2: k.x2, t: t2.replace(/[\s   ]+/g, ' ').trim() }))).filter((k) => k.t);
      if (propres.length) lignes.push({ page: i + 1, cellules: propres });
    }
  }
  if (!lignes.length) {
    const connus = ['FlateDecode', 'LZWDecode', 'ASCII85Decode', 'ASCIIHexDecode', 'RunLengthDecode', 'DCTDecode', 'JPXDecode', 'CCITTFaxDecode', 'JBIG2Decode', 'Crypt', 'Type0', 'Type1', 'TrueType', 'Type3', 'MMType1'];
    const compte = (noms) => { const m = new Map(); for (const n of noms) { const k = connus.includes(n) ? n : 'autre'; m.set(k, (m.get(k) ?? 0) + 1); } return [...m].map(([k, n]) => `${k} ${n}`).join(', ') || 'aucun'; };
    const dicos = [...objets.values()].map(({ o }) => o).filter((o) => o instanceof Map), contenus = [];
    for (const { d } of pages.slice(0, 60)) { const c = d.get('Contents'); for (const x of Array.isArray(val(c)) ? val(c) : [c]) contenus.push((await contenu(x)).length); }
    // how the page is drawn when it holds no text: letters may be shapes (fills) or pictures. Only counts and typical sizes are told.
    const T = { remplis: 0, traits: 0, m: 0, l: 0, c: 0, re: 0, decoupes: 0, masques: 0 }, formesDe = new Map(), hauts = [], larges = [], sous = [], places = [], dessins = [];
    for (const [np, { d, res }] of pages.slice(0, 60).entries()) {
      let t = ''; const c = d.get('Contents'), xo = dict(dict(res).get('XObject'));
      for (const x of Array.isArray(val(c)) ? val(c) : [c]) t += `${await contenu(x)}\n`;
      const L = lecteur(t), pile = []; let ctm = [1, 0, 0, 1, 0, 0], a = [], pts = [], ns = 0, sp = [];
      const P = (x, y) => [x * ctm[0] + y * ctm[2] + ctm[4], x * ctm[1] + y * ctm[3] + ctm[5]];
      let ici = [0, 0];
      for (let o; (o = L.lire()) !== undefined;) {
        if (!o || o.op === undefined) { a.push(o); if (a.length > 2000) a = []; continue; }
        const v = a.map((x) => (typeof x === 'number' ? x : 0)), op = o.op, nomDo = a[0]?.n; a = [];
        if (op === 'q') pile.push(ctm); else if (op === 'Q') ctm = pile.pop() ?? ctm;
        else if (op === 'cm' && v.length === 6) ctm = mul(v, ctm);
        else if (op === 'm' || op === 'l') { T[op]++; if (op === 'm') ns++; ici = [v[0] ?? 0, v[1] ?? 0]; pts.push(ici); if (op === 'm' || !sp.length) sp.push([]); sp.at(-1).push(P(...ici)); }
        else if (op === 'c' || op === 'v' || op === 'y') { T.c++; for (let i = 0; i + 1 < v.length; i += 2) pts.push([v[i], v[i + 1]]);
          const q = op === 'v' ? [...ici, ...v] : op === 'y' ? [...v, v[2], v[3]] : v; if (q.length !== 6 || !sp.length) continue;
          for (let i = 1; i <= 6; i++) { const k = i / 6, u = 1 - k, e = [u ** 3, 3 * u * u * k, 3 * u * k * k, k ** 3]; sp.at(-1).push(P(e[0] * ici[0] + e[1] * q[0] + e[2] * q[2] + e[3] * q[4], e[0] * ici[1] + e[1] * q[1] + e[2] * q[3] + e[3] * q[5])); }
          ici = [q[4], q[5]]; }
        else if (op === 're') { T.re++; ns++; pts.push([v[0] ?? 0, v[1] ?? 0], [(v[0] ?? 0) + (v[2] ?? 0), (v[1] ?? 0) + (v[3] ?? 0)]); const [x, y, w, h] = [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0]; sp.push([P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)]); }
        else if (op === 'W' || op === 'W*') T.decoupes++;
        else if (/^(?:[fF]|f\*|[bB]\*?)$/.test(op)) {
          T.remplis++; sous.push(ns);
          if (pts.length) {
            const q = pts.map(([x, y]) => [x * ctm[0] + y * ctm[2] + ctm[4], x * ctm[1] + y * ctm[3] + ctm[5]]), xs = q.map((p) => p[0]), ys = q.map((p) => p[1]), min = (k) => k.reduce((p, n) => Math.min(p, n), Infinity), max = (k) => k.reduce((p, n) => Math.max(p, n), -Infinity);
            larges.push(max(xs) - min(xs)); hauts.push(max(ys) - min(ys));
            if (hauts.at(-1) < 40 && larges.at(-1) < 400 && dessins.length < 60000) dessins.push({ page: np + 1, sp, pair: op.includes('*') });
            const cle = q.map(([x, y]) => `${Math.round((x - q[0][0]) * 5)},${Math.round((y - q[0][1]) * 5)}`).join(' ');
            formesDe.set(cle, (formesDe.get(cle) ?? 0) + 1);
          }
          pts = []; ns = 0; sp = [];
        } else if (op === 'S' || op === 's') { T.traits++; pts = []; ns = 0; sp = []; } else if (op === 'n') { pts = []; ns = 0; sp = []; }
        else if (op === 'Do') { const x = dict(xo.get(nomDo)); if (val(x.get('ImageMask')) === true) T.masques++; places.push([Math.hypot(ctm[0], ctm[1]), Math.hypot(ctm[2], ctm[3])]); }
        else if (op === 'BI') { const f = /\sEI(?=\s)/g; f.lastIndex = L.pos; L.pos = f.exec(t) ? f.lastIndex : t.length; }
      }
    }
    const tri = (v) => { const k = [...v].sort((p, n) => p - n), q = (f) => (k.length ? Math.round(k[Math.floor((k.length - 1) * f)] * 10) / 10 : 0); return `${q(0.1)} / ${q(0.5)} / ${q(0.9)}`; };
    const infos = dict(trailers.map((t) => t.get('Info')).filter(Boolean).pop() ?? dicos.find((o) => o.get('Type')?.n === 'XRef' && o.has('Info'))?.get('Info'));
    const dit = ['Producer', 'Creator'].map((k) => String(val(infos.get(k))?.s ?? '').replace(/\0/g, '')).join(' ');
    const logiciels = ['Microsoft', 'Skia', 'Quartz', 'iText', 'Acrobat', 'Distiller', 'Adobe', 'Ghostscript', 'PDFium', 'Chrome', 'Firefox', 'cairo', 'Safari', 'Crystal', 'JasperReports', 'Apache FOP', 'PDFBox', 'OpenText', 'Exstream', 'Aspose', 'Oracle', 'SAP', 'wkhtmltopdf', 'Qt', 'Foxit', 'Samsung', 'Android', 'iOS', 'Word', 'PDFsharp', 'Telerik', 'Syncfusion', 'Prince', 'OpenPDF', 'PDFCreator', 'Bullzip', 'CutePDF', 'Nitro'].filter((n) => dit.toLowerCase().includes(n.toLowerCase()));
    const structure = [
      `logiciel : ${logiciels.join(', ') || (dit.trim() ? 'autre' : 'non indiqué')}`,
      `dessins remplis ${T.remplis}, traits ${T.traits}, découpes ${T.decoupes} ; points m ${T.m}, l ${T.l}, c ${T.c}, re ${T.re}`,
      `dessins différents ${formesDe.size}, revus 5 fois ou plus ${[...formesDe.values()].filter((n) => n >= 5).length}`,
      `taille des dessins (pt, petit / moyen / grand) : hauteur ${tri(hauts)}, largeur ${tri(larges)}, morceaux ${tri(sous)}`,
      `taille des images placées (pt) : largeur ${tri(places.map((p) => p[0]))}, hauteur ${tri(places.map((p) => p[1]))}, masques ${T.masques}`,
      `images du fichier (pixels) : ${[...new Set(dicos.filter((o) => val(o.get('Subtype'))?.n === 'Image').map((o) => `${Number(val(o.get('Width')))}x${Number(val(o.get('Height')))}`))].slice(0, 12).join(', ') || 'aucune'}`,
      `pages ${pages.length}, objets ${objets.size}`,
      `contenus ${contenus.length}, vides ${contenus.filter((n) => !n).length}, taille ${contenus.reduce((a, b) => a + b, 0)}`,
      `textes ${vu.textes}, sans police ${vu.sansPolice}, invisibles ${vu.invisibles}`,
      `images ${vu.images}, formes ${vu.formes}, annotations ${pages.reduce((n, { d }) => n + liste(d.get('Annots')).length, 0)}`,
      `polices : ${compte(dicos.filter((o) => val(o.get('Type'))?.n === 'Font' && !/^CIDFont/.test(val(o.get('Subtype'))?.n ?? '')).map((o) => val(o.get('Subtype'))?.n))}`,
      `filtres : ${compte(dicos.flatMap((o) => liste(o.get('Filter')).map((f) => val(f)?.n)))}`,
      `formulaire XFA : ${dicos.some((o) => o.has('XFA')) ? 'oui' : 'non'}`,
    ].join('\n');
    return { erreur: 'sans-texte', lignes, structure, dessins };
  }
  if (trous > lettres / 3) return { erreur: 'illisible', lignes: [] };
  return { lignes };
}
