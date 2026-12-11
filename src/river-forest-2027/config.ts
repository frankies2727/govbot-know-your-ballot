import type { GuideSection } from '../guide/spec';
import { campaignLink, type ResearchLink } from '../research';
import type { StateConfig } from '../state';
import type { Candidate, Race } from '../types';
import { COOK_LINKS } from '../cook-2027/dates';
import { explainOffice as oakParkExplains } from '../oak-park-2027/config';
import { ELECTION_DAY } from './dates';

// Everything specific to River Forest's Apr 6, 2027 consolidated election that
// the shared guide asks for. The offices and seats are from each body's own
// pages (the Village's board page, District 90's notice of its new board, the
// Library's board page) and the Wednesday Journal's reports once filing
// closed; the filing rules and terms from the Illinois State Board of
// Elections' 2027 Candidate's Guide; checked December 11, 2026. District 200
// and Triton College are the same contests as Oak Park's.

export const LINKS = {
  ...COOK_LINKS,
  village: 'https://vrf.us/boards/board/1',
  villageVoting: 'https://www.vrf.us/voting',
  d90: 'https://www.district90.org/',
  d200: 'https://www.oprfhs.org/about/board-of-education',
  library: 'https://www.riverforestlibrary.org/board',
  park: 'https://rfparks.com/board-of-park-commissioners',
  parkElection: 'https://rfparks.com/news/consolodatedelection',
  triton: 'https://www.triton.edu/about/administration/board-of-trustees.html',
  tritonLottery: 'https://www.triton.edu/images_documents/contentassets/board-of-trustees-documents/lottery_results_2026a.pdf',
  libraryFilers: 'https://www.oakpark.com/2026/12/04/river-forest-public-library-board-of-trustees-president-scott-delano-trustee-becky-shaw-to-run-for-reelection-unopposed/',
  wednesdayJournal: 'https://www.oakpark.com/',
};

const INK = '#10201A';
const WHITE = '#FFFFFF';
export const SECTIONS: readonly GuideSection[] = [
  { id: 'city', title: 'Village Board', color: 'var(--rf-green-hi)', ink: WHITE, emoji: '🌲' },
  { id: 'school', title: 'School boards', color: 'var(--rf-gold)', ink: INK, emoji: '🏫' },
  { id: 'council', title: 'Library and parks', color: 'var(--rf-river-hi)', ink: WHITE, emoji: '📚' },
  { id: 'education', title: 'Triton College', color: 'var(--rf-sky)', ink: INK, emoji: '🎓' },
];

const NO_PRIMARY = 'Nonpartisan: no party is printed, and there is no primary.';
// Plain-English "what does this job actually do", factual and neutral.
const EXPLAINERS: [RegExp, string][] = [
  [/^Village Trustee/, `One of six trustees who, with the Village President, make up River Forest’s Village Board: they pass its ordinances, budget and property tax levy, and set the policies the village staff carry out. Elected by the whole village for 4 years; three of the six seats are up, and none of the three trustees holding them is running again. ${NO_PRIMARY}`],
  [/^District 90 Board of Education/, `River Forest School District 90 runs the village’s public elementary and middle schools. Its seven board members, elected by the whole village, set policy, adopt the budget and the school property tax levy, and hire the superintendent. Three seats with 4-year terms are up; the three with the most votes win. ${NO_PRIMARY}`],
  [/^District 200 Board of Education/, oakParkExplains('District 200 Board of Education')],
  [/^Library Trustee/, `The River Forest Public Library’s trustees adopt its budget and tax levy, set its policies and hire its director. Three seats with 4-year terms are up; the three with the most votes win. Only two people filed, so the third seat goes to a write-in candidate who files a declaration in time, or else the board appoints someone. ${NO_PRIMARY}`],
  [/^Park District Commissioner/, `The Park District of River Forest runs the village’s parks and recreation programs. Its commissioners set policy, adopt the budget and tax levy, and hire the executive director. Three seats with 4-year terms are up; the three with the most votes win. ${NO_PRIMARY}`],
  [/^Triton College Trustee/, oakParkExplains('Triton College Trustee')],
];
export const explainOffice = (office: string) => EXPLAINERS.find(([re]) => re.test(office))?.[1] ?? '';

const BOARD: Record<string, [string, string]> = {
  'village-trustee': ['Village of River Forest: Board of Trustees', LINKS.village],
  'd90-board': ['River Forest School District 90', LINKS.d90],
  'd200-board': ['District 200 Board of Education', LINKS.d200],
  'library-trustee': ['River Forest Public Library: Board of Trustees', LINKS.library],
  'park-commissioner': ['Park District of River Forest: Board of Park Commissioners', LINKS.park],
  'triton-trustee': ['Triton College: Board of Trustees', LINKS.triton],
};
function researchLinks(c: Candidate, race: Race): ResearchLink[] {
  const links: ResearchLink[] = [];
  const own = campaignLink(c);
  if (own) links.push(own);
  if (c.profile) links.push({ label: 'Wednesday Journal: their candidacy', href: c.profile, note: 'River Forest’s local paper on the race' });
  links.push({ label: 'Their committee at the Illinois State Board of Elections', href: LINKS.disclosure, note: 'Search their name: every report, donor and expense' });
  const [board, href] = BOARD[race.id] ?? BOARD['village-trustee'];
  links.push({ label: board, href, note: 'Who serves on the board now, and what it does' });
  return links;
}

export const RIVER_FOREST_2027: StateConfig = {
  region: 'River Forest',
  areaLabel: (r: Race) => (r.id === 'd200-board' ? 'Oak Park and River Forest' : r.id === 'triton-trustee' ? 'Community College District 504' : 'Village of River Forest'),
  scopeLabel: () => 'Village question',
  explainOffice,
  researchLinks,
  moneySource: () => 'Illinois State Board of Elections',
  noMoney: () => 'No campaign committee reports on file with the Illinois State Board of Elections. A candidate who raises or spends under $5,000 doesn’t need a committee.',
  compareNote: 'Money comes from Illinois State Board of Elections reports since Jan 1, 2025. Who’s running comes from the Cook County Clerk’s filings (Districts 90 and 200), the State Board’s 2027 candidate filings and the Wednesday Journal’s reports for those who aren’t listed with either; the official ballot is certified Jan 28, 2027.',
  electionDate: ELECTION_DAY,
  listFinal: false,
  noCandidates: 'No one is listed with the State Board for this seat yet, and we haven’t found a published list of who filed. Petitions were filed Nov 16–23, 2026; the certified ballot (Jan 28, 2027) will say.',
};

/** Every race is the same for every River Forest voter: no address lookup, no district chips. */
export const DISTRICT_CHIPS: [string, string][] = [];
