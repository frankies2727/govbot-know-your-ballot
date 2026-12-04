// Oak Park's school board filers from the Cook County Clerk's Candidate Filing
// page (cookcountyclerkil.gov/elections/results-and-election-data/election-results/candidate-filing),
// saved from a browser as a PDF. The Clerk's site turns away automated requests,
// so a person saves the page (Election Date: April 06, 2027; Status: All) and runs:
//   node scripts/cook-clerk-filings.mjs <saved page.pdf>
// It writes scripts/oak-park-2027/clerk-filings.json, which scripts/oak-park-2027.mjs
// reads. Only name, office, term, filing date and status are kept: the page also
// prints each candidate's home address, which is never copied.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

export const CLERK_PAGE = 'https://www.cookcountyclerkil.gov/elections/results-and-election-data/election-results/candidate-filing';

/** The Clerk's jurisdiction + term → this guide's race id. */
export function raceOf(jurisdiction, term) {
  if (/^Oak Park School District 97$/.test(jurisdiction)) return term === '2' ? 'd97-board-2-year' : 'd97-board';
  if (/^Oak Park and River Forest High School District 200$/.test(jurisdiction)) return 'd200-board';
  return null;
}

/** Records from `pdftotext -layout` text: the page's left menu shares lines with them, so each field is read from its label. */
export function parseFilings(text) {
  const label = /(Jurisdiction|Office|Term|Candidate|Party|Address|Filing Date|Status):\s*(.*)$/;
  const recs = [];
  let cur = null, last = null;
  for (const line of text.split('\n')) {
    const m = line.match(label);
    if (m) {
      if (m[1] === 'Jurisdiction') recs.push((cur = {}));
      if (cur) cur[m[1]] = m[2].trim();
      last = m[1];
    } else if (cur && last === 'Jurisdiction' && line.trim()) {
      // A long jurisdiction name wraps onto the next line ("… High School District" / "201").
      if (!/[()/]/.test(line)) cur.Jurisdiction += ` ${line.trim()}`;
      last = null;
    }
  }
  return recs.map((r) => ({ jurisdiction: r.Jurisdiction, term: r.Term, name: r.Candidate, filed: (r['Filing Date'] ?? '').replaceAll('/', '-'), status: r.Status ?? '' }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const pdf = process.argv[2];
  if (!pdf) throw new Error('usage: node scripts/cook-clerk-filings.mjs <saved Candidate Filing page.pdf>');
  const all = parseFilings(execFileSync('pdftotext', ['-layout', pdf, '-'], { encoding: 'utf8', maxBuffer: 64 << 20 }));
  const filings = all
    .map((f) => ({ race: raceOf(f.jurisdiction, f.term), name: f.name.replace(/'([^']+)'/, '“$1”'), filed: f.filed, status: f.status }))
    .filter((f) => f.race);
  const out = { source: CLERK_PAGE, read: new Date().toISOString().slice(0, 10), total: all.length, filings };
  writeFileSync(new URL('oak-park-2027/clerk-filings.json', import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
  console.log(`Cook County Clerk: ${all.length} filings on the page, ${filings.length} for Oak Park's school boards`);
}
