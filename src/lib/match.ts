// The site's search matcher, shared by the home page, the results page and
// every guide's ballot search. No dependency, no index structure: each thing
// to find is "prepared" once (its words, folded), and a search scans them,
// which for the few thousand races and people the guides hold takes a few
// milliseconds.
//
// Forgiving on purpose: case and accents don't matter, words can come in any
// order, a word can be the start of one ("alder" finds Alderperson), a word of
// five or more letters can be one letter off ("pritzkr"), a short list of
// synonyms (alderman = alderperson, judge = justice, school board = board of
// education …) and "quoted phrases" for the exact words in that order.
//
// Ranking, best first: the search is the whole name or title; every word is a
// word of the title; every word is a word of the result; a word only starts one;
// a word was one letter off.

/** Lower case, no accents, "U.S." as "us", no apostrophes ("O'Malley" is "omalley"). */
export const fold = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\bu\.\s?s\.?(?![a-z])/g, 'us').replace(/['’]/g, '');

const WORD = /[\p{L}\p{N}]+/gu;
const ORDINAL = /^(\d+)(?:st|nd|rd|th)$/;

/** A text's words, folded; "5th" also gives "5", so "ward 5" finds the 5th Ward. */
export function words(s: string): string[] {
  const out: string[] = [];
  for (const w of fold(s).match(WORD) ?? []) {
    out.push(w);
    const n = w.match(ORDINAL)?.[1];
    if (n) out.push(n);
  }
  return out;
}

// Each line is one meaning. Multi-word entries match as a phrase.
const SYNONYMS: string[][] = [
  ['alderperson', 'alderman', 'alderwoman', 'alder', 'alderpersons', 'aldermen'],
  ['judge', 'justice', 'judges', 'justices'],
  ['school board', 'board of education'],
  ['congress', 'representative in congress', 'us representative', 'us house', 'congressman', 'congresswoman'],
  ['state representative', 'representative in state legislature', 'state house'],
  ['senator', 'senate'],
  ['question', 'questions', 'referendum', 'measure', 'proposal', 'amendment', 'proposition'],
  ['retention', 'retain'],
  ['democrat', 'democratic', 'dem'],
  ['republican', 'gop'],
  ['us', 'united states', 'federal'],
  ['lieutenant', 'lt'],
  ['governor', 'gov'],
  ['council member', 'councilmember', 'city council'],
];
const GROUP = new Map<string, string[]>();
for (const g of SYNONYMS) for (const s of g) GROUP.set(s, g);
const LONGEST = Math.max(...SYNONYMS.flat().map((s) => s.split(' ').length));

/** What one word (or phrase) of a search can match. */
interface Term {
  /** Any of these, as a whole word or, with spaces, a whole phrase. */
  alts: string[];
  /** The word as typed: it may also start a word, or be one letter off. */
  word?: string;
}

export interface Query {
  terms: Term[];
  /** The search's words, for "is this the whole title?". */
  line: string;
  /** Words to mark in a result. */
  marks: Set<string>;
  /** Typed words that may mark the start of a word. */
  starts: string[];
}

/** A thing to find: the words of its title, and of everything else it can be found by. */
export interface Prepared { title: string[]; rest: string[]; titleLine: string; allLine: string }

export function prepare(title: string, rest = ''): Prepared {
  const t = words(title);
  const r = words(rest);
  return { title: t, rest: r, titleLine: ` ${t.join(' ')} `, allLine: ` ${t.join(' ')} ${r.join(' ')} ` };
}

export function compile(q: string): Query {
  const terms: Term[] = [];
  // "Quoted phrases" match those words in that order, nothing looser.
  const loose = q.replace(/["“”]([^"“”]*)["“”]?/g, (_, phrase: string) => {
    const w = words(phrase);
    if (w.length) terms.push({ alts: [w.join(' ')] });
    return ' ';
  });
  const ws = words(loose);
  // words() adds "5" after "5th"; in a search that would be a second term, so drop it.
  const typed = ws.filter((w, i) => !(i > 0 && /^\d+$/.test(w) && ws[i - 1].match(ORDINAL)?.[1] === w));
  for (let i = 0; i < typed.length;) {
    let took = 0;
    for (let k = Math.min(LONGEST, typed.length - i); k >= 2 && !took; k--) {
      const g = GROUP.get(typed.slice(i, i + k).join(' '));
      if (g) { terms.push({ alts: g }); took = k; }
    }
    if (!took) { const w = typed[i]; terms.push({ alts: GROUP.get(w) ?? [w], word: w }); took = 1; }
    i += took;
  }
  const marks = new Set(terms.flatMap((t) => t.alts.flatMap((a) => a.split(' '))));
  return { terms, line: typed.join(' '), marks, starts: terms.flatMap((t) => (t.word && !/^\d+$/.test(t.word) ? [t.word] : [])) };
}

/** True when a and b differ by at most one letter added, dropped, changed or two swapped. */
export function oneOff(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0;
  while (i < la && i < lb && a[i] === b[i]) i++;
  if (la === lb) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

// How well one term matched: the level of match, and whether it was in the title.
const EXACT = 6, START = 4, TYPO = 2, IN_TITLE = 1;
const isNum = (w: string) => /^\d+$/.test(w);

function termScore(t: Term, p: Prepared, typos: string[]): number {
  let best = 0;
  for (const a of t.alts) {
    if (a.includes(' ')) {
      if (p.titleLine.includes(` ${a} `)) return EXACT + IN_TITLE;
      if (p.allLine.includes(` ${a} `)) best = EXACT;
    } else {
      if (p.title.includes(a)) return EXACT + IN_TITLE;
      if (!best && p.rest.includes(a)) best = EXACT;
    }
  }
  const w = t.word;
  if (best || !w || isNum(w)) return best;
  if (p.title.some((x) => x.startsWith(w))) return START + IN_TITLE;
  if (p.rest.some((x) => x.startsWith(w))) return START;
  if (w.length < 5) return 0;
  const near = (x: string) => x.length >= 4 && oneOff(w, x);
  const inTitle = p.title.find(near);
  if (inTitle) { typos.push(inTitle); return TYPO + IN_TITLE; }
  const inRest = p.rest.find(near);
  if (inRest) { typos.push(inRest); return TYPO; }
  return 0;
}

export interface Match {
  /** 5 the whole title, 4 every word a word of the title, 3 every word a whole word, 2 a word only starts one, 1 a word was one letter off. */
  tier: number;
  /** Within a tier, higher is better. */
  score: number;
  /** Words of the result that were matched one letter off, to mark them too. */
  typos: string[];
}

export function match(q: Query, p: Prepared): Match | null {
  if (!q.terms.length) return null;
  const typos: string[] = [];
  let low = EXACT + IN_TITLE, sum = 0;
  for (const t of q.terms) {
    const s = termScore(t, p, typos);
    if (!s) return null;
    low = Math.min(low, s);
    sum += s;
  }
  const tier = q.line && p.titleLine === ` ${q.line} ` ? 5 : low === EXACT + IN_TITLE ? 4 : low >= EXACT ? 3 : low >= START ? 2 : 1;
  // Shorter titles first: "Mayor" before "Mayor pro tem".
  return { tier, score: sum - p.title.length / 100, typos };
}

/** Best first: by tier, then `before` (e.g. upcoming elections first), then score, then the order given. */
export function rank<T>(items: T[], q: Query, prep: (x: T) => Prepared, before?: (x: T) => number): { item: T; m: Match }[] {
  const out: { item: T; m: Match; i: number }[] = [];
  items.forEach((item, i) => { const m = match(q, prep(item)); if (m) out.push({ item, m, i }); });
  return out.sort((a, b) => b.m.tier - a.m.tier || (before ? before(b.item) - before(a.item) : 0) || b.m.score - a.m.score || a.i - b.i);
}

/** Where to mark a text: [start, end) of each matched word, or of the typed start of a word. */
export function markRanges(text: string, q: Query, typos: string[] = []): [number, number][] {
  const out: [number, number][] = [];
  for (const m of text.matchAll(/[\p{L}\p{N}'’]+/gu)) {
    const raw = m[0], at = m.index ?? 0;
    const f = fold(raw);
    if (!f) continue;
    if (q.marks.has(f) || typos.includes(f) || q.marks.has(f.match(ORDINAL)?.[1] ?? '')) { out.push([at, at + raw.length]); continue; }
    const s = q.starts.find((w) => f.startsWith(w));
    // Mark just the typed part when folding kept the length ("Alder|person"), else the whole word.
    if (s) out.push([at, at + (f.length === raw.length ? s.length : raw.length)]);
  }
  return out;
}

/** Every word in the things searched, with how often it appears, for "Did you mean". */
export function vocabulary(all: Prepared[]): Map<string, number> {
  const v = new Map<string, number>();
  for (const p of all) for (const w of [...p.title, ...p.rest]) if (w.length > 2 && !isNum(w)) v.set(w, (v.get(w) ?? 0) + 1);
  return v;
}

/** Edit distance (two swapped letters count as one edit), giving up past `max`. */
export function distance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], before[j - 2] + 1);
      low = Math.min(low, cur[j]);
    }
    if (low > max) return max + 1;
    before = prev;
    prev = cur;
  }
  return prev[b.length];
}

/**
 * A corrected search, when a word of it is in nothing searched but close to
 * words that are (two letters off for words of five or more, one for shorter
 * ones): the closest combination, the more common words first, that `works`
 * (finds something); null when there's nothing to correct or nothing works.
 */
export function suggest(q: string, vocab: Map<string, number>, works: (s: string) => boolean = () => true): string | null {
  const typed = fold(q).match(WORD) ?? [];
  // Each word's options: itself, or its nearest words in the vocabulary.
  const options = typed.map((w): [string, number][] => {
    if (w.length < 3 || isNum(w) || vocab.has(w) || GROUP.has(w)) return [[w, 0]];
    for (const v of vocab.keys()) if (v.startsWith(w)) return [[w, 0]];
    const max = w.length >= 5 ? 2 : 1;
    const near: [string, number, number][] = [];
    for (const [v, n] of vocab) { const d = distance(w, v, max); if (d <= max) near.push([v, d, n]); }
    near.sort((a, b) => a[1] - b[1] || b[2] - a[2]);
    return near.length ? near.slice(0, 4).map(([v, d]) => [v, d]) : [[w, 0]];
  });
  if (options.every((o) => o.length === 1 && o[0][1] === 0)) return null;
  // Every combination, fewest letters changed first; at most a few dozen are tried.
  let combos: [string[], number][] = [[[], 0]];
  for (const o of options) combos = combos.flatMap(([ws, d]) => o.map(([w, e]): [string[], number] => [[...ws, w], d + e])).slice(0, 64);
  combos.sort((a, b) => a[1] - b[1]);
  for (const [ws] of combos.slice(0, 32)) { const s = ws.join(' '); if (s !== typed.join(' ') && works(s)) return s; }
  return null;
}
