import { Search as SearchIcon } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import { candidatePath } from './lib/candidateLink';
import { navigate } from './lib/router';
import { ELECTIONS, STATE_INK, STATE_NAME, TYPE_NAME, when } from './electionIndex';
import { GUIDE_STATES, guidePath, type GuideId, type GuideState } from './hosts';
import type { SearchSlot } from './LandingBar';

// The home page's search, in its pinned bar: the state guides, every
// election in the index, and every guide's races, candidates, seat holders,
// judges up for retention and ballot questions (kyb-search.json, written at
// build time by scripts/seo/search-index.ts and fetched only once someone
// starts a search). A guide opens; a candidate opens their profile; a race,
// judge or question opens on its guide's ballot (#race=<id>); an election is
// picked on the index's timeline (Elections.tsx follows #el-<id>).

interface Hit { id: string; title: string; detail: string; ink: string; text: string; go: () => void; /** For the guides' people and contests: its election hasn't happened yet. */ soon?: boolean; name?: string }

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const HITS: Hit[] = [
  ...GUIDE_STATES.map((s: GuideState): Hit => ({
    id: `guide-${s}`, title: `${STATE_NAME[s]} ballot guide`, detail: 'November 2026 midterm: every race, judge and question', ink: STATE_INK[s],
    text: fold(`${STATE_NAME[s]} guide ballot 2026 midterm november`),
    go: () => navigate(`projects/know-your-ballot-${s}`),
  })),
  {
    id: 'guide-chicago-2027', title: 'Chicago ballot guide', detail: 'Feb 23, 2027 city election: mayor, clerk, treasurer, alderpersons and police district councils', ink: 'var(--chi-blue)',
    text: fold('chicago guide ballot 2027 city election mayor alderperson alderman ward police district council clerk treasurer february'),
    go: () => navigate('projects/know-your-ballot-chicago-2027'),
  },
  {
    id: 'guide-jacksonville-2027', title: 'Jacksonville ballot guide', detail: 'Mar 9, 2027 city election (May 18 runoffs): mayor, sheriff, county officers and City Council', ink: STATE_INK.florida,
    text: fold('jacksonville duval florida guide ballot 2027 city election mayor sheriff property appraiser tax collector supervisor council march may'),
    go: () => navigate('projects/know-your-ballot-jacksonville-2027'),
  },
  {
    id: 'guide-denver-2027', title: 'Denver ballot guide', detail: 'Apr 6, 2027 city election (Jun 1 runoffs): mayor, auditor, clerk and recorder and City Council', ink: STATE_INK.colorado,
    text: fold('denver colorado guide ballot 2027 city municipal election mayor auditor clerk recorder council at-large district april june'),
    go: () => navigate('projects/know-your-ballot-denver-2027'),
  },
  {
    id: 'guide-oak-park-2027', title: 'Oak Park ballot guide', detail: 'Apr 6, 2027 village election: trustees, District 97 and 200 school boards, library, parks and Triton College', ink: 'var(--op-gold)',
    text: fold('oak park illinois village guide ballot 2027 consolidated election trustee school board district 97 200 oprf library park district triton ranked choice april'),
    go: () => navigate('projects/know-your-ballot-oak-park-2027'),
  },
  {
    id: 'guide-wisconsin-2027', title: 'Wisconsin spring ballot guide', detail: 'Apr 6, 2027 (Feb 16 primary where needed): Supreme Court, Court of Appeals and circuit courts', ink: STATE_INK.wisconsin,
    text: fold('wisconsin spring 2027 guide ballot supreme court judge appeals circuit primary april february'),
    go: () => navigate('projects/know-your-ballot-wisconsin-2027'),
  },
  ...ELECTIONS.map((e): Hit => ({
    id: e.id, title: `${STATE_NAME[e.state]}: ${e.title}`, detail: `${when(e.date)} · ${e.what}`, ink: STATE_INK[e.state],
    text: fold(`${STATE_NAME[e.state]} ${e.title} ${TYPE_NAME[e.type]} ${when(e.date)} ${e.date} ${e.what}`),
    // The same election again: the address doesn't change, so say so.
    go: () => { if (location.hash === `#el-${e.id}`) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = `el-${e.id}`; },
  })),
];

// Each guide's colour, the same as its guide hit above.
const GUIDE_INK: Record<GuideId, string> = {
  ...Object.fromEntries(GUIDE_STATES.map((s) => [s, STATE_INK[s]])) as Record<GuideState, string>,
  'chicago-2027': 'var(--chi-blue)', 'jacksonville-2027': STATE_INK.florida, 'denver-2027': STATE_INK.colorado,
  'oak-park-2027': 'var(--op-gold)', 'wisconsin-2027': STATE_INK.wisconsin,
};
const KIND = ['race', 'judicial retention', 'ballot question'];

interface SearchIndex { g: [GuideId, string, string][]; r: [number, string, string, number][]; c: [number, string, string, number?][] }

/** Opens an address inside the app (a #race= link included), like navigate() but keeping the #. */
const open = (url: string) => { history.pushState({}, '', url); dispatchEvent(new PopStateEvent('popstate')); };

/** The guides' contests and people as hits: people first, so a name search leads with the person. */
function guideHits({ g, r, c }: SearchIndex): Hit[] {
  const today = new Date().toISOString().slice(0, 10);
  const names = r.map(() => [] as string[]);
  for (const [ri, name, , holder] of c) if (!holder) names[ri].push(name);
  const people = c.map(([ri, name, party, holder], i): Hit => {
    const [gi, raceId, title] = r[ri];
    const [gid, label, day] = g[gi];
    return {
      id: `p${i}`, title: name, name: fold(name), soon: day >= today, ink: GUIDE_INK[gid] ?? 'var(--gb-text)',
      detail: `${holder ? 'Holds the seat (not on this ballot)' : 'Candidate'}: ${title} · ${label}${party ? ` · ${party}` : ''}`,
      text: fold(`${name} ${party} ${title} ${label} ${holder ? 'incumbent seat holder' : 'candidate'}`),
      go: () => open(holder ? `${guidePath(gid, true)}#race=${encodeURIComponent(raceId)}` : candidatePath(gid, raceId, name)),
    };
  });
  const contests = r.map(([gi, raceId, title, kind], i): Hit => {
    const [gid, label, day] = g[gi];
    const who = names[i];
    return {
      id: `r${i}`, title, name: fold(title), soon: day >= today, ink: GUIDE_INK[gid] ?? 'var(--gb-text)',
      detail: `${label} · ${kind ? KIND[kind] : who.length ? `${who.length} candidate${who.length === 1 ? '' : 's'}: ${who.slice(0, 3).join(', ')}${who.length > 3 ? '…' : ''}` : 'no candidates yet'}`,
      text: fold(`${title} ${label} ${KIND[kind]} ${who.join(' ')}`),
      go: () => open(`${guidePath(gid, true)}#race=${encodeURIComponent(raceId)}`),
    };
  });
  return [...people, ...contests];
}

// Fetched once per visit, on the first search; a failed fetch leaves the guides and elections searchable.
let loading: Promise<Hit[]> | null = null;
const loadGuideHits = () => (loading ??= fetch('/kyb-search.json').then((res) => (res.ok ? res.json() : null)).then((d: SearchIndex | null) => (d ? guideHits(d) : [])).catch(() => []));

const MAX = 12;

export function HomeSearch({ autoFocus, onClose }: SearchSlot) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const [more, setMore] = useState<Hit[] | null>(null);
  const list = useId();
  // Start loading the guides' index as soon as there's a search to run.
  useEffect(() => { if (q && !more) loadGuideHits().then(setMore); }, [q, more]);
  const hits = useMemo(() => {
    const words = fold(q).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const match = (h: Hit) => words.every((w) => h.text.includes(w));
    // A person or contest ranks by how well its own name matches (every word
    // starting a word of it, then every word in it), then upcoming elections first.
    const rank = (h: Hit) => {
      const n = h.name ?? '';
      const starts = ` ${n.replace(/[^a-z0-9]+/g, ' ')}`;
      const inName = words.every((w) => n.includes(w)) ? (words.every((w) => starts.includes(` ${w.replace(/[^a-z0-9]+/g, ' ').trim()}`)) ? 2 : 1) : 0;
      return inName * 2 + (h.soon ? 1 : 0);
    };
    const people = (more ?? []).filter(match).map((h, i) => ({ h, i, r: rank(h) })).sort((a, b) => b.r - a.r || a.i - b.i).map((x) => x.h);
    // Guides first, then people and contests, then the election index.
    return [...HITS.filter((h) => h.id.startsWith('guide-') && match(h)), ...people, ...HITS.filter((h) => !h.id.startsWith('guide-') && match(h))].slice(0, MAX);
  }, [q, more]);
  const go = (h: Hit) => { setQ(''); onClose?.(); h.go(); };

  return (
    <div className="relative">
      <label htmlFor="kyb-home-search" className="sr-only">Search every guide: candidates, races, elections and states</label>
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--gb-text)]" aria-hidden="true" />
        <input
          id="kyb-home-search" name="search" type="text" role="combobox" autoFocus={autoFocus} inputMode="search" enterKeyHint="search" autoComplete="off"
          aria-expanded={!!q} aria-controls={list} aria-autocomplete="list" aria-activedescendant={hits[active] ? `${list}-${hits[active].id}` : undefined}
          value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (hits.length) setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length); }
            if (e.key === 'Enter' && hits[active]) go(hits[active]);
            if (e.key === 'Escape') { if (q) setQ(''); else onClose?.(); }
          }}
          placeholder="Search candidates, races, elections…"
          className="min-h-[52px] w-full rounded-2xl border-2 border-[var(--gb-border)] bg-[var(--gb-surface)] pl-12 pr-4 font-bold text-[var(--gb-text)] focus:border-[var(--gb-blue-hi)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gb-text)]"
        />
      </div>
      {q && (
        // Floats over the page, so the pinned bar keeps its height while you type.
        <div className="absolute inset-x-0 top-full z-40 mt-2 max-h-[50vh] overflow-y-auto rounded-2xl border-2 border-[var(--gb-border)] bg-[var(--gb-surface)] shadow-[0_12px_32px_rgba(0,0,0,0.35)]">
          <ul id={list} role="listbox" aria-label="Search results">
            {hits.map((h, i) => (
              <li key={h.id} id={`${list}-${h.id}`} role="option" aria-selected={i === active} onClick={() => go(h)} onMouseEnter={() => setActive(i)}
                className={`cursor-pointer border-b border-[var(--kyb-chip)] px-4 py-3 last:border-0 ${i === active ? 'bg-[var(--kyb-chip)]' : ''}`}>
                <span className="flex items-center gap-2 font-bold text-[var(--gb-text)]"><i aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: h.ink }} />{h.title}</span>
                <span className="block truncate text-sm text-[var(--gb-text)]">{h.detail}</span>
              </li>
            ))}
          </ul>
          {!hits.length && <p className="px-4 py-3 text-[15px]" role="status">{more ? `No candidate, race, election or guide matches “${q}”.` : 'Searching every guide…'}</p>}
        </div>
      )}
    </div>
  );
}
