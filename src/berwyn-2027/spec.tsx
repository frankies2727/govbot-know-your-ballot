import mapsUrl from '../data/berwyn-2027/districts.json?url';
import rawData from '../data/berwyn-2027/ballot.json';
import type { Briefs } from '../briefs';
import { makeLookup } from '../guide/lookup';
import type { GuideSpec, SourceCard } from '../guide/spec';
import type { StateData } from '../guide/types';
import { Out } from '../PlanToVote';
import { BERWYN_2027, DISTRICT_CHIPS, LINKS, SECTIONS } from './config';
import { KEY_DATES } from './dates';
import { berwynFaq } from './faq';
import { BerwynMap } from './Hero';
import { NextElectionNote } from './NextUp';
import { BERWYN_GUIDES, PlanToVote } from './PlanToVote';
import './berwyn.css';

const data = rawData as unknown as StateData;
const NONPARTISAN = 'Nonpartisan: no party is printed next to any name, and there is no primary.';

const sources = (d: StateData): SourceCard[] => [
  { emoji: '🗳️', title: 'Who’s running', status: `Official · as of ${d.sources.candidates.asOf}`,
    body: 'The school board candidates are the Cook County Clerk’s list of who filed petitions, with each one’s status (a challenged petition is marked). Morton College and the two park districts take petitions themselves and haven’t published who filed, so those races show who holds the seats until the ballot is certified on Jan 28, 2027, along with anyone the Illinois State Board of Elections lists for them.',
    links: [['Cook County Clerk: who filed petitions', LINKS.countyFiling], ['State Board: Candidate Disclosure Search', LINKS.candidateSearch]] },
  { emoji: '💵', title: 'Campaign money', status: 'Official · daily',
    body: 'Raised and spent by each candidate’s committee in its reports to the Illinois State Board of Elections since Jan 1, 2025. A candidate who raises or spends under $5,000 doesn’t need a committee, so no money shown doesn’t mean none raised.',
    links: [['Illinois State Board of Elections', LINKS.disclosure]] },
  { emoji: '👤', title: 'Seats and who holds them', status: 'Official · checked Dec 11, 2026',
    body: 'From each body’s own page and notices. District 98’s and District 100’s pages show no terms, so who is leaving isn’t listed. How many District 100 seats are up, and the North Berwyn Park District’s count, are inferred from the last elections and marked so.',
    links: [['District 98', LINKS.d98], ['District 201', LINKS.d201], ['Morton College election notice', LINKS.mortonElection], ['Berwyn Park District notice', LINKS.parkElection], ['North Berwyn Park District', LINKS.northPark], ['Ballotpedia: District 100', LINKS.ballotpediaD100]] },
  { emoji: '🗺️', title: 'Map', status: 'Live',
    body: 'Berwyn drawn as its city blocks, from the Census Bureau’s 2020 Census blocks; the lines between them are the streets and railroads.',
    links: [['Census Bureau TIGERweb', 'https://tigerweb.geo.census.gov/']] },
  { emoji: '📍', title: 'Address lookup', status: 'Live',
    body: 'Your address goes to OpenStreetMap’s search (Photon, or Nominatim if it’s down), limited to the Berwyn area, which answers with coordinates. Your school district is then found on your device, from the Census Bureau’s school district boundaries. The park district line isn’t mapped yet, so both park races are shown.',
    links: [['OpenStreetMap', 'https://www.openstreetmap.org/'], ['Census Bureau TIGERweb', 'https://tigerweb.geo.census.gov/'], ['District 98’s boundaries', LINKS.d98Boundaries]] },
  { emoji: '🗓️', title: 'Dates & rules', status: 'Checked Dec 11, 2026',
    body: 'Dates from the Illinois State Board of Elections’ 2027 Election & Campaign Finance Calendar; filing rules and terms from its 2027 Candidate’s Guide; the seats up from each body’s notices.',
    links: [['2027 election calendar (PDF)', LINKS.calendar], ['2027 Candidate’s Guide (PDF)', LINKS.candidatesGuide]] },
  { emoji: '⏳', title: 'Not here yet', status: 'Planned', planned: true,
    body: 'Who filed for Morton College and the park districts, and the certified District 100 and North Berwyn Park District seat counts, come with the certified ballot on Jan 28, 2027. Ballot questions: boards can put questions on this ballot until Jan 19, 2027, and voters by petition until Jan 4; any certified will be added.',
    links: [['Cook County Clerk: elections', LINKS.clerk]] },
];

export const BERWYN_2027_GUIDE: GuideSpec = {
  slug: 'berwyn-2027', code: 'BW', name: 'Berwyn', capital: 'City Hall',
  data,
  briefs: () => import('../data/berwyn-2027/briefs.json') as Promise<{ default: Briefs }>,
  results: { races: {} },
  Map: BerwynMap,
  cssClass: 'kyb-bw',
  config: BERWYN_2027,
  sections: SECTIONS,
  districtChips: DISTRICT_CHIPS,
  links: { myInfo: LINKS.myInfo, myInfoLabel: 'the Cook County Clerk', dates: LINKS.calendar, datesSource: 'Illinois State Board of Elections', ballotpedia: LINKS.disclosure },
  keyDates: KEY_DATES,
  PlanToVote,
  guides: BERWYN_GUIDES,
  NextElectionNote,
  lawsFrom: { code: 'IL', name: 'Illinois', capital: 'Springfield' },
  faq: berwynFaq,
  lookup: makeLookup({ mapsUrl, bbox: [-87.82, 41.82, -87.77, 41.87], abbr: 'IL', name: 'Illinois', place: 'Berwyn, Illinois' }),
  inArea: (d) => Boolean(d.school),
  copy: {
    overline: 'Berwyn · April 6, 2027',
    heading: 'Know Your Berwyn Ballot',
    everyone: 'citywide',
    electionName: 'Berwyn’s April 2027 Election',
    addressNote: 'OpenStreetMap’s address search',
    outside: <>That address isn’t in Berwyn’s school districts. This guide is for Berwyn’s Apr 6, 2027 election; your own sample ballot is at the <Out href={LINKS.myInfo}>Cook County Clerk</Out>.</>,
    sampleScope: 'every race and known candidate for this address. The certified ballot, in its drawn order, is on your sample ballot at',
    bullets: [
      'Your school board: District 98 north of Cermak Rd, District 100 south of it',
      'Morton High School District 201: three 4-year seats and a 2-year seat',
      'Three Morton College trustees',
      'Your park district’s commissioners; every race nonpartisan, no primary',
    ],
    addressPlaceholder: 'e.g. 6700 W 26th St',
    exampleAddress: '6700 W 26th St, Berwyn',
    districtKinds: 'school district',
    sectionNotes: {
      school: <>{NONPARTISAN} Your elementary district depends on your address; District 201 is on every Berwyn ballot. Candidates from the <Out href={LINKS.countyFiling}>Cook County Clerk’s list</Out>.</>,
      education: <>{NONPARTISAN} Elected by all of Community College District 527, Berwyn and Cicero among them. Who filed isn’t published yet.</>,
      council: <>{NONPARTISAN} You vote in one of these two park districts; your sample ballot shows which. Who filed isn’t published yet.</>,
    },
    countyScope: 'every race',
    notCarried: '',
    localContests: '',
    clerkOf: () => '',
    moneyFilings: 'Illinois State Board of Elections reports',
    legislature: 'Illinois General Assembly',
    howItWorks: {
      title: 'How Berwyn’s ballot works',
      body: (
        <div className="space-y-3 text-[15px] leading-relaxed">
          <p><strong>No city races this time.</strong> Berwyn’s mayor, clerk, treasurer and aldermen were elected in 2025. This ballot is the school boards, Morton College and the park districts, all nonpartisan.</p>
          <p><strong>Your address picks your school board.</strong> North of Cermak Road you vote for District 98, south of it District 100. Everyone votes for District 201 and Morton College.</p>
          <p><strong>Vote for up to the number of seats.</strong> The most votes win.</p>
          <p><strong>Who’s listed.</strong> The school board candidates are the Cook County Clerk’s list. Morton College and the park districts haven’t published who filed; the certified ballot on Jan 28 will. <Out href={LINKS.countyFiling}>Cook County Clerk: candidate filing</Out></p>
        </div>
      ),
    },
    notesLine: 'Bring your notes into the booth: Illinois allows it.',
    sources,
  },
};
