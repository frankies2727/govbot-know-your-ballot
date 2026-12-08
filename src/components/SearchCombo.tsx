import { Search as SearchIcon } from 'lucide-react';
import { lazy, Suspense, useId, useRef, useState, type ReactNode } from 'react';
import { openSearch, useSlashFocus } from '../lib/searchNav';
import { ClearButton } from './ClearButton';

// The search box in a pinned bar (the home page's, each guide's). Only the
// box ships with the page: the first focus or keystroke loads the rest
// (SearchPanel.tsx and what it searches), so no page gets heavier for it.
// Results update as you type in a list that floats over the page; ↑/↓ move
// through them, Enter opens one, and Enter with none picked opens every
// result on the results page (/search). "/" focuses the box.

export interface ComboOption {
  key: string;
  title: string;
  titleMarks: [number, number][];
  detail?: string;
  detailMarks?: [number, number][];
  /** What it is and when: "Race · Feb 23, 2027". */
  tag?: string;
  ink?: string;
  /** Opens in a new tab: an ↗ after the title. */
  newTab?: boolean;
  go: () => void;
}

export interface ComboResults {
  options: ComboOption[];
  total: number;
  /** Shown when nothing matches (a guide's "on other ballots"). */
  note?: ReactNode;
}

/** Resolves, once what's searched is ready, to the search itself. */
export type LoadSearch = () => Promise<(q: string) => ComboResults>;

/** What the panel needs from the box: the search, and a say in its keys. */
export interface PanelProps {
  q: string;
  setQ: (q: string) => void;
  focused: boolean;
  input: React.RefObject<HTMLInputElement | null>;
  listId: string;
  load: LoadSearch;
  onClose?: () => void;
  /** The panel's key handler: true when it used the key. */
  keys: React.RefObject<((e: React.KeyboardEvent) => boolean) | null>;
}

const SearchPanel = lazy(() => import('./SearchPanel'));

interface Props {
  id: string;
  /** For screen readers: what the box searches. */
  label: string;
  placeholder: string;
  autoFocus?: boolean;
  /** Called when the search is done with: Escape on an empty box, or a result chosen. */
  onClose?: () => void;
  load: LoadSearch;
}

export function SearchCombo({ id, label, placeholder, autoFocus, onClose, load }: Props) {
  const [q, setQ] = useState('');
  const [wanted, setWanted] = useState(false);
  const [focused, setFocused] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const keys = useRef<((e: React.KeyboardEvent) => boolean) | null>(null);
  const listId = useId();
  useSlashFocus(input);
  return (
    <div className="relative" onFocus={() => { setFocused(true); setWanted(true); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false); }}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--gb-text)]" aria-hidden="true" />
        <input
          ref={input} id={id} name="search" type="text" role="combobox" aria-autocomplete="list" aria-controls={listId} autoFocus={autoFocus}
          inputMode="search" enterKeyHint="search" autoComplete="off" spellCheck={false}
          value={q} onChange={(e) => { setQ(e.target.value); setWanted(true); }}
          onKeyDown={(e) => {
            if (keys.current?.(e)) return;
            if (e.key === 'Enter') { e.preventDefault(); if (q.trim()) { setQ(''); onClose?.(); openSearch(q); } }
            if (e.key === 'Escape') { if (q) setQ(''); else onClose?.(); }
          }}
          placeholder={placeholder}
          className="min-h-[52px] w-full rounded-2xl border-2 border-[var(--gb-border)] bg-[var(--gb-surface)] pl-12 pr-12 font-bold text-[var(--gb-text)] focus:border-[var(--gb-blue-hi)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gb-text)]"
        />
        {q && <ClearButton onClear={() => setQ('')} className="right-2 text-[var(--gb-text)] hover:bg-[var(--kyb-chip)]" />}
      </div>
      {wanted && <Suspense fallback={null}><SearchPanel q={q} setQ={setQ} focused={focused} input={input} listId={listId} load={load} onClose={onClose} keys={keys} /></Suspense>}
    </div>
  );
}
