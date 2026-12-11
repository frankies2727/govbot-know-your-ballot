// Berwyn's consolidated election, Tuesday, Apr 6, 2027: every race on a Berwyn
// voter's ballot, written to src/data/berwyn-2027/ for the guide at
// /2027-04/berwyn. Nonpartisan, no primary. The City's own offices (mayor,
// clerk, treasurer, aldermen) were elected in 2025 and aren't up until 2029,
// so this ballot is the school, college and park boards. Which elementary
// district a voter is in (District 98 north of Cermak Rd, District 100 south of
// it) depends on the address, so the guide has an address lookup. Each source
// is read fail-soft (one that can't be read keeps what the last build had):
//   - The offices and seats: each body's own notice or roster, checked Dec 11,
//     2026 (RACES below; where a count is inferred from the last election, the
//     race says so).
//   - Who's running for the school boards: the Cook County Clerk's filing list
//     (./cook-clerk-filings.mjs), with each petition's status. Morton College
//     and the two park districts take petitions themselves and publish no list,
//     so those races say who holds the seats until the ballot is certified
//     (Jan 28, 2027).
//   - Campaign money: the State Board's files, as for Oak Park.
//   - The school districts (the address lookup) and the map: the Census
//     Bureau's TIGERweb; the map shows Cook County's precincts once its GIS
//     answers.
// Usage: node scripts/berwyn-2027.mjs  (ISBE_DIR=<dir> to use files already downloaded).

import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { censusPlace, outlineOf, readLayer } from './city-maps.mjs';
import { addCandidatePhotos, addHolderPhotos, applyBriefs } from './briefs.mjs';
import { settleBallots } from './ballot-order.mjs';
import { recentBills } from './illinois/govbot.mjs';
import { addDonors, addStateMoney, candidatesOnFile, ISBE_BASE, ISBE_FILES } from './illinois/isbe.mjs';
import { sameName } from './wiki.mjs';
import { clerkFilings } from './cook-clerk-filings.mjs';

const GUIDE = 'berwyn-2027';
const ROOT = new URL('..', import.meta.url);
const OUT = new URL(`src/data/${GUIDE}/`, ROOT);
const UA = 'KnowYourBallot/1.0 (+https://github.com/frankies2727/govbot-know-your-ballot)';
const ELECTION = { name: 'Consolidated Election', date: '2027-04-06' };
const PRECINCTS = 'https://gis.cookcountyil.gov/traditional/rest/services/electionSrvcLite/MapServer/1';
/** The Census Bureau's elementary school districts (TIGERweb, current vintage). */
const ELEMENTARY = 'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/School/MapServer/2';
const SCHOOL_GEOID = { '1706060': '98', '1706090': '100' };
const DISCLOSURE = 'https://www.elections.il.gov/CampaignDisclosure/CommitteeSearch.aspx';
const ON_FILE = 'Listed with the State Board';
const CLERK_STATUS = 'Filed with the County Clerk';
const readAt = new Date().toISOString();
const today = readAt.slice(0, 10);

const SRC = {
  d98: { name: 'Berwyn North School District 98: Board of Education', url: 'https://www.bn98.org/page/board-of-education' },
  d100: { name: 'Berwyn South School District 100: Board of Education', url: 'https://www.bsd100.org/board-of-education/board-members' },
  d201: { name: 'Morton High School District 201: 2023 results (Southwest Regional Publishing)', url: 'https://southwestregionalpublishing.com/2023/04/06/jozwiak-will-be-new-face-on-argo-school-board/' },
  morton: { name: 'Morton College: Board of Trustees', url: 'https://www.morton.edu/board-of-trustees' },
  park: { name: 'Berwyn Park District: Board & Staff', url: 'https://www.berwynparks.org/board-staff' },
  northPark: { name: 'North Berwyn Park District: Board of Commissioners', url: 'https://www.nbpd4fun.org/board-of-commissioners' },
};

/**
 * Every contest on a Berwyn ballot, with the seats up and who holds them. `area`
 * is the school district the race is for (the lookup's); a race with none is on
 * every Berwyn ballot. Where a seat count is inferred from the last election
 * (District 100, the North Berwyn Park District), the guide's explanation of
 * the office says so (src/berwyn-2027/config.ts). A board whose page shows no
 * terms lists no holders: who's leaving isn't known.
 */
export const RACES = [
  { id: 'd98-board', office: 'Berwyn North District 98 Board of Education (3 seats)', section: 'school', voteFor: 3, area: { type: 'school', id: '98' }, now: SRC.d98, holders: [] },
  { id: 'd100-board', office: 'Berwyn South District 100 Board of Education (4 seats)', section: 'school', voteFor: 4, area: { type: 'school', id: '100' }, now: SRC.d100, holders: [] },
  { id: 'd201-board', office: 'Morton High School District 201 Board of Education, 4-year term (3 seats)', section: 'school', voteFor: 3, area: null, now: SRC.d201, holders: ['Jeffry Pesek', 'Mark D. Kraft', 'Fernando Godinez'] },
  { id: 'd201-board-2-year', office: 'Morton High School District 201 Board of Education, 2-year term (1 seat)', section: 'school', voteFor: 1, area: null, now: SRC.d201, holders: [] },
  { id: 'morton-trustee', office: 'Morton College Trustee (3 seats)', section: 'education', voteFor: 3, area: null, now: SRC.morton, holders: ['Anthony Martinucci', 'Charles Hernandez', 'Susan Grazzini'] },
  { id: 'park-commissioner', office: 'Berwyn Park District Commissioner (2 seats)', section: 'council', voteFor: 2, area: null, now: SRC.park, holders: ['Gretchen Hause Kostelny', 'Zachary Taylor'] },
  { id: 'north-park-commissioner', office: 'North Berwyn Park District Commissioner (2 seats)', section: 'council', voteFor: 2, area: null, now: SRC.northPark, holders: ['John “Panda” Kearns', 'Veronica Cortes'] },
];

/** The Cook County Clerk's jurisdiction + term -> one of Berwyn's school board races, or null. */
export function clerkRace(jurisdiction, term) {
  if (/^Berwyn North School District 98$/.test(jurisdiction)) return 'd98-board';
  if (/^Berwyn South School District 100$/.test(jurisdiction)) return 'd100-board';
  if (/^J\. Sterling Morton High School District 201$/.test(jurisdiction)) return term === '2' ? 'd201-board-2-year' : 'd201-board';
  return null;
}

/**
 * The State Board's office on file -> one of Berwyn's races, or null: the
 * college and park districts (the school boards come from the Clerk).
 */
export function raceFor(p) {
  const type = p.districtType.toLowerCase(), district = p.district.toLowerCase();
  if (type === 'comm college' && /morton|527/.test(district)) return 'morton-trustee';
  if (type === 'park' && /north berwyn/.test(district)) return 'north-park-commissioner';
  if (type === 'park' && /^berwyn/.test(district)) return 'park-commissioner';
  return null;
}

const titleCase = (s) => s.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (m) => m.toUpperCase());

async function get(url, kind = 'json') {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(180_000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return kind === 'buffer' ? Buffer.from(await res.arrayBuffer()) : res.json();
}
async function soft(name, f, fallback) {
  try { return await f(); } catch (e) { console.warn(`${name}: ${e.message}; keeping the last copy`); return fallback; }
}
async function isbeFiles() {
  if (process.env.ISBE_DIR) return process.env.ISBE_DIR;
  const dir = mkdtempSync(join(tmpdir(), 'isbe-'));
  for (const f of ISBE_FILES) writeFileSync(join(dir, `${f}.txt`), await get(`${ISBE_BASE}${f}.txt`, 'buffer'));
  return dir;
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  let prev = null;
  try { prev = JSON.parse(readFileSync(new URL('ballot.json', OUT), 'utf8')); } catch { /* first build */ }

  const races = RACES.map(({ id, office, section, voteFor, area }) => ({ id, office, section, area, voteFor, writeIn: false, numbered: false, candidates: [] }));
  const byId = new Map(races.map((r) => [r.id, r]));

  // The school boards: the Cook County Clerk's filing list, with each petition's status.
  const clerk = clerkFilings(clerkRace);
  for (const f of clerk.filings) {
    if (/withdrawn|removed/i.test(f.status)) { console.log(`  Cook County Clerk: ${f.name} ${f.status.toLowerCase()}`); continue; }
    const filing = /challenged/i.test(f.status) ? `${CLERK_STATUS} · petition challenged` : CLERK_STATUS;
    byId.get(f.race).candidates.push({ ballot: 0, name: f.name, party: '', filing, profile: clerk.source });
  }
  console.log(`Cook County Clerk: ${clerk.filings.length} Berwyn school board filings (read ${clerk.read})`);

  // Morton College and the park districts: whoever the State Board lists for them in 2027.
  const dir = await soft('ISBE files', isbeFiles, null);
  const where = (r) => Boolean(raceFor({ office: r.Office, districtType: r.DistrictType, district: r.District }));
  const filed = dir ? await soft('ISBE candidates', () => candidatesOnFile(dir, { years: ['2027'], types: ['CE'], where }), null) : null;
  if (filed) {
    for (const p of filed) {
      const race = byId.get(raceFor(p));
      const name = titleCase(`${p.first} ${p.last}`.replace(/\s+/g, ' ').trim());
      if (!race.candidates.some((c) => sameName(c.name, name))) race.candidates.push({ ballot: 0, name, party: '', filing: ON_FILE });
    }
    console.log(`ISBE: ${filed.length} Morton College and park candidates on file for Apr 2027`);
  } else if (prev) {
    for (const r of races) for (const c of prev.races.find((x) => x.id === r.id)?.candidates ?? []) {
      if (c.filing === ON_FILE && !r.candidates.some((x) => sameName(x.name, c.name))) r.candidates.push(c);
    }
  }

  // Who holds each seat now, and whether they're on this race's list.
  for (const def of RACES) {
    const race = byId.get(def.id);
    race.incumbents = def.holders.map((name) => {
      const on = race.candidates.find((c) => sameName(c.name, name));
      if (on) on.incumbent = true;
      return { name, ...(on ? { ballot: 0 } : {}), source: def.now, asOf: '2026-12-11' };
    });
  }

  settleBallots(races, prev, GUIDE);
  const unused = applyBriefs(races, GUIDE);
  if (unused.length) console.warn(`briefs.json: no candidate or seat holder for ${unused.join('; ')}`);
  for (const l of (await addCandidatePhotos(races, GUIDE, prev)).log) console.log(l);
  for (const l of (await addHolderPhotos(races, GUIDE, prev)).log) console.log(`seat holders: ${l}`);

  // Alphabetical by last name until the ballot order is set (Cook County draws it); then number them.
  const last = (n) => n.split(' ').filter((w) => !/^(II|III|IV|Jr\.?|Sr\.?)$/.test(w)).pop();
  for (const r of races) {
    r.candidates.sort((a, b) => last(a.name).localeCompare(last(b.name)) || a.name.localeCompare(b.name));
    r.candidates.forEach((c, i) => { c.ballot = i + 1; });
    for (const inc of r.incumbents ?? []) { const on = r.candidates.find((c) => sameName(c.name, inc.name)); if (on) inc.ballot = on.ballot; }
  }

  // Campaign money: each candidate's committee on file with the State Board (school board candidates file there too).
  if (dir) {
    const mine = (r) => Boolean(raceFor({ office: r.Office, districtType: r.DistrictType, district: r.District }))
      || (r.DistrictType.toLowerCase() === 'school' && /\b(98|100|201)\b/.test(r.District) && /^(berwyn|cicero|lyons|stickney|forest view)$/i.test(r.City.trim()));
    const m = await soft('ISBE money', () => addStateMoney(races, dir, { years: ['2027', '2025', '2023'], types: ['CE'], incumbency: false, where: mine }), null);
    if (m) console.log(`Money: ${m.matched} of ${m.total} candidates matched to a committee`);
    const d = await soft('ISBE donors', () => addDonors(races, dir), { withDonors: 0 });
    if (!d.withDonors && prev) for (const r of races) for (const c of r.candidates) { const p = prev.races.find((x) => x.id === r.id)?.candidates.find((x) => x.name === c.name); if (p?.donors) c.donors = p.donors; }
  }
  if (!dir && prev) for (const r of races) for (const c of r.candidates) { const p = prev.races.find((x) => x.id === r.id)?.candidates.find((x) => x.name === c.name); if (p?.money) c.money = p.money; }

  // The address lookup: the two elementary school districts.
  const school = await soft('school districts', async () => {
    const where = `GEOID IN (${Object.keys(SCHOOL_GEOID).map((g) => `'${g}'`).join(',')})`;
    const layer = await readLayer(ELEMENTARY, (a) => SCHOOL_GEOID[a.GEOID], where);
    if (layer.length !== 2) throw new Error(`${layer.length} of Berwyn's 2 school districts`);
    return layer;
  }, null);
  if (school) writeFileSync(new URL('districts.json', OUT), `${JSON.stringify({ layers: { school } })}\n`);

  // The hero's map: the city's precincts, else (until Cook County's GIS answers) the Census boundary.
  const precincts = await soft('precincts', () => readLayer(PRECINCTS, (a) => a.Precinct_Number, "Township_Name='BERWYN'"), null);
  if (precincts) {
    if (precincts.length < 10) throw new Error(`only ${precincts.length} Berwyn precincts`);
    writeFileSync(new URL('outline.json', OUT), `${JSON.stringify(outlineOf(precincts))}\n`);
    console.log(`Map: ${precincts.length} precincts`);
  } else if (!existsSync(new URL('outline.json', OUT))) {
    const place = await soft('Census boundary', () => censusPlace('Berwyn city', '17'), null);
    if (place) { writeFileSync(new URL('outline.json', OUT), `${JSON.stringify(outlineOf(place))}\n`); console.log('Map: the Census boundary, until Cook County GIS answers'); }
  }

  const laws = await soft('govbot bills', () => recentBills('il'), prev?.laws ?? []);
  const all = races.reduce((n, r) => n + r.candidates.length, 0);
  const data = {
    election: ELECTION,
    sources: {
      candidates: { pages: { 'Cook County Clerk': clerk.source, 'Illinois State Board of Elections': DISCLOSURE }, asOf: clerk.read, checked: filed ? readAt : prev?.sources.candidates.checked },
      money: { url: DISCLOSURE, file: ISBE_BASE },
      proposals: {},
    },
    races,
    measures: [],
    laws,
  };
  writeFileSync(new URL('ballot.json', OUT), `${JSON.stringify(data)}\n`);
  console.log(`Wrote src/data/${GUIDE}/: ${races.length} races, ${all} candidates (${today})`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main().catch((e) => { console.error(e); process.exit(1); });
