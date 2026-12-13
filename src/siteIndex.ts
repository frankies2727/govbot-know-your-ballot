import type { ComboResults } from './components/SearchCombo';
import { candidatePath } from './lib/candidateLink';
import { compile, markRanges, prepare, rank, type Prepared } from './lib/match';
import { openHref } from './lib/router';
import { ELECTIONS, STATE_INK, STATE_NAME, TYPE_NAME } from './electionIndex';
import { GUIDE_STATES, guidePath, type GuideId, type GuideState } from './hosts';

// Everything the site-wide search finds (the home page's box and the results
// page, /search): the guides, every election in the index, and every guide's
// races, candidates, seat holders, judges and ballot questions. Those last
// come from kyb-search.json, written at build time by
// scripts/seo/search-index.ts and fetched once per visit, only when a search
// starts. Each result is a plain link: a guide or a candidate's profile, a
// contest on its guide's ballot (#race=<id>), an election on the home page's
// timeline (#el-<id>, Elections.tsx).

export type Group = 'guides' | 'candidates' | 'races' | 'judges' | 'questions';

/** The groups, in the order they're shown when they match equally well. */
export const GROUPS: { id: Group; label: string }[] = [
  { id: 'candidates', label: 'Candidates' },
  { id: 'races', label: 'Races' },
  { id: 'judges', label: 'Judges' },
  { id: 'questions', label: 'Ballot questions' },
  { id: 'guides', label: 'Guides & elections' },
];

export interface Entry {
  id: string;
  group: Group;
  title: string;
  /** One line: office · place, or what the guide covers. */
  context: string;
  /** "Feb 23, 2027", or "Nov 2026 · past". */
  when: string;
  past: boolean;
  /** The guide's or state's colour, for the dot. */
  ink: string;
  href: string;
  /** What it is: "Candidate", "Seat holder", "Election". */
  tag: string;
  /** What opening it does: "Open profile". */
  action: string;
  p: Prepared;
}

const TODAY = new Date().toISOString().slice(0, 10);
const at = (iso: string) => new Date(`${iso}T12:00:00Z`);
const DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const MONTH = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const whenOf = (iso: string) => (iso < TODAY ? `${MONTH.format(at(iso))} · past` : DAY.format(at(iso)));

// Each guide's colour.
const GUIDE_INK: Record<GuideId, string> = {
  ...Object.fromEntries(GUIDE_STATES.map((s) => [s, STATE_INK[s]])) as Record<GuideState, string>,
  'chicago-2027': 'var(--chi-blue)', 'jacksonville-2027': STATE_INK.florida, 'denver-2027': STATE_INK.colorado,
  'oak-park-2027': 'var(--op-gold)', 'river-forest-2027': 'var(--rf-gold)', 'berwyn-2027': 'var(--bw-gold)', 'wisconsin-2027': STATE_INK.wisconsin,
};

const NOV_2026 = 'November 2026 midterm: every race, judge and question';
// The guides: what each covers, and the words it's found by.
const GUIDES: { id: GuideId; title: string; detail: string; day: string; words: string }[] = [
  ...GUIDE_STATES.map((s) => ({ id: s, title: `${STATE_NAME[s]} ballot guide`, detail: NOV_2026, day: '2026-11-03', words: 'midterm general' })),
  { id: 'chicago-2027', title: 'Chicago ballot guide', detail: 'City election: mayor, clerk, treasurer, alderpersons and police district councils', day: '2027-02-23', words: 'city municipal alderperson ward police district council clerk treasurer illinois' },
  { id: 'jacksonville-2027', title: 'Jacksonville ballot guide', detail: 'City election (May 18 runoffs): mayor, sheriff, county officers and City Council', day: '2027-03-09', words: 'duval florida city sheriff property appraiser tax collector supervisor council runoff' },
  { id: 'denver-2027', title: 'Denver ballot guide', detail: 'City election (Jun 1 runoffs): mayor, auditor, clerk and recorder and City Council', day: '2027-04-06', words: 'colorado city municipal auditor clerk recorder council at-large runoff' },
  { id: 'oak-park-2027', title: 'Oak Park ballot guide', detail: 'Village election: trustees, District 97 and 200 school boards, library, parks and Triton College', day: '2027-04-06', words: 'illinois village consolidated trustee school board oprf library park district triton ranked choice' },
  { id: 'river-forest-2027', title: 'River Forest ballot guide', detail: 'Village election: trustees, District 90 and 200 school boards, library, parks and Triton College', day: '2027-04-06', words: 'illinois village consolidated trustee school board oprf library park district triton' },
  { id: 'berwyn-2027', title: 'Berwyn ballot guide', detail: 'School boards (Districts 98, 100 and 201), Morton College and the park districts', day: '2027-04-06', words: 'illinois city consolidated school board morton college park district cicero' },
  { id: 'wisconsin-2027', title: 'Wisconsin spring ballot guide', detail: 'Spring election (Feb 16 primary where needed): Supreme Court, Court of Appeals and circuit courts', day: '2027-04-06', words: 'supreme court judge appeals circuit primary' },
];

/** The guides and the election index: known without fetching anything. */
function localEntries(): Entry[] {
  return [
    ...GUIDES.map((g): Entry => ({
      id: `guide-${g.id}`, group: 'guides', title: g.title, context: g.detail, when: whenOf(g.day), past: g.day < TODAY, ink: GUIDE_INK[g.id],
      href: guidePath(g.id), tag: 'Guide', action: 'Open the guide', p: prepare(g.title, `${g.detail} ${g.words} guide ballot ${g.day.slice(0, 4)}`),
    })),
    ...ELECTIONS.map((e): Entry => ({
      id: `el-${e.id}`, group: 'guides', title: `${STATE_NAME[e.state]}: ${e.title}`, context: e.what, when: whenOf(e.date), past: e.date < TODAY, ink: STATE_INK[e.state],
      href: `/#el-${e.id}`, tag: 'Election', action: 'See it on the calendar', p: prepare(`${STATE_NAME[e.state]} ${e.title}`, `${TYPE_NAME[e.type]} election ${e.what} ${e.date.slice(0, 4)} ${MONTH.format(at(e.date))}`),
    })),
  ];
}

/** kyb-search.json: [guide id, place, date], [guide, contest id, title, kind 0 race | 1 retention | 2 question], [contest, name, party, holds the seat?]. */
interface SearchIndex { g: [GuideId, string, string][]; r: [number, string, string, number][]; c: [number, string, string, number?][] }

const JUDICIAL = /\b(judge|justice|court)\b/i;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** The guides' contests and people, prepared a slice at a time so a slow phone never stalls on it. */
async function guideEntries({ g, r, c }: SearchIndex): Promise<Entry[]> {
  const names = r.map(() => [] as string[]);
  for (const [ri, name, , holder] of c) if (!holder) names[ri].push(name);
  const out: Entry[] = [];
  const SLICE = 400;
  const rows = [...c.map((x, i) => ['c', i, x] as const), ...r.map((x, i) => ['r', i, x] as const)];
  for (let s = 0; s < rows.length; s += SLICE) {
    if (s) await new Promise((done) => setTimeout(done));
    for (const row of rows.slice(s, s + SLICE)) {
      if (row[0] === 'c') {
        const [ri, name, party, holder] = row[2];
        const [gi, raceId, office] = r[ri];
        const [gid, place, day] = g[gi];
        const context = `${holder ? 'Holds the seat (not on this ballot): ' : ''}${office} · ${place}${party ? ` · ${party}` : ''}`;
        out.push({
          id: `c${row[1]}`, group: 'candidates', title: name, context, when: whenOf(day), past: day < TODAY, ink: GUIDE_INK[gid] ?? 'var(--gb-text)',
          href: holder ? `${guidePath(gid, true)}#race=${encodeURIComponent(raceId)}` : candidatePath(gid, raceId, name),
          tag: holder ? 'Seat holder' : 'Candidate', action: holder ? 'See the race' : 'Open profile',
          p: prepare(name, `${party} ${office} ${place} ${holder ? 'incumbent holds seat' : 'candidate'}`),
        });
      } else {
        const [gi, raceId, title, kind] = row[2];
        const [gid, place, day] = g[gi];
        const who = names[row[1]];
        const group: Group = kind === 2 ? 'questions' : kind === 1 || JUDICIAL.test(title) ? 'judges' : 'races';
        const context = `${place} · ${kind === 1 ? 'Judicial retention: yes or no' : kind === 2 ? 'Ballot question' : who.length ? `${plural(who.length, 'candidate')}: ${who.slice(0, 3).join(', ')}${who.length > 3 ? '…' : ''}` : 'No candidates yet'}`;
        out.push({
          id: `r${row[1]}`, group, title, context, when: whenOf(day), past: day < TODAY, ink: GUIDE_INK[gid] ?? 'var(--gb-text)',
          href: `${guidePath(gid, true)}#race=${encodeURIComponent(raceId)}`,
          tag: kind === 2 ? 'Ballot question' : kind === 1 ? 'Retention' : group === 'judges' ? 'Judicial race' : 'Race',
          action: kind === 2 ? 'Read the question' : 'See the race',
          p: prepare(title, `${place} ${kind === 1 ? 'judicial retention judge' : kind === 2 ? 'ballot question' : 'race'} ${who.join(' ')}`),
        });
      }
    }
  }
  return out;
}

export interface SiteIndex { entries: Entry[]; /** The guides' races and people couldn't be fetched: only guides and elections are searchable. */ partial: boolean }

let loading: Promise<SiteIndex> | null = null;
/** Everything searchable, fetched and prepared once per visit. */
export function loadSiteIndex(): Promise<SiteIndex> {
  return (loading ??= (async () => {
    const local = localEntries();
    try {
      const res = await fetch('/kyb-search.json');
      if (!res.ok) throw new Error(String(res.status));
      return { entries: [...await guideEntries(await res.json()), ...local], partial: false };
    } catch {
      loading = null; // the next search tries again
      return { entries: local, partial: true };
    }
  })());
}

/** The home page's box: the best few results as you type, waiting for the index. */
export async function homeSearch(): Promise<(q: string) => ComboResults> {
  const { entries } = await loadSiteIndex();
  return (q) => {
    const query = compile(q);
    const hits = rank(entries, query, (e) => e.p, (e) => (e.past ? 0 : 1));
    return {
      total: hits.length,
      options: hits.slice(0, 8).map(({ item: e, m }) => ({
        key: e.id, title: e.title, titleMarks: markRanges(e.title, query, m.typos), detail: e.context, detailMarks: markRanges(e.context, query, m.typos),
        ink: e.ink, tag: `${e.tag} · ${e.when}`, go: () => openHref(e.href),
      })),
    };
  };
}
