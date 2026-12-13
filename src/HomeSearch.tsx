import { SearchCombo } from './components/SearchCombo';
import type { SearchSlot } from './LandingBar';

// The home page's search, in its pinned bar: every guide, election, race,
// candidate, seat holder, judge and ballot question (src/siteIndex.ts, loaded
// with its data only once someone starts a search). The best few show as you
// type; Enter, or "See all", opens the results page (/search?q=…).

const load = () => import('./siteIndex').then((m) => m.homeSearch());

export function HomeSearch({ autoFocus, onClose }: SearchSlot) {
  return (
    <SearchCombo id="kyb-home-search" label="Search every guide: candidates, races, judges, questions and elections" placeholder="Search candidates, races, elections…"
      autoFocus={autoFocus} onClose={onClose} load={load} />
  );
}
