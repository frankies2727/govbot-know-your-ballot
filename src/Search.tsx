import { useCallback, useRef } from 'react';
import { SearchCombo } from './components/SearchCombo';
import { useStateConfig } from './state';
import type { Ballot } from './ballotSearch';

// One box for "where's my alderperson / that judge / the gunshot question?".
// Searches the ballot on screen as you type (forgiving: src/lib/match.ts); if
// the voter's ballot has no match but some other ballot in the region does,
// says what and where it is instead of a dead end (searching a neighborhood
// or suburb finds the contests covering it). Enter with no result picked, or
// the last row, searches every guide on the results page (/search). The
// searching itself (ballotSearch.tsx) loads on the box's first focus.

export interface Hit {
  /** Contest id: the card to jump to. */
  id: string;
  section: string;
  title: string;
  detail: string;
  /** What and where it is, for contests on other ballots: "Federal · Congressional District 6 · 3 candidates". */
  about: string;
  /** Its district, as a key into the places list ("cd:6"). */
  area?: string;
}

export interface BallotSearchProps {
  ballot: Ballot;
  /** Every contest in Cook County, to tell "not on yours" from "not anywhere". Omit when browsing them all. */
  everywhere?: Ballot;
  /** Section titles by id, for describing contests on other ballots. */
  sections: Record<string, string>;
  /** The neighborhoods and suburbs each district covers, by "type:id". */
  places?: Record<string, string[]>;
  onJump: (hit: Hit) => void;
  /** When set, each result is a link to that address (opened in a new tab) instead of a jump on this page. */
  hrefFor?: (hit: Hit) => string;
  /** Take focus when it appears (the search opened from a button). */
  autoFocus?: boolean;
  /** Called when the search is done with: Escape on an empty box, or a result chosen. */
  onClose?: () => void;
}

export function BallotSearch(props: BallotSearchProps) {
  const { ballot, everywhere, sections, places, autoFocus, onClose } = props;
  const config = useStateConfig();
  // Read when a result is chosen, so a new handler each render doesn't rebuild the search.
  const act = useRef(props);
  act.current = props;
  const load = useCallback(
    () => import('./ballotSearch').then((m) => m.ballotSearch({ ballot, everywhere, sections, places }, config, () => act.current)),
    [ballot, everywhere, sections, places, config],
  );
  return (
    <SearchCombo id="kyb-search" label="Search races, candidates, judges or questions" placeholder="Search races, candidates, judges or questions"
      autoFocus={autoFocus} onClose={onClose} load={load} />
  );
}
