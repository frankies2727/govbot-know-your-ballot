import type { StateData } from '../guide/types';
import type { Faq } from '../seo/faq';
import { longDate, shortDate } from '../seo/format';
import { daysUntil } from '../store';
import { explainOffice } from './config';
import { ELECTION_DAY, KEY_DATES } from './dates';

// The questions voters ask about Berwyn's 2027 election, answered from the
// guide's own data and the State Board's calendar. The page's FAQ structured
// data says exactly these words.

const list = (names: string[]) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

export function berwynFaq(data: StateData): Faq[] {
  const past = daysUntil(ELECTION_DAY) < 0;
  const is = past ? 'was' : 'is';
  const names = (id: string) => (data.races.find((r) => r.id === id)?.candidates ?? []).map((c) => c.name);
  return [
    { q: `When ${is} Berwyn’s next election?`, a: `${longDate(ELECTION_DAY)}, Illinois’ consolidated election. Polls are open 6am to 7pm; early voting can start Feb 25 and mail ballots go out from then.` },
    { q: `What ${is} on the Berwyn ballot?`, a: 'Your elementary school board (District 98 north of Cermak Road, District 100 south of it), the Morton High School District 201 board (three 4-year seats and one 2-year seat), three Morton College trustees, and your park district’s commissioners (the Berwyn Park District, or the North Berwyn Park District in the north end). Berwyn’s mayor, clerk, treasurer and aldermen were elected in 2025 and aren’t up until 2029. Every race is nonpartisan.' },
    { q: 'Which school district am I in?', a: 'Berwyn North School District 98 serves the part of Berwyn north of Cermak Road, and Berwyn South School District 100 the part south of it. Enter your address in this guide to see your own district’s race; your sample ballot from the Cook County Clerk is the final word.' },
    { q: `Who ${past ? 'ran' : 'is running'} for the Morton District 201 board?`, a: `${list(names('d201-board'))} filed for the three 4-year seats and ${list(names('d201-board-2-year')) || 'no one'} for the 2-year seat, on the Cook County Clerk’s list. Some petitions were challenged; the official ballot, certified Jan 28, 2027, is the final word.` },
    { q: 'Who is running for Morton College and the park districts?', a: 'Not published yet. Morton College and the two park districts take candidates’ petitions themselves and haven’t posted who filed. This guide shows who holds the seats now, and adds the candidates once the ballot is certified on Jan 28, 2027.' },
    { q: 'Are Berwyn’s races partisan?', a: 'No. Every race on Berwyn’s April 2027 ballot is nonpartisan: no party is printed next to any name and there is no primary, so this guide shows none.' },
    { q: 'What does Morton College’s board do?', a: explainOffice('Morton College Trustee') },
    { q: 'Who runs Berwyn’s election, and where do I vote?', a: 'The Cook County Clerk, which runs elections for suburban Cook County: registration, polling places, early voting, mail ballots and the count. Its voter lookup shows your polling place and official sample ballot.' },
    { q: `What ${past ? 'were' : 'are'} the key dates?`, a: KEY_DATES.map((d) => `${shortDate(d.date)}: ${d.title}${d.detail ? `. ${d.detail}` : '.'}`).join(' ') },
    { q: 'Is Know Your Ballot nonpartisan, and where do its facts come from?', a: 'It is nonpartisan: it never recommends or rates a candidate. The school board candidates come from the Cook County Clerk’s filing list; money from the Illinois State Board of Elections’ campaign finance files; who holds each seat from each board’s own page; the school districts from the Census Bureau’s maps; the dates from the State Board’s 2027 calendar. Every fact names its source next to it.' },
  ];
}
