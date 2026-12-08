import { Clock } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { forgetSearches, openSearch, recentSearches, remember, useDebounced, useLate } from '../lib/searchNav';
import { Marked } from './Marked';
import type { ComboOption, ComboResults, PanelProps } from './SearchCombo';

// The list under a pinned search box (SearchCombo.tsx), loaded with what it
// searches on the box's first focus or keystroke: the results, then "See all
// results" (the results page); focused and empty, this device's recent
// searches. It floats over the page, so the bar never changes height.

export default function SearchPanel({ q, setQ, focused, input, listId, load, onClose, keys }: PanelProps) {
  const [search, setSearch] = useState<((q: string) => ComboResults) | null>(null);
  useEffect(() => { let on = true; load().then((f) => on && setSearch(() => f)); return () => { on = false; }; }, [load]);
  const dq = useDebounced(q);
  const res = useMemo(() => (search && q && dq ? search(dq) : null), [search, q, dq]);
  const late = useLate(!!q && !search);
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => { if (focused) setRecent(recentSearches()); }, [focused]);
  const [active, setActive] = useState(-1);
  useEffect(() => setActive(-1), [dq, focused]);

  const choose = (o: ComboOption) => { remember(dq); setQ(''); onClose?.(); o.go(); };
  const seeAll = () => { const s = q; setQ(''); onClose?.(); openSearch(s); };
  const showRecent = !q && focused && recent.length > 0;
  // The rows ↑/↓ move through: the results and "See all", or the recent searches.
  const rows: { key: string; run: () => void }[] = showRecent
    ? recent.map((r) => ({ key: `recent-${r}`, run: () => setQ(r) }))
    : res ? [...res.options.map((o) => ({ key: o.key, run: () => choose(o) })), { key: 'all', run: seeAll }] : [];
  const open = focused && (showRecent || (!!q && (!!res || late)));
  const activeId = active >= 0 && rows[active] ? `${listId}-${rows[active].key}` : '';

  keys.current = (e) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && rows.length) {
      e.preventDefault();
      const n = rows.length;
      setActive((a) => (e.key === 'ArrowDown' ? (a + 1) % n : a <= 0 ? n - 1 : a - 1));
      return true;
    }
    if (e.key === 'Enter' && activeId) { e.preventDefault(); rows[active].run(); return true; }
    return false;
  };
  // The box's combobox state; set here, so the box itself stays tiny.
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.setAttribute('aria-expanded', String(open));
    if (activeId) el.setAttribute('aria-activedescendant', activeId); else el.removeAttribute('aria-activedescendant');
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [input, open, activeId]);
  useEffect(() => () => { input.current?.setAttribute('aria-expanded', 'false'); }, [input]);

  const row = (key: string, i: number, body: ReactNode, run: () => void) => (
    <li key={key} id={`${listId}-${key}`} role="option" aria-selected={i === active} onMouseDown={(e) => e.preventDefault()} onClick={run} onMouseEnter={() => setActive(i)}
      className={`flex min-h-[44px] cursor-pointer flex-col justify-center border-b border-[var(--kyb-chip)] px-4 py-2.5 last:border-0 ${i === active ? 'bg-[var(--kyb-chip-hi)]' : ''}`}>{body}</li>
  );

  return (
    <>
      {/* Read out when the results settle. */}
      <p role="status" className="sr-only">{res && q ? `${res.total} result${res.total === 1 ? '' : 's'}` : ''}</p>
      {open && (
        <div className="absolute inset-x-0 top-full z-40 mt-2 max-h-[60vh] overflow-y-auto overscroll-contain rounded-2xl border-2 border-[var(--gb-border)] bg-[var(--gb-surface)] text-[var(--gb-text)] shadow-[0_12px_32px_rgba(0,0,0,0.35)]">
          {showRecent ? (
            <>
              <div className="flex items-center justify-between gap-2 pl-4 pr-2 pt-1 text-sm font-bold">
                <span id={`${listId}-h`}>Recent searches</span>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { forgetSearches(); setRecent([]); input.current?.focus(); }} className="min-h-[44px] px-2 underline underline-offset-4">Clear</button>
              </div>
              <ul id={listId} role="listbox" aria-labelledby={`${listId}-h`}>
                {recent.map((r, i) => row(`recent-${r}`, i, <span className="flex items-center gap-2"><Clock className="h-4 w-4 shrink-0" aria-hidden="true" />{r}</span>, rows[i].run))}
              </ul>
            </>
          ) : (
            <>
              {!res && late && <p className="px-4 py-3 text-[15px]">Searching every guide…</p>}
              {res && !res.options.length && res.note}
              <ul id={listId} role="listbox" aria-label="Search results">
                {res?.options.map((o, i) => row(o.key, i, (
                  <>
                    <span className="flex items-center gap-2 font-bold">
                      {o.ink && <i aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: o.ink }} />}
                      <span className="min-w-0"><Marked text={o.title} ranges={o.titleMarks} />{o.newTab && <span className="text-sm font-normal"> ↗</span>}</span>
                    </span>
                    {o.detail && <span className="block truncate text-sm"><Marked text={o.detail} ranges={o.detailMarks ?? []} /></span>}
                    {o.tag && <span className="block text-sm font-semibold">{o.tag}</span>}
                  </>
                ), () => choose(o)))}
                {res && row('all', res.options.length, (
                  <span className="font-bold underline underline-offset-4">
                    {res.total > res.options.length ? `See all ${res.total.toLocaleString('en-US')} results for “${dq.trim()}”` : `Search every guide for “${dq.trim()}”`} →
                  </span>
                ), seeAll)}
              </ul>
            </>
          )}
        </div>
      )}
    </>
  );
}
