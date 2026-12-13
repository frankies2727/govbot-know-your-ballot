import type { GuideSection } from '../guide/spec';
import { campaignLink, type ResearchLink } from '../research';
import type { StateConfig } from '../state';
import type { Candidate, Race } from '../types';
import { COOK_LINKS } from '../cook-2027/dates';
import { ELECTION_DAY } from './dates';

// Everything specific to Berwyn's Apr 6, 2027 consolidated election that the
// shared guide asks for. The City's own offices were elected in 2025 and aren't
// up until 2029, so this ballot is the school boards, Morton College and the
// park districts. The offices and seats are from each body's own pages and
// notices, checked December 11, 2026; where a seat count is inferred from the
// last election, the office's explanation says so.

export const LINKS = {
  ...COOK_LINKS,
  d98: 'https://www.bn98.org/page/board-of-education',
  d98Boundaries: 'https://www.bn98.org/page/boundaries',
  d100: 'https://www.bsd100.org/board-of-education/board-members',
  d201: 'https://www.morton201.org/board-of-education',
  morton: 'https://www.morton.edu/board-of-trustees',
  mortonElection: 'https://www.morton.edu/bot-consolodated-election',
  park: 'https://www.berwynparks.org/board-staff',
  parkElection: 'https://www.berwynparks.org/news/interested-running-berwyn-park-district-board',
  northPark: 'https://www.nbpd4fun.org/board-of-commissioners',
  northParkProfile: 'https://www.nbpd4fun.org/agency-profile',
  ballotpediaD100: 'https://ballotpedia.org/Berwyn_South_School_District_100,_Illinois,_elections',
  westCookNews: 'https://westcooknews.com/eight-candidates-file-for-proviso-district-209-board-maywood-lindop-districts-draw-seven',
  ciceroIndependiente: 'https://www.ciceroindependiente.com/',
};

const INK = '#1C1410';
const WHITE = '#FFFFFF';
export const SECTIONS: readonly GuideSection[] = [
  { id: 'school', title: 'School boards', color: 'var(--bw-gold)', ink: INK, emoji: '🏫' },
  { id: 'education', title: 'Morton College', color: 'var(--bw-sky)', ink: INK, emoji: '🎓' },
  { id: 'council', title: 'Park districts', color: 'var(--bw-teal-hi)', ink: WHITE, emoji: '🌳' },
];

const NO_PRIMARY = 'Nonpartisan: no party is printed, and there is no primary.';
const TWO_PARKS = 'Berwyn has two park districts: the Berwyn Park District and, for the north end of the city, the North Berwyn Park District. You vote in one of them; your sample ballot from the Cook County Clerk shows which.';
// Plain-English "what does this job actually do", factual and neutral, and how sure the seat count is.
const EXPLAINERS: [RegExp, string][] = [
  [/^Berwyn North District 98/, `Berwyn North School District 98 runs the public elementary and middle schools for the part of Berwyn north of Cermak Road. Its seven board members set policy, adopt the budget and the school property tax levy, and hire the superintendent. Three seats with 4-year terms are up, as in 2023 (the other four were elected in 2025); the three with the most votes win. Only voters in District 98 vote in this race. ${NO_PRIMARY}`],
  [/^Berwyn South District 100/, `Berwyn South School District 100 runs the public elementary and middle schools for the part of Berwyn south of Cermak Road. Its seven board members, elected for 4 years, set policy, adopt the budget and the school property tax levy, and hire the superintendent. How many seats are up isn’t confirmed yet: four, if three were elected in 2025 as Ballotpedia lists; the certified ballot (Jan 28, 2027) will say. Only voters in District 100 vote in this race. ${NO_PRIMARY}`],
  [/^Morton High School District 201 Board of Education, 4-year/, `J. Sterling Morton High School District 201 runs Morton East, Morton West and the district’s other high schools for Berwyn, Cicero and their neighbors. Its seven board members set policy, adopt the budget and the tax levy, and hire the superintendent. Three seats with 4-year terms are up, the ones filled in 2023; the three with the most votes win. Every Berwyn voter votes in this race. ${NO_PRIMARY}`],
  [/^Morton High School District 201 Board of Education, 2-year/, `The same District 201 board: this one seat is for the 2 years left on a term that runs to 2029. The candidate with the most votes wins. ${NO_PRIMARY}`],
  [/^Morton College Trustee/, `Morton College in Cicero is the community college for Berwyn, Cicero and their neighbors (Community College District 527). Its seven elected trustees set tuition and the budget, levy its property tax and hire the president. Three seats with 6-year terms are up, elected by the whole district; the three with the most votes win. ${NO_PRIMARY}`],
  [/^Berwyn Park District/, `The Berwyn Park District’s commissioners set policy, adopt the budget and tax levy, and hire the director for its parks and programs. Two seats with 6-year terms are up; the two with the most votes win. ${TWO_PARKS} ${NO_PRIMARY}`],
  [/^North Berwyn Park District/, `The North Berwyn Park District’s commissioners set policy, adopt the budget and tax levy, and hire the director for the north end’s parks and programs. The district posts no election notice; two seats are likely up, the two commissioners whose terms its page shows ending in 2027. ${TWO_PARKS} ${NO_PRIMARY}`],
];
export const explainOffice = (office: string) => EXPLAINERS.find(([re]) => re.test(office))?.[1] ?? '';

const BOARD: Record<string, [string, string]> = {
  'd98-board': ['Berwyn North School District 98: Board of Education', LINKS.d98],
  'd100-board': ['Berwyn South School District 100: Board of Education', LINKS.d100],
  'd201-board': ['Morton High School District 201: Board of Education', LINKS.d201],
  'd201-board-2-year': ['Morton High School District 201: Board of Education', LINKS.d201],
  'morton-trustee': ['Morton College: Board of Trustees', LINKS.morton],
  'park-commissioner': ['Berwyn Park District: Board', LINKS.park],
  'north-park-commissioner': ['North Berwyn Park District: Board of Commissioners', LINKS.northPark],
};
function researchLinks(c: Candidate, race: Race): ResearchLink[] {
  const links: ResearchLink[] = [];
  const own = campaignLink(c);
  if (own) links.push(own);
  if (c.profile) links.push({ label: 'Cook County Clerk: who filed', href: c.profile, note: 'The official list of school board candidates' });
  links.push({ label: 'Their committee at the Illinois State Board of Elections', href: LINKS.disclosure, note: 'Search their name: every report, donor and expense' });
  const [board, href] = BOARD[race.id] ?? BOARD['d201-board'];
  links.push({ label: board, href, note: 'Who serves on the board now, and what it does' });
  return links;
}

const AREA: Record<string, string> = { '98': 'Berwyn North District 98', '100': 'Berwyn South District 100' };
export const BERWYN_2027: StateConfig = {
  region: 'Berwyn',
  areaLabel: (r: Race) => (r.area ? AREA[r.area.id] ?? `District ${r.area.id}` : r.id.startsWith('d201') ? 'High School District 201' : r.id === 'morton-trustee' ? 'Community College District 527' : 'City of Berwyn'),
  scopeLabel: () => 'Berwyn question',
  explainOffice,
  researchLinks,
  moneySource: () => 'Illinois State Board of Elections',
  noMoney: () => 'No campaign committee reports on file with the Illinois State Board of Elections. A candidate who raises or spends under $5,000 doesn’t need a committee.',
  compareNote: 'Money comes from Illinois State Board of Elections reports since Jan 1, 2025. The school board candidates come from the Cook County Clerk’s filing list; Morton College and the park districts take petitions themselves and haven’t published who filed. The official ballot is certified Jan 28, 2027.',
  electionDate: ELECTION_DAY,
  listFinal: false,
  noCandidates: 'Who filed for this seat isn’t published yet: Morton College and the park districts take petitions themselves and post no list. The certified ballot (Jan 28, 2027) will name them; until then, here is who holds the seats.',
};

/** Your elementary school district is the one race that depends on your address. */
export const DISTRICT_CHIPS: [string, string][] = [['school', 'School District']];
