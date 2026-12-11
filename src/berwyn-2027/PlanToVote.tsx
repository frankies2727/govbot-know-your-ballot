import { planToVote } from '../cook-2027/PlanToVote';
import type { Guide } from '../PlanToVote';
import { LINKS } from './config';

export const PlanToVote = planToVote('Berwyn');

/** Nonpartisan guides that go where this one stops, for Berwyn voters. */
export const BERWYN_GUIDES: Guide[] = [
  { name: 'Cook County Clerk: elections', href: LINKS.clerk, what: 'Your registration, polling place, official sample ballot, early voting and the results.' },
  { name: 'Cicero Independiente', href: LINKS.ciceroIndependiente, what: 'Local news for Cicero and Berwyn, in English and Spanish: who’s running and candidate forums.' },
  { name: 'Vote411 (League of Women Voters)', href: 'https://www.vote411.org/ballot', what: 'Every candidate asked the same questions; their answers, by your address.' },
];
