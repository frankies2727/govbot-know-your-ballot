import rawData from '../data/river-forest-2027/ballot.json';
import type { Briefs } from '../briefs';
import type { GuideSpec, SourceCard } from '../guide/spec';
import type { StateData } from '../guide/types';
import { Out } from '../PlanToVote';
import { DISTRICT_CHIPS, LINKS, RIVER_FOREST_2027, SECTIONS } from './config';
import { KEY_DATES } from './dates';
import { riverForestFaq } from './faq';
import { RiverForestMap } from './Hero';
import { NextElectionNote } from './NextUp';
import { PlanToVote, RIVER_FOREST_GUIDES } from './PlanToVote';
import './river-forest.css';

const data = rawData as unknown as StateData;
const NONPARTISAN = 'Nonpartisan: no party is printed next to any name, and there is no primary.';

const sources = (d: StateData): SourceCard[] => [
  { emoji: '🗳️', title: 'Who’s running', status: `Official and news · daily · as of ${d.sources.candidates.asOf}`,
    body: 'Candidates listed in the Illinois State Board of Elections’ campaign disclosure records for one of these offices in 2027, the District 90 and District 200 filers on the Cook County Clerk’s candidate filing list, and those the Wednesday Journal reported as filing once filing closed (marked “Announced”). Petitions were filed Nov 16–23, 2026; the official ballot, in its drawn order, is certified Jan 28, 2027. Until then names are listed alphabetically. We haven’t found a published list of who filed for the Park District.',
    links: [['State Board: Candidate Disclosure Search', LINKS.candidateSearch], ['Cook County Clerk: who filed petitions', LINKS.countyFiling], ['Wednesday Journal', LINKS.wednesdayJournal]] },
  { emoji: '💵', title: 'Campaign money', status: 'Official · daily',
    body: 'Raised and spent by each candidate’s committee in its reports to the Illinois State Board of Elections since Jan 1, 2025. A candidate who raises or spends under $5,000 doesn’t need a committee, so no money shown doesn’t mean none raised.',
    links: [['Illinois State Board of Elections', LINKS.disclosure]] },
  { emoji: '👤', title: 'Who’s in office now', status: 'Official · checked Dec 11, 2026',
    body: 'From each body’s own page: the Village Board, District 90’s notice of its new board (May 2025), the Library and Triton College. The Park District’s pages turn automated readers away, so its commissioners aren’t listed here yet.',
    links: [['Village of River Forest', LINKS.village], ['District 90', LINKS.d90], ['Library', LINKS.library], ['Park District', LINKS.park], ['Triton College', LINKS.triton]] },
  { emoji: '🗺️', title: 'Map', status: 'Live',
    body: 'River Forest’s voting precincts from Cook County’s GIS, or the Census Bureau’s village boundary while that can’t be read. Every precinct votes on the same races; your precinct only sets your polling place, which the Cook County Clerk’s lookup shows.',
    links: [['Cook County GIS', 'https://gis.cookcountyil.gov/'], ['Census Bureau TIGERweb', 'https://tigerweb.geo.census.gov/']] },
  { emoji: '🗓️', title: 'Dates & rules', status: 'Checked Dec 11, 2026',
    body: 'Dates from the Illinois State Board of Elections’ 2027 Election & Campaign Finance Calendar; filing rules and terms from its 2027 Candidate’s Guide; the seats up from each body’s notices.',
    links: [['2027 election calendar (PDF)', LINKS.calendar], ['2027 Candidate’s Guide (PDF)', LINKS.candidatesGuide], ['Park District: election notice', LINKS.parkElection]] },
  { emoji: '⏳', title: 'Not here yet', status: 'Planned', planned: true,
    body: 'Ballot questions: boards can put questions on this ballot until Jan 19, 2027, and voters by petition until Jan 4; any certified will be added. The certified candidate list and ballot order follow on Jan 28.',
    links: [['Cook County Clerk: elections', LINKS.clerk]] },
];

export const RIVER_FOREST_2027_GUIDE: GuideSpec = {
  slug: 'river-forest-2027', code: 'RF', name: 'River Forest', capital: 'Village Hall',
  data,
  briefs: () => import('../data/river-forest-2027/briefs.json') as Promise<{ default: Briefs }>,
  results: { races: {} },
  Map: RiverForestMap,
  cssClass: 'kyb-rf',
  config: RIVER_FOREST_2027,
  sections: SECTIONS,
  districtChips: DISTRICT_CHIPS,
  links: { myInfo: LINKS.myInfo, myInfoLabel: 'the Cook County Clerk', dates: LINKS.calendar, datesSource: 'Illinois State Board of Elections', ballotpedia: LINKS.disclosure },
  keyDates: KEY_DATES,
  PlanToVote,
  guides: RIVER_FOREST_GUIDES,
  NextElectionNote,
  lawsFrom: { code: 'IL', name: 'Illinois', capital: 'Springfield' },
  faq: riverForestFaq,
  copy: {
    overline: 'River Forest · April 6, 2027',
    heading: 'Know Your River Forest Ballot',
    everyone: 'village-wide',
    electionName: 'River Forest’s April 2027 Election',
    sampleScope: 'every race and known candidate for River Forest. The certified ballot, in its drawn order, is on your sample ballot at',
    bullets: [
      'Three Village Trustees: seven candidates, no incumbents',
      'District 90 and District 200 (OPRF High School) school boards',
      'Library Trustees and Park District Commissioners',
      'Two Triton College trustees; every race nonpartisan, no primary',
    ],
    sameBallot: 'Every River Forest voter gets the same ballot: the village, both school districts, the library, the parks and Triton College. No address needed.',
    districtKinds: 'village',
    sectionNotes: {
      city: <>{NONPARTISAN}</>,
      school: <>{NONPARTISAN} District 200 is shared with Oak Park; its voters elect the same board.</>,
      council: <>{NONPARTISAN} Only two people filed for the three library seats (<Out href={LINKS.libraryFilers}>Wednesday Journal</Out>).</>,
      education: <>{NONPARTISAN} Elected by all of Community College District 504, from River Forest and Oak Park to Melrose Park and beyond.</>,
    },
    countyScope: 'every race',
    notCarried: '',
    localContests: '',
    clerkOf: () => '',
    moneyFilings: 'Illinois State Board of Elections reports',
    legislature: 'Illinois General Assembly',
    howItWorks: {
      title: 'How River Forest’s ballot works',
      body: (
        <div className="space-y-3 text-[15px] leading-relaxed">
          <p><strong>One ballot for the whole village.</strong> Every River Forest voter gets the same races: the village, both school districts, the library, the parks and Triton College. Nonpartisan, with no primary.</p>
          <p><strong>Vote for up to the number of seats.</strong> Three trustees are up, so you can vote for up to three; the most votes win.</p>
          <p><strong>Who’s listed.</strong> Until the ballot is certified on Jan 28, candidates listed with the State Board or the Cook County Clerk, or reported as filing, are shown alphabetically. <Out href={LINKS.villageVoting}>Village of River Forest: voting</Out></p>
        </div>
      ),
    },
    notesLine: 'Bring your notes into the booth: Illinois allows it.',
    sources,
  },
};
