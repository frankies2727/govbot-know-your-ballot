import type { KeyDate } from '../dates';

// Suburban Cook County's Apr 6, 2027 consolidated election (the Oak Park and
// River Forest guides), from the Illinois State Board of Elections' 2027
// Election & Campaign Finance Calendar (issued June 29, 2026) and its 2027
// Candidate's Guide (July 7, 2026). The Cook County Clerk runs suburban Cook's
// elections and sets early voting sites and hours; mail ballots postmarked by
// Election Day count if they arrive within 14 days (10 ILCS 5/19-8). Only who
// files where differs by place, so each guide gives its own filing line.

export const ELECTION_DAY = '2027-04-06';

/** The dates every suburban Cook voter shares, after the place's own filing line. */
export function cookKeyDates(filing: string): KeyDate[] {
  return [
    { id: 'filing', date: '2026-11-16', title: 'Candidates file their petitions', detail: filing },
    { id: 'objections', date: '2026-12-02', title: 'Last day to object to a candidate’s petitions', detail: 'Objections are heard by each body’s electoral board; anyone removed is off the ballot.' },
    { id: 'mail-opens', date: '2027-01-06', title: 'Mail ballot applications open', detail: 'Apply with the Cook County Clerk. Voters on the permanent vote-by-mail list get theirs without applying.' },
    { id: 'certified', date: '2027-01-28', title: 'The ballot is certified', detail: 'Who is on it, and any ballot questions, certified to the Cook County Clerk.' },
    { id: 'early-opens', date: '2027-02-25', title: 'Early voting can begin, and mail ballots go out', detail: 'The earliest day the law allows. The Cook County Clerk sets the suburban early voting sites, days and hours.', remind: ['0900', '1000'] },
    { id: 'register', date: '2027-03-09', title: 'Last day to register or update your address the regular way', detail: 'After this, register in person when you vote early or on Election Day (grace period registration), or online through Mar 21.' },
    { id: 'register-online', date: '2027-03-21', title: 'Last day to register online', detail: 'At ova.elections.il.gov, with an Illinois driver’s license or state ID.' },
    { id: 'mail-closes', date: '2027-04-01', title: 'Last day for a mailed mail-ballot application to arrive', detail: 'Apply earlier to be safe: the ballot has to reach you and get back. In person, you can apply through Apr 5.', remind: ['0900', '0930'] },
    { id: 'last-early', date: '2027-04-05', title: 'Last day of early voting', remind: ['0900', '1000'] },
    { id: 'election', date: ELECTION_DAY, title: 'Election Day', detail: 'Polls open 6am–7pm. A mail ballot counts if it’s postmarked by today and arrives by Apr 20.', remind: ['0600', '0700'] },
  ];
}

/** The Cook County Clerk's pages every suburban guide links. */
export const COOK_LINKS = {
  /** The Cook County Clerk runs suburban Cook's elections: registration, sample ballot, polling place. */
  clerk: 'https://www.cookcountyclerkil.gov/elections',
  myInfo: 'https://www.cookcountyclerkil.gov/elections/your-voter-information',
  registerOnline: 'https://ova.elections.il.gov/',
  /** Who filed petitions for suburban Cook's offices, published once filing closes. */
  countyFiling: 'https://www.cookcountyclerkil.gov/elections/results-and-election-data/election-results/candidate-filing',
  calendar: 'https://cdn.ymaws.com/www.ilparks.org/resource/resmgr/legislative_material/election_calendar/2027electionandcampaignfinan.pdf',
  candidatesGuide: 'https://www.stclaircountyil.gov/webdocuments/departments/countyclerk/2027Resources/2027%20Candidates%20Guide%20(1).pdf',
  disclosure: 'https://www.elections.il.gov/CampaignDisclosure/CommitteeSearch.aspx',
  /** Who the State Board lists as a candidate: the records the guides read (Candidates.txt, CanElections.txt). */
  candidateSearch: 'https://www.elections.il.gov/CampaignDisclosure/CandidateSearch.aspx',
};
