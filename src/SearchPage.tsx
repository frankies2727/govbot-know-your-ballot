import { ArrowLeft, Clock, Search as SearchIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ClearButton } from './components/ClearButton';
import { Marked } from './components/Marked';
import { GovbotChrome } from './GovbotChrome';
import { compile, markRanges, match, rank, suggest, vocabulary, type Match } from './lib/match';
import { inApp } from './lib/router';
import { forgetSearches, recentSearches, remember, searchHref, useDebounced, useLate, useSlashFocus } from './lib/searchNav';
import { GROUPS, loadSiteIndex, type Entry, type Group, type SiteIndex } from './siteIndex';
import './ballot.css';
// Each guide's colour token, for the dots (the same set the home page loads).
import './michigan/michigan.css';
import './minnesota/minnesota.css';
import './wisconsin/wisconsin.css';
import './chicago-2027/chicago.css';
import './denver-2027/denver.css';
import './oak-park-2027/oak-park.css';
import './river-forest-2027/river-forest.css';
import './berwyn-2027/berwyn.css';
import './jacksonville-2027/jacksonville.css';

// The results page, /search?q=…: everything every guide holds that matches,
// grouped by kind (candidates, races, judges, ballot questions, guides and
// elections) with a count and a jump chip for each, the best five of each
// shown and the rest a tap away. Results update as you type; the address
// keeps the search, so it can be shared and Back returns to it. The page is
// its own chunk, and kept out of search engines (noindex, not in the sitemap).

const FIRST = 5;
/** The most any one group draws, however many match. */
const CAP = 100;
const EXAMPLES = ['Mayor', 'Alderman 25th ward', 'Supreme Court', 'School board', 'Brandon Johnson'];

const readQ = () => new URLSearchParams(location.search).get('q') ?? '';
const plural = (n: number, one: string) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Results pages stay out of search engines (the server says so too, vercel.json). */
function useNoIndex() {
  useEffect(() => {
    const meta = Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex, follow' });
    document.head.append(meta);
    return () => meta.remove();
  }, []);
}

interface Hit { e: Entry; m: Match }

export function SearchPage() {
  const [q, setQ] = useState(readQ);
  const dq = useDebounced(q);
  const [index, setIndex] = useState<SiteIndex | null>(null);
  const [tries, setTries] = useState(0);
  const [recent, setRecent] = useState(recentSearches);
  const [expanded, setExpanded] = useState<Set<Group>>(new Set());
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  useSlashFocus(input);
  useNoIndex();

  useEffect(() => { let on = true; loadSiteIndex().then((i) => on && setIndex(i)); return () => { on = false; }; }, [tries]);
  const late = useLate(!index);

  // Arriving with a search counts as making it.
  useEffect(() => { if (q) remember(q); setRecent(recentSearches()); }, []);
  // The address follows the search (replaced, not added, so Back isn't a keystroke at a time) …
  useEffect(() => {
    const href = searchHref(dq);
    if (location.pathname === '/search' && location.pathname + location.search !== href) history.replaceState(history.state, '', href);
    setExpanded(new Set());
  }, [dq]);
  // … and Back or Forward to another search puts it in the box.
  useEffect(() => {
    const onPop = () => { if (location.pathname === '/search') setQ(readQ()); };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);

  const query = useMemo(() => compile(dq), [dq]);
  const hits = useMemo<Hit[]>(() => (index ? rank(index.entries, query, (e) => e.p, (e) => (e.past ? 0 : 1)).map(({ item, m }) => ({ e: item, m })) : []), [index, query]);
  // The groups that matched: the best match first, then the usual order.
  const groups = useMemo(() => {
    const by = new Map<Group, Hit[]>();
    for (const h of hits) by.set(h.e.group, [...(by.get(h.e.group) ?? []), h]);
    // (sort keeps GROUPS' order among equals)
    return GROUPS.filter((g) => by.has(g.id)).map((g) => ({ ...g, hits: by.get(g.id)! })).sort((a, b) => b.hits[0].m.tier - a.hits[0].m.tier);
  }, [hits]);
  // Only worked out when nothing matches.
  const didYouMean = useMemo(() => {
    if (!index || !dq.trim() || hits.length) return null;
    // Offered only when every word of it is a real word of one result: "brandon johnsen" finds
    // Brandon Johnson only by allowing a typo, so "brandon johnson" is offered instead.
    return suggest(dq, vocabulary(index.entries.map((e) => e.p)), (s) => { const c = compile(s); return index.entries.some((e) => (match(c, e.p)?.tier ?? 0) >= 2); });
  }, [index, dq, hits.length]);

  const searching = !!dq.trim();
  const count = searching && index ? `${plural(hits.length, 'result')} for “${dq.trim()}”` : '';
  useEffect(() => {
    document.title = `${count ? `${count} · ` : ''}Search · Know Your Ballot`;
  }, [count]);

  const run = (s: string) => { setQ(s); remember(s); setRecent(recentSearches()); input.current?.focus(); };
  const links = () => [...(results.current?.querySelectorAll<HTMLAnchorElement>('a[data-result]') ?? [])];
  // ↑/↓ from one result to the next; Escape back to the box.
  const onResultsKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { input.current?.focus(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const all = links();
    const i = all.indexOf(document.activeElement as HTMLAnchorElement);
    if (i < 0) return;
    e.preventDefault();
    if (e.key === 'ArrowUp' && i === 0) input.current?.focus();
    else all[Math.min(all.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))]?.focus();
  };
  const jump = (g: Group) => {
    const h = document.getElementById(`kyb-sr-${g}`);
    h?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
    h?.focus({ preventScroll: true });
  };

  const examples = (
    <div className="space-y-3">
      <h2 className="text-lg font-bold">Try a search</h2>
      <ul className="flex flex-wrap gap-2">
        {EXAMPLES.map((x) => <li key={x}><button type="button" onClick={() => run(x)} className="min-h-[44px] rounded-full border-2 border-[var(--gb-border)] px-4 font-bold hover:bg-[var(--kyb-chip)]">{x}</button></li>)}
      </ul>
    </div>
  );

  return (
    <GovbotChrome>
      <div className="kyb min-h-[100dvh] bg-[var(--gb-bg)] text-[var(--gb-text)]">
        <div className="mx-auto max-w-3xl space-y-6 px-4 pb-28 pt-6 sm:px-6 sm:pt-10">
          <a href="/" onClick={inApp('/')} className="inline-flex min-h-[44px] items-center gap-2 font-bold underline underline-offset-4">
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />Know Your Ballot home
          </a>
          <h1 className="font-serif text-[2.2rem] font-medium leading-tight sm:text-[2.8rem]">Search every guide</h1>
          <form role="search" onSubmit={(e) => { e.preventDefault(); remember(q); setRecent(recentSearches()); links()[0]?.focus(); }}>
            <label htmlFor="kyb-search-page" className="mb-2 block text-[17px]">Candidates, races, judges, ballot questions and elections, in every Know Your Ballot guide.</label>
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2" aria-hidden="true" />
              <input
                ref={input} id="kyb-search-page" name="q" type="text" autoFocus={!q} inputMode="search" enterKeyHint="search" autoComplete="off" spellCheck={false}
                value={q} onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && q) { e.preventDefault(); setQ(''); }
                  if (e.key === 'ArrowDown') { const first = links()[0]; if (first) { e.preventDefault(); first.focus(); } }
                }}
                placeholder="Try a name, an office or a place"
                className="min-h-[56px] w-full rounded-2xl border-2 border-[var(--gb-border)] bg-[var(--gb-surface)] pl-12 pr-12 text-lg font-bold text-[var(--gb-text)] focus:border-[var(--gb-blue-hi)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gb-text)]"
              />
              {q && <ClearButton onClear={() => setQ('')} className="right-2 hover:bg-[var(--kyb-chip)]" />}
            </div>
          </form>

          {/* The count, read out when it settles. */}
          <p role="status" className="min-h-[1.5em] text-[17px] font-bold">{count && !hits.length ? `No matches for “${dq.trim()}”.` : count}</p>

          {index?.partial && (
            <p className="rounded-xl border-2 border-[var(--kyb-gold)] px-4 py-3">
              The guides’ candidates and races didn’t load, so only guides and elections are searched.{' '}
              <button type="button" onClick={() => setTries((t) => t + 1)} className="min-h-[44px] font-bold underline underline-offset-4">Try again</button>
            </p>
          )}

          {!searching ? (
            <div className="space-y-8">
              {recent.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <h2 className="text-lg font-bold">Your recent searches</h2>
                    <button type="button" onClick={() => { forgetSearches(); setRecent([]); }} className="min-h-[44px] px-2 underline underline-offset-4">Clear</button>
                  </div>
                  <ul className="flex flex-wrap gap-2">
                    {recent.map((r) => <li key={r}><button type="button" onClick={() => run(r)} className="inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 border-[var(--gb-border)] px-4 hover:bg-[var(--kyb-chip)]"><Clock className="h-4 w-4" aria-hidden="true" />{r}</button></li>)}
                  </ul>
                </div>
              )}
              {examples}
            </div>
          ) : !index ? (
            late && (
              <div aria-hidden="true" className="space-y-3">
                {[0, 1, 2].map((i) => <div key={i} className="h-[92px] rounded-2xl bg-[var(--kyb-chip)]" />)}
              </div>
            )
          ) : !hits.length ? (
            <div className="space-y-6">
              <div className="space-y-2 text-[17px]">
                {didYouMean ? (
                  <p>Did you mean <button type="button" onClick={() => run(didYouMean)} className="min-h-[44px] font-bold underline underline-offset-4">{didYouMean}</button>?</p>
                ) : <p>Try fewer words, a last name, or an office like “mayor” or “judge”.</p>}
              </div>
              {examples}
            </div>
          ) : (
            <div ref={results} onKeyDown={onResultsKey} className="space-y-8">
              {groups.length > 1 && (
                <nav aria-label="Jump to a kind of result">
                  <ul className="flex flex-wrap gap-2">
                    {groups.map((g) => (
                      <li key={g.id}>
                        <button type="button" onClick={() => jump(g.id)} className="inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 border-[var(--gb-border)] px-4 font-bold hover:bg-[var(--kyb-chip)]">
                          {g.label}<span className="rounded-full bg-[var(--kyb-chip-hi)] px-2 text-sm">{g.hits.length.toLocaleString('en-US')}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </nav>
              )}
              {groups.map((g) => {
                const all = expanded.has(g.id);
                const shown = g.hits.slice(0, all ? CAP : FIRST);
                return (
                  <section key={g.id} aria-labelledby={`kyb-sr-${g.id}`} className="space-y-3">
                    <h2 id={`kyb-sr-${g.id}`} tabIndex={-1} className="text-xl font-bold focus:outline-none focus-visible:outline-2 focus-visible:outline-[var(--gb-text)]">
                      {g.label} <span className="font-normal">({g.hits.length.toLocaleString('en-US')})</span>
                    </h2>
                    <ul className="space-y-2">
                      {shown.map(({ e, m }) => (
                        <li key={e.id}>
                          <a data-result href={e.href} onClick={inApp(e.href, () => remember(dq))}
                            className="block min-h-[44px] rounded-2xl border-2 border-[var(--gb-border)] bg-[var(--gb-surface)] px-4 py-3 text-[var(--gb-text)] no-underline hover:border-[var(--gb-blue-hi)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gb-text)]">
                            <span className="flex items-center gap-2 text-lg font-bold leading-snug">
                              <i aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: e.ink }} />
                              <span className="min-w-0"><Marked text={e.title} ranges={markRanges(e.title, query, m.typos)} /></span>
                            </span>
                            <span className="mt-0.5 block truncate text-[15px]"><Marked text={e.context} ranges={markRanges(e.context, query, m.typos)} /></span>
                            <span className="mt-1 flex flex-wrap items-center gap-x-3 text-sm">
                              <span className="font-semibold">{e.tag} · {e.when}</span>
                              <span className="font-bold underline underline-offset-4">{e.action} →</span>
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                    {g.hits.length > FIRST && !all && (
                      <button type="button" onClick={() => setExpanded((s) => new Set(s).add(g.id))} className="min-h-[44px] rounded-full border-2 border-[var(--gb-border)] px-4 font-bold hover:bg-[var(--kyb-chip)]">
                        Show all {g.hits.length.toLocaleString('en-US')} {g.label.toLowerCase()}
                      </button>
                    )}
                    {all && g.hits.length > CAP && <p className="text-[15px]">Showing the first {CAP}. Add a word to narrow it down.</p>}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </GovbotChrome>
  );
}
