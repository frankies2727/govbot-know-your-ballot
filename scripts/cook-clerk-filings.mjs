// Suburban Cook's school board filers from the Cook County Clerk's Candidate Filing
// page (cookcountyclerkil.gov/elections/results-and-election-data/election-results/candidate-filing),
// saved from a browser. The Clerk's site turns away automated requests (a
// Cloudflare block, even to a real browser), so a person saves the page (Election
// Date: April 06, 2027; Status: All) and runs:
//   node scripts/cook-clerk-filings.mjs <saved page.txt|.pdf> [more copies…] [YYYY-MM-DD it was saved]
// Best: select the whole page, copy and paste it into a text file (nothing is lost). A
// PDF works too (cards from a narrow window, or a table), though printing can drop rows
// at page breaks; several copies merge. It writes scripts/cook-2027/clerk-filings.json, every filing on
// the page, which each suburban Cook guide maps to its own races (clerkFilings). Only
// jurisdiction, term, name, filing date and status are kept: the page also prints each
// candidate's home address, which is never copied.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

export const CLERK_PAGE = 'https://www.cookcountyclerkil.gov/elections/results-and-election-data/election-results/candidate-filing';
const FILE = new URL('cook-2027/clerk-filings.json', import.meta.url);

/**
 * This guide's filers: each filing `raceOf(jurisdiction, term)` maps to one of its
 * races, with the saved copy's details ({ source, read, filings: [{ race, name, filed, status }] }).
 */
export function clerkFilings(raceOf) {
  const all = JSON.parse(readFileSync(FILE, 'utf8'));
  const filings = all.filings
    .map((f) => ({ race: raceOf(f.jurisdiction, f.term), name: f.name.replace(/'([^']+)'/, '“$1”'), filed: f.filed, status: f.status }))
    .filter((f) => f.race);
  return { source: all.source, read: all.read, rows: all.rows, total: all.total, filings };
}

/** Records from `pdftotext -layout` text: the page's left menu shares lines with them, so each field is read from its label. */
export function parseFilings(text) {
  const label = /(Jurisdiction|Office|Term|Candidate|Party|Address|Filing Date|Status):\s*(.*)$/;
  const recs = [];
  let cur = null, last = null;
  for (const line of text.split('\n')) {
    const m = line.match(label);
    if (m) {
      if (m[1] === 'Jurisdiction') recs.push((cur = {}));
      if (cur) cur[m[1]] = m[2].trim();
      last = m[1];
    } else if (cur && last === 'Jurisdiction' && line.trim()) {
      // A long jurisdiction name wraps onto the next line ("… High School District" / "201").
      if (!/[()/]/.test(line)) cur.Jurisdiction += ` ${line.trim()}`;
      last = null;
    }
  }
  return recs.map((r) => ({ jurisdiction: r.Jurisdiction, term: r.Term, name: r.Candidate, filed: (r['Filing Date'] ?? '').replaceAll('/', '-'), status: r.Status ?? '' }));
}

/**
 * The same page printed in its wide table layout, read from `pdftotext -bbox`
 * (each word with its box): the columns sit at fixed x positions, a word too
 * long for its column breaks onto the next line ("Contrera" / "s"), and a row
 * cut by a page break continues at the top of the next page. The address
 * column is read past, never kept; this layout prints no status column.
 */
export function parseTable(bbox) {
  // A narrower printout keeps only the first five columns (no address, no filing date).
  const ALL = [['JURIS', 'jurisdiction'], ['OFFIC', 'office'], ['TERM', 'term'], ['CAND', 'name'], ['PART', 'party'], ['ADDR', 'address'], ['FILIN', 'filed']];
  let COLS = [];
  const recs = [];
  let header = null; // each column's left edge, from the header row ("JURIS", "OFFIC", …)
  let cut = null; // the top half of a row a page break cut
  // Lines of one cell: a word broken mid-way goes on with a small letter ("Goldber" / "g") or, in a date, a digit ("2026/11/1" / "6").
  // A hyphen at a line's end joins too ("Jackson-" / "Williams"). The page pads cells with odd spaces, folded to one.
  const tidy = (x) => x.replace(/[\s\p{Zs}\p{Cf}\p{Co}]+/gu, ' ').trim();
  const join = (text, t) => {
    [text, t] = [tidy(text || ''), tidy(t || '')];
    if (!text || !t) return text || t;
    const broken = /\p{Ll}$/u.test(text) && /^\p{Ll}/u.test(t) || /\/\d$/.test(text) && /^\d\b/.test(t) || /\p{L}-$/u.test(text);
    return `${text}${broken ? '' : ' '}${t}`;
  };
  for (const page of bbox.split(/<page\b/).slice(1)) {
    const words = [...page.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)]
      .map((m) => ({ x0: +m[1], y0: +m[2], x1: +m[3], y1: +m[4], t: m[5].replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"') }));
    const head = words.find((w) => w.t === 'JURIS');
    if (head && !header) {
      // The header's words wrap ("JURIS / DICTI / ON") and centre, so each column is found by its first word.
      const found = ALL.map(([t, k]) => [k, words.find((w) => w.t === t && Math.abs(w.y0 - head.y0) < 40)?.x0]).filter(([, x]) => x != null);
      if (['jurisdiction', 'term', 'name'].every((k) => found.some(([c]) => c === k))) {
        found.sort((a, b) => a[1] - b[1]);
        COLS = found.map(([k]) => k);
        header = found.map(([, x]) => x);
      }
    }
    if (!header) continue;
    const left = header[0] - 4, right = header.at(-1) + (header[1] - header[0]);
    const col = (w) => { let i = 0; while (i + 1 < header.length && w.x0 >= header[i + 1] - 4) i++; return i; };
    // The site's footer ("CLERK'S OFFICE · ABOUT · OTHER GOVERNMENT LINKS") ends the table on the last page.
    const about = words.find((w) => w.t === 'ABOUT' && words.some((v) => v.t === 'LINKS' && Math.abs(v.y0 - w.y0) < 2));
    // …and its links ("(/contact-us)", "(https://www.cookcountytreasurer.com/)") can spill onto one more page.
    const link = words.filter((w) => w.x0 >= left && /^\((https?:|\/)/.test(w.t) && !(head && w.y0 <= head.y1)).map((w) => w.y0);
    const end = Math.min(about ? about.y0 - 2 : Infinity, link.length ? Math.min(...link) - 2 : Infinity);
    const body = words.filter((w) => w.x0 >= left && w.x1 <= right + 4 && w.y0 < end && !(head && w.y0 <= head.y1 + 45)).sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
    // Rows: a new one starts where a word begins well below everything so far (the rule between rows).
    const rows = [];
    let cur = null, bottom = -Infinity;
    for (const w of body) {
      if (!cur || w.y0 > bottom + 6) rows.push((cur = [])), bottom = -Infinity;
      cur.push(w); bottom = Math.max(bottom, w.y1);
    }
    for (const [i, row] of rows.entries()) {
      const cells = COLS.map((_, c) => {
        const ws = row.filter((w) => col(w) === c);
        const lines = [];
        for (const w of ws) { const l = lines.find((x) => Math.abs(x.y - w.y0) < 3); if (l) l.ws.push(w); else lines.push({ y: w.y0, ws: [w] }); }
        lines.sort((a, b) => a.y - b.y);
        return lines.reduce((text, l) => join(text, l.ws.sort((a, b) => a.x0 - b.x0).map((w) => w.t).join(' ')), '');
      });
      const rec = Object.fromEntries(COLS.map((k, c) => [k, cells[c]]));
      // A page break cuts a row in two: its top half ends one page, the rest starts the next.
      if (i === 0 && cut) { for (const k of COLS) rec[k] = join(cut[k], rec[k]); cut = null; }
      // A whole row has its term (the middle of the row, so a page break leaves it on one half).
      if (/^\d+$/.test(rec.term ?? '') && rec.name) { recs.push(rec); continue; }
      if (i === rows.length - 1) cut = rec;
      else if (i === 0 && recs.length) { const last = recs.at(-1); for (const k of COLS) last[k] = join(last[k], rec[k]); }
    }
  }
  return recs.map((r) => ({ jurisdiction: tidy(r.jurisdiction), term: tidy(r.term), name: tidy(r.name), filed: ((r.filed ?? '').match(/^\d{4}\/\d{1,2}\/\d{1,2}/)?.[0] ?? '').replace(/\/(\d)(?=\/|$)/g, '/0$1').replaceAll('/', '-'), status: '' }));
}

/**
 * The page copied as text (select all, copy, paste into a text file): no page breaks,
 * so nothing is lost. Each filing is jurisdiction, office, term, candidate, party, one
 * or two address lines (read past, never kept), the filing date and time, then a
 * status line when there is one ("Challenged", "Withdrawn", "Removed").
 */
export function parseText(text) {
  const L = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const starts = (i) => i + 4 < L.length && /^\d+$/.test(L[i + 2]) && /^[A-Z]{2,4}$/.test(L[i + 4]);
  const recs = [];
  for (let i = 0; i < L.length;) {
    if (!starts(i)) { i++; continue; }
    let j = i + 5;
    while (j < L.length && !/^\d{4}\/\d{2}\/\d{2}$/.test(L[j])) j++;
    let k = j + 2; // past the date and its time
    const status = k < L.length && !starts(k) ? L[k++] : '';
    recs.push({ jurisdiction: L[i], term: L[i + 2], name: L[i + 3], filed: (L[j] ?? '').replaceAll('/', '-'), status });
    i = k;
  }
  return recs;
}

/**
 * Several saved copies of the same page as one list: each printout can lose a few rows at
 * its page breaks, and different ones lose different rows. A filing is the same one when
 * its jurisdiction, term and name agree; the first copy with a filing date gives it.
 */
export function mergeCopies(copies) {
  const key = (f) => [f.jurisdiction, f.term, f.name].join('|').toLowerCase().replace(/[^a-z0-9|]+/g, '');
  const out = new Map();
  for (const f of copies.flat()) {
    const had = out.get(key(f));
    if (!had) out.set(key(f), { ...f });
    else { if (!had.filed && f.filed) had.filed = f.filed; if (!had.status && f.status) had.status = f.status; }
  }
  return [...out.values()];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const read = args.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a));
  const pdfs = args.filter((a) => a !== read);
  if (!pdfs.length) throw new Error('usage: node scripts/cook-clerk-filings.mjs <saved page.txt|.pdf> [<another copy> …] [YYYY-MM-DD saved]');
  let total = null;
  const copies = pdfs.map((pdf) => {
    if (/\.txt$/i.test(pdf)) { // the page copied as text
      const text = readFileSync(pdf, 'utf8');
      total ??= Number(text.match(/(\d+)\s+Total/)?.[1]) || null;
      const recs = parseText(text);
      console.log(`${pdf}: ${recs.length} filings (text)`);
      return recs;
    }
    const pdftotext = (...a) => execFileSync('pdftotext', [...a, pdf, '-'], { encoding: 'utf8', maxBuffer: 1 << 28 });
    const text = pdftotext('-layout');
    const cards = /Jurisdiction:/.test(text);
    const recs = cards ? parseFilings(text) : parseTable(pdftotext('-bbox'));
    total ??= Number(text.match(/(\d+)\s+Total/)?.[1]) || null; // what the page said it lists
    console.log(`${pdf}: ${recs.length} filings (${cards ? 'cards' : 'table'})`);
    return recs;
  });
  const all = mergeCopies(copies);
  const out = { source: CLERK_PAGE, read: read ?? new Date().toISOString().slice(0, 10), total, rows: all.length, filings: all };
  writeFileSync(FILE, `${JSON.stringify(out, null, 1)}\n`);
  console.log(`Cook County Clerk: ${all.length} filings${total ? ` of the ${total} the page lists` : ''}`);
  if (total && all.length < total) console.warn(`${total - all.length} filings are missing from these copies: copy the page as text instead (select all, copy, paste into a .txt file)`);
}
