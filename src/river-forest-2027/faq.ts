import type { StateData } from '../guide/types';
import type { Faq } from '../seo/faq';
import { longDate, shortDate } from '../seo/format';
import { daysUntil } from '../store';
import { explainOffice } from './config';
import { ELECTION_DAY, KEY_DATES } from './dates';

// The questions voters ask about River Forest's 2027 election, answered from
// the guide's own data and the State Board's calendar. The page's FAQ
// structured data says exactly these words.

const list = (names: string[]) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

export function riverForestFaq(data: StateData): Faq[] {
  const past = daysUntil(ELECTION_DAY) < 0;
  const is = past ? 'was' : 'is';
  const trustees = (data.races.find((r) => r.id === 'village-trustee')?.candidates ?? []).map((c) => c.name);
  return [
    { q: `When ${is} River Forest’s next election?`, a: `${longDate(ELECTION_DAY)}, Illinois’ consolidated election. Polls are open 6am to 7pm; early voting can start Feb 25 and mail ballots go out from then. There is no February primary for any River Forest race.` },
    { q: `What ${is} on the River Forest ballot?`, a: 'Three Village Trustees; three District 90 school board members; three District 200 (OPRF High School) board members; three Library Trustees; three Park District Commissioners; and two Triton College trustees. The Village President, the Village Clerk and River Forest Township are not up until 2029. Every race is nonpartisan.' },
    { q: `Who ${past ? 'ran' : 'is running'} for River Forest village trustee in 2027?`, a: trustees.length ? `${list(trustees)}, as the Wednesday Journal reported once filing closed and the State Board’s records show. None of the three trustees whose seats are up is running again. The official ballot is certified Jan 28, 2027.` : 'No one has been reported as running yet.' },
    { q: 'Why does the library race have fewer candidates than seats?', a: 'Three library trustee seats are up and only two people filed, as the Wednesday Journal reported. The third seat can go to a write-in candidate who files a declaration of intent in time; otherwise the library board appoints someone.' },
    { q: 'Are River Forest’s races partisan?', a: 'No. Every race on River Forest’s April 2027 ballot is nonpartisan: no party is printed next to any name and there is no primary, so this guide shows none.' },
    { q: 'What does the Village Board do?', a: explainOffice('Village Trustee') },
    { q: 'What do the school boards do?', a: `${explainOffice('District 90 Board of Education')} ${explainOffice('District 200 Board of Education')}` },
    { q: 'Who runs River Forest’s election, and where do I vote?', a: 'The Cook County Clerk, which runs elections for suburban Cook County: registration, polling places, early voting, mail ballots and the count. Its voter lookup shows your polling place and official sample ballot.' },
    { q: `What ${past ? 'were' : 'are'} the key dates?`, a: KEY_DATES.map((d) => `${shortDate(d.date)}: ${d.title}${d.detail ? `. ${d.detail}` : '.'}`).join(' ') },
    { q: 'Is Know Your Ballot nonpartisan, and where do its facts come from?', a: 'It is nonpartisan: it never recommends or rates a candidate. Who’s running and their money come from the Illinois State Board of Elections’ campaign finance files and the Cook County Clerk’s filings, with candidates the Wednesday Journal reported as filing marked “Announced”; who holds each seat from each board’s own page; the dates from the State Board’s 2027 calendar. Every fact names its source next to it.' },
  ];
}
