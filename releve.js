// Finds the earnings per year in the lines of a statement. Pure: no DOM, no network. The person always checks the result.
// Rule: a row that is not clearly "year, amount of RRQ earnings" is left out and its year is told, never guessed.
export function montantDe(t) {
  const s = t.replace(/[\s\u00a0\u202f\u2009]+/g, ' ').trim().replace(/^\$ ?| ?\$$/g, '');
  if (!/^(?:\d{1,3}(?:[ .,]\d{3})+|\d+)(?:[.,]\d{1,2})?$/.test(s)) return null;
  const m = /^(.*?)(?:[.,](\d{1,2}))?$/.exec(s);
  return Number(`${m[1].replace(/[ .,]/g, '')}.${m[2] ?? 0}`);
}
/** The amounts written in one cell, or null when it holds anything else. */
export function montantsDe(cellule) {
  const t = cellule.replace(/\s*(?:[*†‡]+|\(\d\))$/, '').trim(), v = montantDe(t);
  if (v !== null) return [v];
  const bouts = t.match(/\d[\d .,]*\$/g);
  if (!bouts || bouts.length < 2 || bouts.join('').replace(/\s/g, '') !== t.replace(/\s/g, '')) return null;
  const vs = bouts.map(montantDe);
  return vs.includes(null) ? null : vs;
}

/**
 * lignes: from lireTextePdf. → {annees: [{year, montants, rpc}], colonnes, doublons, ecartees, totaux: [{libelle, montant}]}
 * montants: the amounts that may be RRQ earnings. ecartees: years seen on a line that was not understood.
 */
export function lireReleve(lignes, derniere = 2026) {
  const estAnnee = (t) => /^(?:19|20)\d\d$/.test(t) && +t >= 1966 && +t <= derniere;
  const RPC = /\bR\.?P\.?C\b|\bC\.?P\.?P\b|pensions? du canada|canada pension/i, RRQ = /\bR\.?R\.?Q\b|\bQ\.?P\.?P\b|rentes? du qu[ée]bec|qu[ée]bec pension/i;
  const role = (t) => (RPC.test(t) && !RRQ.test(t) ? 'rpc' : /cotisation|contribution/i.test(t) ? 'cot' : /maxim|plafond/i.test(t) ? 'max' : /revenu|gains|salaire|admissible|earnings/i.test(t) || RRQ.test(t) ? 'revenu' : /^ann[ée]es?$|^years?$/i.test(t.trim()) ? 'annee' : null);
  const etiquette = (t) => /^(?:R\.?R\.?Q\.?|R\.?P\.?C\.?|QPP|CPP)$/i.test(t);
  const milieu = (c) => (c.x + (c.x2 ?? c.x)) / 2;
  const annees = [], doublons = [], totaux = [], notees = new Set(), vues = new Set();
  let section = null, entetes = [], apresDonnees = true;
  const ajouter = (year, montants, rpc) => {
    const deja = annees.find((a) => a.year === year && a.rpc === rpc);
    if (!deja) annees.push({ year, montants, rpc }); else if (!doublons.includes(year)) doublons.push(year);
  };
  /** What a column is, from the headings above it: the nearest heading of each heading line. */
  const roleDe = (cellule) => {
    const rs = entetes.map((l) => l.reduce((m, h) => (!m || Math.abs(milieu(h) - milieu(cellule)) < Math.abs(milieu(m) - milieu(cellule)) ? h : m), null)).map((h) => role(h.t)).filter((r) => r && r !== 'annee');
    return ['rpc', 'cot', 'max', 'revenu'].find((r) => rs.includes(r)) ?? null;
  };
  const proche = (l, cellule) => l.reduce((m, h) => (!m || Math.abs(milieu(h) - milieu(cellule)) < Math.abs(milieu(m) - milieu(cellule)) ? h : m), null);
  /** A short mark under a "Notes" heading: it refers to a note, it is neither an amount nor a reason to leave the year out. */
  const estNote = (cellule) => cellule.t.length <= 8 && !/\$/.test(cellule.t) && entetes.some((l) => /^(?:notes?|renvois?|remarques?)$/i.test(proche(l, cellule).t.trim()));
  /** "Total" beside an RRQ and an RPC column is their sum, not the RRQ earnings. */
  const estSomme = (cellule) => entetes.some((l) => /^total$/i.test(proche(l, cellule).t.trim()) && l.some(({ t }) => RRQ.test(t)) && l.some(({ t }) => RPC.test(t)));
  const PAIRE = /(?:19|20)\d\d\s+\$?\d[\d .,]*\$/g;
  lignes.forEach((l, i) => {
    // "20 500 $ 2011": an amount and the next year set close together come as one cell
    const c = l.cellules.flatMap((cel) => cel.t.split(/(?<=\$)\s+(?=(?:19|20)\d\d\b)/).map((t) => ({ ...cel, t }))).flatMap((cel) => {
      const t =cel.t.replace(/^((?:19|20)\d\d)\s*(?:[*†‡]+|\(\d\))$/, '$1'), m = /^((?:19|20)\d\d)\s+(.+)$/.exec(t);
      if (m && estAnnee(m[1]) && montantsDe(m[2])?.length === 1) return [{ ...cel, t: m[1] }, { ...cel, t: m[2] }];
      const paires = t.match(PAIRE);
      if (paires?.length > 1 && paires.join('').replace(/\s/g, '') === t.replace(/\s/g, '')) return paires.flatMap((p) => [{ ...cel, t: p.slice(0, 4) }, { ...cel, t: p.slice(4).trim() }]);
      return [{ ...cel, t }];
    });
    const ans = c.map(({ t }, k) => (estAnnee(t) ? k : -1)).filter((k) => k >= 0);
    const texte = l.cellules.map(({ t }) => t).join(' ');
    if (!ans.length) {
      const dits = c.filter(({ t }) => role(t)), chiffres = c.some(({ t }) => montantsDe(t));
      if (!chiffres && dits.length >= 2) { if (apresDonnees) entetes = []; entetes.push(c); apresDonnees = false; }
      else if (!chiffres && c.length === 1 && texte.length < 90 && !/[.:;]$/.test(texte) && RPC.test(texte) !== RRQ.test(texte)) section = RPC.test(texte) ? 'rpc' : null;
      if (/cotisation|contribution/i.test(texte) && !/maxim|taux/i.test(texte)) {
        const sous = lignes[i + 1], ok = (ms) => ms.filter((x) => x !== null && x > 0);
        const dans = ok(c.flatMap(({ t }) => montantsDe(t) ?? (t.match(/\d[\d .,]*\$/g) ?? []).map(montantDe)));
        const bas = dans.length || !sous || sous.cellules.some(({ t }) => estAnnee(t.slice(0, 4))) ? [] : ok(sous.cellules.flatMap(({ t }) => montantsDe(t) ?? []));
        for (const montant of (dans.length ? dans : bas).slice(0, 3)) totaux.push({ libelle: texte.replace(/\$?\s*\d[\d .,]*\$?/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80), montant, fort: /total|somme/i.test(texte) });
      }
      return;
    }
    apresDonnees = true;
    ans.forEach((k) => vues.add(+c[k].t));
    // a line of years with the amounts below: only a line named as earnings, or the very next one when it has no name
    if (ans.length >= 2 && c.every(({ t }) => estAnnee(t) || role(t) === 'annee')) {
      for (let j = 1; j <= 3; j++) {
        const b = lignes[i + j]?.cellules;
        if (!b || b.some(({ t }) => estAnnee(t))) return;
        const ms = b.map(({ t }) => montantsDe(t)), noms = b.filter((_, n) => !ms[n]).map(({ t }) => t).join(' '), vals = ms.filter(Boolean);
        if (vals.length !== ans.length || vals.some((m) => m.length !== 1)) return;
        const r = noms ? role(noms) : j === 1 ? 'revenu' : null;
        if (r === 'revenu' || r === 'rpc') { const rpc = r === 'rpc' || section === 'rpc'; ans.forEach((n, q) => ajouter(+c[n].t, vals[q], rpc)); if (r === 'revenu') return; }
      }
      return;
    }
    const avant = c.slice(0, ans[0]);
    if (avant.some(({ t }) => !etiquette(t))) return; // "Maximum en 2025", "Rente à 65 ans, 2026": not a row
    let nomme = avant.map(({ t }) => t);
    ans.forEach((k, j) => {
      const montants = [], noms = nomme; let autre = false, rpcCol = 0, mots = false;
      nomme = [];
      for (const cel of c.slice(k + 1, ans[j + 1] ?? c.length)) {
        if (estNote(cel)) { notees.add(+c[k].t); continue; }
        const m = montantsDe(cel.t);
        if (m && estSomme(cel)) continue;
        if (m) { const r = m.length === 1 ? roleDe(cel) : null; if (r === 'rpc') { if (m[0] > 0) rpcCol++; } else if (r === 'cot' || r === 'max') autre = true; else montants.push(...m); }
        else if (/^[-–—]$/.test(cel.t)) { if (!roleDe(cel) || roleDe(cel) === 'revenu') montants.push(null); }
        else if (etiquette(cel.t)) noms.push(cel.t); else mots = true;
      }
      if (mots) return;
      const rpc = section === 'rpc' || noms.some((t) => RPC.test(t));
      if (montants.some((x) => x !== null)) ajouter(+c[k].t, montants, rpc); else if (rpcCol && !autre) ajouter(+c[k].t, [], true);
      if (rpcCol && montants.some((x) => x !== null) && !rpc) ajouter(+c[k].t, [], true);
    });
  });
  annees.sort((a, b) => a.year - b.year);
  totaux.sort((a, b) => b.fort - a.fort);
  const prises = new Set(annees.map((a) => a.year));
  return { annees, notees: [...notees].sort(), doublons: doublons.sort(), ecartees: [...vues].filter((y) => !prises.has(y)).sort(), totaux, colonnes: Math.max(0, ...annees.filter((a) => !a.rpc).map((a) => a.montants.length)) };
}

/** Years whose amount looks wrong: above the year's maximum, or far from both neighbours. */
export function douteux(lignes, rates) {
  return lignes.filter((x, i) => {
    const r = rates.find((k) => k.year === x.year), max = r ? Math.max(r.mga, r.mga2 ?? 0) : Infinity;
    const v = [lignes[i - 1], lignes[i + 1]].map((k) => k?.earnings).filter((k) => k > 0);
    return x.earnings > max + 1 || (v.length === 2 && x.earnings > 0 && (v.every((k) => x.earnings < k / 4) || v.every((k) => x.earnings > k * 4)));
  }).map((x) => x.year);
}

/** The layout of a statement without names, years or amounts. Words show only on lines made of the short list alone. */
export function masquer(lignes) {
  const FORTS = /^(?:année|années|revenu|revenus|travail|admissible|admissibles|cotisation|cotisations|total|rrq|rpc|régime|rentes|participation|versées|inscrits|supplémentaire|employeur|maximum)$/i, PETITS = /^(?:de|du|des|au|aux|le|la|les|et|vos|votre|québec|relevé|base)$/i;
  return lignes.map(({ page, cellules }) => {
    const mots = cellules.flatMap(({ t }) => t.match(/\p{L}[\p{L}\p{M}’'-]*/gu) ?? []), clair = mots.some((m) => FORTS.test(m)) && mots.every((m) => FORTS.test(m) || PETITS.test(m));
    return `${page}| ${cellules.map(({ x, t }) => {
      const v = /^(?:19|20)\d\d$/.test(t) ? 'AAAA' : montantsDe(t) ? montantsDe(t).map(() => 'MONTANT').join(' ') : t.split(/\s+/).map((m) => (/^(?:C-?\d[a-f]?|RL-2)$/i.test(m) ? m : /\d/.test(m) ? 'N' : clair ? m.replace(/[^\p{L}’'-]/gu, '') : /\p{L}/u.test(m) ? 'mot' : '?')).join(' ').replace(/(?:N ?)+/g, 'N ').trim();
      return `${Math.round(x / 40)}:${v}`;
    }).join(' | ')}`;
  }).join('\n');
}
