import { useEffect, useState, type RefObject } from 'react';
import { openHref } from './router';

// What every search box on the site shares: the results page's address, the
// searches remembered on this device, the "/" shortcut and the short wait
// before results update.

/** The results page for a search: "/search?q=…". */
export const searchHref = (q: string) => `/search${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`;

/** Opens the results page for a search, remembering the search. */
export function openSearch(q: string) {
  remember(q);
  openHref(searchHref(q));
}

const RECENT_KEY = 'kyb-recent-searches';
const RECENT_MAX = 5;

/** The last few searches on this device, newest first; empty when storage is blocked. */
export function recentSearches(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, RECENT_MAX) : [];
  } catch { return []; }
}

export function remember(q: string) {
  const s = q.trim().replace(/\s+/g, ' ');
  if (!s) return;
  try { localStorage.setItem(RECENT_KEY, JSON.stringify([s, ...recentSearches().filter((x) => x.toLowerCase() !== s.toLowerCase())].slice(0, RECENT_MAX))); } catch { /* not remembered */ }
}

export function forgetSearches() {
  try { localStorage.removeItem(RECENT_KEY); } catch { /* nothing kept */ }
}

/** The value, once it has stopped changing for `ms`. */
export function useDebounced<T>(value: T, ms = 120): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

/** "/" puts the cursor in this search box, unless you're typing somewhere else or the box is hidden. */
export function useSlashFocus(ref: RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.isContentEditable || t?.closest?.('input, textarea, select')) return;
      const el = ref.current;
      if (!el || !el.getClientRects().length) return;
      e.preventDefault();
      el.focus();
      el.select();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [ref]);
}

/** True once `on` has stayed true for `ms`, so a fast load never flashes a "loading" line or a skeleton. */
export function useLate(on: boolean, ms = 300) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!on) { setLate(false); return; }
    const t = setTimeout(() => setLate(true), ms);
    return () => clearTimeout(t);
  }, [on, ms]);
  return late;
}
