import { compile, fold, markRanges, prepare, rank, type Prepared, type Query } from './lib/match';
import type { ComboResults } from './components/SearchCombo';
import type { StateConfig } from './state';
import type { Measure, Race, Retention } from './types';
import type { BallotSearchProps, Hit } from './Search';

// A guide's ballot search (Search.tsx), loaded on the box's first focus or
// keystroke: the ballot's contests prepared for src/lib/match.ts, and, when
// the voter's ballot has no match, the contests on other ballots that do.

export interface Ballot { races: Race[]; retentions: Retention[]; measures: Measure[] }

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** With `places`, a contest also matches the neighborhoods and suburbs it covers. */
type Entry = Hit & { p: Prepared; places?: string[] };

function index(b: Ballot, sections: Record<string, string>, { areaLabel, scopeLabel, region }: StateConfig, places?: Record<string, string[]>): Entry[] {
  const entries: Entry[] = [
    ...b.races.map((r) => ({
      id: r.id, section: r.section, title: r.office,
      detail: r.candidates.map((c) => c.name).join(' · '),
      about: [sections[r.section], areaLabel(r), r.candidates.length ? count(r.candidates.length, 'candidate') : 'write-in only'].join(' · '),
      area: r.area ? `${r.area.type}:${r.area.id}` : undefined,
      p: prepare(r.office, r.candidates.map((c) => `${c.name} ${c.party}`).join(' ')),
    })),
    ...b.retentions.map((r) => ({
      id: r.id, section: 'retention', title: `Retain ${r.judge}?`, detail: `${r.court} · ${r.withdrawn ? 'withdrew, votes won’t count' : 'judicial retention'}`,
      about: `${sections.retention} · All of ${region} · yes or no`,
      p: prepare(`Retain ${r.judge}?`, `${r.court} retention judge`),
    })),
    ...b.measures.map((m) => ({
      id: m.id, section: 'measures', title: m.title, detail: 'Ballot question',
      about: `${sections.measures} · ${scopeLabel(m)} · yes or no`,
      area: m.scope.type === 'ward' ? `ward:${m.scope.id}` : m.scope.type === 'precinct' ? `precinct:${m.scope.ward}-${m.scope.precinct}` : undefined,
      p: prepare(m.title, `${m.question} referendum question`),
    })),
  ];
  if (places) for (const e of entries) if (e.area && places[e.area]) e.places = places[e.area].map(fold);
  return entries;
}

// Every word must match ("ford 7th" finds IL-7's La Shawn Ford), best first,
// then any contest covering a place whose name the search starts ("oak park", not "Oak Forest").
function find(idx: Entry[], query: Query, q: string): { h: Entry; typos?: string[] }[] {
  const hits = rank(idx, query, (e) => e.p).map(({ item, m }) => ({ h: item, typos: m.typos }));
  const phrase = fold(q).trim().replace(/\s+/g, ' ');
  if (!phrase) return hits;
  const found = new Set(hits.map((x) => x.h));
  return [...hits, ...idx.filter((e) => !found.has(e) && e.places?.some((p) => p.startsWith(phrase))).map((h) => ({ h }))];
}

const SHOWN = 8;
const SHOWN_ELSEWHERE = 5;
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/** The search over one ballot, for the box. `act` is read at the moment a result is chosen. */
export function ballotSearch({ ballot, everywhere, sections, places }: Pick<BallotSearchProps, 'ballot' | 'everywhere' | 'sections' | 'places'>, config: StateConfig, act: () => Pick<BallotSearchProps, 'onJump' | 'hrefFor'>) {
  const mine = index(ballot, sections, config);
  // Every contest in the region: only built the first time a search comes up empty.
  let all: Entry[] | null = null;
  return (q: string): ComboResults => {
    const query = compile(q);
    const hits = find(mine, query, q);
    const { hrefFor } = act();
    const elsewhere = !hits.length && everywhere ? find((all ??= index(everywhere, sections, config, places)), query, q).map((x) => x.h) : [];
    return {
      total: hits.length,
      options: hits.slice(0, SHOWN).map(({ h, typos }) => ({
        key: h.id, title: h.title, titleMarks: markRanges(h.title, query, typos), detail: h.detail, detailMarks: markRanges(h.detail, query, typos), newTab: !!hrefFor,
        go: () => { const a = act(); if (a.hrefFor) window.open(a.hrefFor(h), '_blank', 'noopener'); else a.onJump(h); },
      })),
      note: (
        <div className="space-y-2 px-4 py-3 text-[15px]">
          <p>Nothing on {everywhere ? 'your ballot' : `any ${config.region} ballot`} matches “{q.trim()}”.</p>
          {elsewhere.length > 0 && (
            <>
              <p>{elsewhere.length === 1 ? 'One contest matches' : `${elsewhere.length} contests match`} on other ballots in {config.region}, just not at your address:</p>
              <ul className="space-y-2">
                {elsewhere.slice(0, SHOWN_ELSEWHERE).map((h) => {
                  const where = h.area ? places?.[h.area] : undefined;
                  return (
                    <li key={h.id} className="rounded-xl border-2 border-[var(--gb-border)] px-3 py-2">
                      <span className="block font-bold">{h.title}</span>
                      <span className="block text-sm">{h.about}</span>
                      {where?.length ? <span className="block text-sm">📍 Covers {h.area?.startsWith('precinct:') ? '' : 'parts of '}{list(where)}</span> : null}
                      {h.detail && h.section !== 'measures' && <span className="block text-sm">{h.detail}</span>}
                    </li>
                  );
                })}
              </ul>
              {elsewhere.length > SHOWN_ELSEWHERE && <p className="text-sm">{elsewhere.length - SHOWN_ELSEWHERE} more: keep typing to narrow it down.</p>}
            </>
          )}
        </div>
      ),
    };
  };
}
