import { planToVote } from '../cook-2027/PlanToVote';
import type { Guide } from '../PlanToVote';
import { LINKS } from './config';

export const PlanToVote = planToVote('Oak Park');

/** Nonpartisan guides that go where this one stops, for Oak Park voters. */
export const OAK_PARK_GUIDES: Guide[] = [
  { name: 'Cook County Clerk: elections', href: LINKS.clerk, what: 'Your registration, polling place, official sample ballot, early voting and the results.' },
  { name: 'Village Clerk of Oak Park', href: LINKS.villageClerk, what: 'Who filed for village and library offices, and the village’s election notices.' },
  { name: 'Wednesday Journal', href: LINKS.wednesdayJournal, what: 'Oak Park’s local paper: candidate announcements, forums and interviews.' },
  { name: 'Vote411 (League of Women Voters)', href: 'https://www.vote411.org/ballot', what: 'Every candidate asked the same questions; their answers, by your address.' },
];
