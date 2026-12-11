import { planToVote } from '../cook-2027/PlanToVote';
import type { Guide } from '../PlanToVote';
import { LINKS } from './config';

export const PlanToVote = planToVote('River Forest');

/** Nonpartisan guides that go where this one stops, for River Forest voters. */
export const RIVER_FOREST_GUIDES: Guide[] = [
  { name: 'Cook County Clerk: elections', href: LINKS.clerk, what: 'Your registration, polling place, official sample ballot, early voting and the results.' },
  { name: 'Village of River Forest: voting', href: LINKS.villageVoting, what: 'The village’s election notices and the seats up.' },
  { name: 'Wednesday Journal', href: LINKS.wednesdayJournal, what: 'Oak Park and River Forest’s local paper: who filed, forums and interviews.' },
  { name: 'Vote411 (League of Women Voters)', href: 'https://www.vote411.org/ballot', what: 'Every candidate asked the same questions; their answers, by your address.' },
];
