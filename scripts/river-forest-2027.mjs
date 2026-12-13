// River Forest's consolidated election, Tuesday, Apr 6, 2027: every race on a
// River Forest voter's ballot, written to src/data/river-forest-2027/ for the
// guide at /2027-04/river-forest. Nonpartisan, no primary. Each source is read
// fail-soft (one that can't be read keeps what the last build had):
//   - The offices and seats: each body's own roster (the Village's board page,
//     District 90's May 2025 notice of its new board, the Library's board
//     page), checked Dec 11, 2026, and below as RACES. The Park District's
//     pages turn automated readers away, so who holds its seats isn't listed.
//   - Who's running: District 90's filers from the Cook County Clerk's list
//     (./cook-clerk-filings.mjs); the Illinois State Board of Elections'
//     candidate files (as for Oak Park: ./oak-park-2027.mjs); and the
//     Wednesday Journal's reports of who filed once filing closed (ANNOUNCED
//     below), until the ballot is certified Jan 28, 2027.
//   - District 200 (OPRF High School) and Triton College: the same contests
//     as Oak Park's, so they're copied from that guide's data (build it first).
//   - Campaign money: the State Board's files, each committee's reports since
//     Jan 1, 2025.
//   - The village's precincts (the hero's map): Cook County GIS; while it can't
//     be read, and there's no map yet, the Census Bureau's village boundary.
// Usage: node scripts/river-forest-2027.mjs  (ISBE_DIR=<dir> to use files already
// downloaded).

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

const GUIDE = 'river-forest-2027';
const ROOT = new URL('..', import.meta.url);
const OUT = new URL(`src/data/${GUIDE}/`, ROOT);
/** Oak Park's data: its District 200 and Triton races are River Forest's too. */
const OAK_PARK = new URL('src/data/oak-park-2027/ballot.json', ROOT);
const SHARED = ['d200-board', 'triton-trustee'];
const UA = 'KnowYourBallot/1.0 (+https://github.com/frankies2727/govbot-know-your-ballot)';
const ELECTION = { name: 'Consolidated Election', date: '2027-04-06' };
const PRECINCTS = 'https://gis.cookcountyil.gov/traditional/rest/services/electionSrvcLite/MapServer/1';
const DISCLOSURE = 'https://www.elections.il.gov/CampaignDisclosure/CommitteeSearch.aspx';
const ON_FILE = 'Listed with the State Board';
const CLERK_STATUS = 'Filed with the County Clerk';
const ANNOUNCED_STATUS = 'Announced';
const readAt = new Date().toISOString();
const today = readAt.slice(0, 10);

const SRC = {
  village: { name: 'Village of River Forest: Board of Trustees', url: 'https://vrf.us/boards/board/1' },
  d90: { name: 'District 90 welcomes new board members (May 12, 2025)', url: 'https://www.district90.org/rms/news/1810676/district-90-welcomes-new-board-members' },
  library: { name: 'River Forest Public Library: Board of Trustees', url: 'https://www.riverforestlibrary.org/board' },
  park: { name: 'Park District of River Forest: Board of Park Commissioners', url: 'https://rfparks.com/board-of-park-commissioners' },
};

// The Wednesday Journal's reports once filing closed.
const VILLAGE_FILERS = 'https://www.oakpark.com/2026/11/24/seven-candidates-but-no-incumbents-vying-for-river-forest-village-board/';
const LIBRARY_FILERS = 'https://www.oakpark.com/2026/12/04/river-forest-public-library-board-of-trustees-president-scott-delano-trustee-becky-shaw-to-run-for-reelection-unopposed/';

/** Seat holders the news reports as not running again. */
const LEAVING = {
  'Kathleen “Katie” Brennan': { note: 'Not running again.', source: VILLAGE_FILERS },
  'Erika Bachner': { note: 'Not running again.', source: VILLAGE_FILERS },
  'Robert O’Connell': { note: 'Not running again.', source: VILLAGE_FILERS },
  'Lindsay McIntyre': { note: 'Not running again.', source: LIBRARY_FILERS },
};

/**
 * River Forest's own contests, in ballot order, with the seats up and who
 * holds them now (each body's own page). The Village President and Clerk are
 * up in 2029, River Forest Township in 2029.
 */
export const RACES = [
  { id: 'village-trustee', office: 'Village Trustee (3 seats)', section: 'city', voteFor: 3, now: SRC.village, holders: ['Kathleen “Katie” Brennan', 'Erika Bachner', 'Robert O’Connell'] },
  { id: 'd90-board', office: 'District 90 Board of Education (3 seats)', section: 'school', voteFor: 3, now: SRC.d90, holders: ['Joseph Cortese', 'Eric Isenberg', 'Kristine Mackey'] },
  { id: 'library-trustee', office: 'Library Trustee (3 seats)', section: 'council', voteFor: 3, now: SRC.library, holders: ['Scott Delano', 'Lindsay McIntyre', 'Becky Shaw'] },
  { id: 'park-commissioner', office: 'Park District Commissioner (3 seats)', section: 'council', voteFor: 3, now: SRC.park, holders: [] },
];
/** Where the shared races sit on River Forest's ballot. */
const SECTION = { 'd200-board': 'school', 'triton-trustee': 'education' };

/**
 * Reported as running, with no committee on the State Board's files yet; each
 * drops off once it lists them. `holder` names the seat holder they are when
 * the report spells the name differently ("Joe" Cortese).
 */
export const ANNOUNCED = [
  ...['Nathan Mellman', 'John Morrissey', 'Margaret E. “Margie” Cekander', 'Salvador L. Gamino', 'Kent Kramer', 'Thomas Lamm', 'Melinda Peterson']
    .map((name) => ({ race: 'village-trustee', name, source: VILLAGE_FILERS })),
  { race: 'library-trustee', name: 'Scott Delano', source: LIBRARY_FILERS },
  { race: 'library-trustee', name: 'Becky Shaw', source: LIBRARY_FILERS },
];

/**
 * The State Board's office on file -> one of River Forest's own races, or null.
 * Body and place must both match ("Trustee · Village · Oak Park" is the
 * neighbour's board); District 90 also needs the candidate's town.
 */
/** The Cook County Clerk's jurisdiction + term -> River Forest's own school board race, or null. */
export function clerkRace(jurisdiction) {
  return /^River Forest School District 90$/.test(jurisdiction) ? 'd90-board' : null;
}
/** District 90 filers whose filed name differs from the board's roster ("Joe" Cortese). */
const ALSO_KNOWN = { 'Joe Cortese': 'Joseph Cortese' };

export function raceFor(p, town) {
  const office = p.office.toLowerCase(), type = p.districtType.toLowerCase(), district = p.district.toLowerCase();
  if (type === 'village' && district === 'river forest' && office === 'trustee') return 'village-trustee';
  if (type === 'library' && /river forest/.test(district) && office === 'trustee') return 'library-trustee';
  if (type === 'park' && /river forest/.test(district)) return 'park-commissioner';
  if (type === 'school' && /\b90\b/.test(district) && /^river forest$/i.test(town.trim())) return 'd90-board';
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

  const races = RACES.map(({ id, office, section, voteFor }) => ({ id, office, section, area: null, voteFor, writeIn: false, numbered: false, candidates: [] }));
  const byId = new Map(races.map((r) => [r.id, r]));

  // Filed with the Cook County Clerk (District 90): ./cook-clerk-filings.mjs, from a saved copy of the Clerk's page.
  const clerk = clerkFilings(clerkRace);
  const holderOf = new Map();
  for (const f of clerk.filings) {
    if (/withdrawn|removed/i.test(f.status)) { console.log(`  Cook County Clerk: ${f.name} ${f.status.toLowerCase()}`); continue; }
    const c = { ballot: 0, name: f.name, party: '', filing: CLERK_STATUS, profile: clerk.source };
    if (ALSO_KNOWN[f.name]) holderOf.set(c, ALSO_KNOWN[f.name]);
    byId.get(f.race).candidates.push(c);
  }
  console.log(`Cook County Clerk: ${clerk.filings.length} District 90 filings (read ${clerk.read})`);

  // Who's running: the State Board's files, River Forest's own bodies only.
  const dir = await soft('ISBE files', isbeFiles, null);
  const towns = new Map();
  const where = (r) => { const hit = raceFor({ office: r.Office, districtType: r.DistrictType, district: r.District }, r.City); if (hit) towns.set(r.ID, r.City); return Boolean(hit); };
  const filed = dir ? await soft('ISBE candidates', () => candidatesOnFile(dir, { years: ['2027'], types: ['CE'], where }), null) : null;
  if (filed) {
    for (const p of filed) {
      const race = byId.get(raceFor(p, towns.get(p.id) ?? ''));
      const name = titleCase(`${p.first} ${p.last}`.replace(/\s+/g, ' ').trim());
      if (race.candidates.some((c) => sameName(c.name, name))) continue;
      race.candidates.push({ ballot: 0, name, party: '', filing: ON_FILE, ...(p.status === 'Inc' ? { incumbent: true } : {}) });
    }
    console.log(`ISBE: ${filed.length} River Forest candidates on file for Apr 2027`);
  } else if (prev) {
    for (const r of races) for (const c of prev.races.find((x) => x.id === r.id)?.candidates ?? []) {
      if (c.filing === ON_FILE && !r.candidates.some((x) => sameName(x.name, c.name))) r.candidates.push(c);
    }
  }
  // Reported in the news, not on file yet.
  for (const a of ANNOUNCED) {
    const race = byId.get(a.race);
    const on = race.candidates.find((c) => sameName(c.name, a.name) || (a.holder && sameName(c.name, a.holder)));
    if (on) { if (a.holder) holderOf.set(on, a.holder); continue; }
    const c = { ballot: 0, name: a.name, party: '', filing: ANNOUNCED_STATUS, profile: a.source };
    if (a.holder) holderOf.set(c, a.holder);
    race.candidates.push(c);
  }

  // Who holds each seat now, and whether they're on this race's list.
  for (const def of RACES) {
    const race = byId.get(def.id);
    race.incumbents = def.holders.map((name) => {
      const on = race.candidates.find((c) => sameName(c.name, name) || holderOf.get(c) === name);
      if (on) on.incumbent = true;
      const left = on ? null : LEAVING[name];
      return { name, ...(on ? { ballot: 0 } : {}), ...(left ? { note: left.note } : {}), source: left?.source ?? def.now, asOf: left ? '2026-11-24' : '2026-12-11' };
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
    for (const inc of r.incumbents ?? []) { const on = r.candidates.find((c) => c.incumbent && (sameName(c.name, inc.name) || holderOf.get(c) === inc.name)); if (on) inc.ballot = on.ballot; }
  }

  // Campaign money: each candidate's committee on file with the State Board.
  if (dir) {
    const m = await soft('ISBE money', () => addStateMoney(races, dir, { years: ['2027', '2025', '2023'], types: ['CE'], incumbency: false, where: (r) => Boolean(raceFor({ office: r.Office, districtType: r.DistrictType, district: r.District }, r.City)) }), null);
    if (m) console.log(`Money: ${m.matched} of ${m.total} candidates matched to a committee`);
    const d = await soft('ISBE donors', () => addDonors(races, dir), { withDonors: 0 });
    if (!d.withDonors && prev) for (const r of races) for (const c of r.candidates) { const p = prev.races.find((x) => x.id === r.id)?.candidates.find((x) => x.name === c.name); if (p?.donors) c.donors = p.donors; }
  }
  if (!dir && prev) for (const r of races) for (const c of r.candidates) { const p = prev.races.find((x) => x.id === r.id)?.candidates.find((x) => x.name === c.name); if (p?.money) c.money = p.money; }

  // District 200 and Triton: Oak Park's races, as that guide built them today.
  const op = await soft('Oak Park data', () => JSON.parse(readFileSync(OAK_PARK, 'utf8')), null);
  for (const id of SHARED) {
    const r = op?.races.find((x) => x.id === id) ?? prev?.races.find((x) => x.id === id);
    if (r) races.push({ ...r, section: SECTION[id] });
    else console.warn(`${id}: not in Oak Park's data or the last build`);
  }
  // …with Oak Park's briefs for them ("<race id>|<name>"), next to River Forest's own.
  const briefsAt = (g) => new URL(`src/data/${g}/briefs.json`, ROOT);
  const read = (u) => soft(`briefs ${u.pathname}`, () => JSON.parse(readFileSync(u, 'utf8')), {});
  const [own, opBriefs] = [await read(briefsAt(GUIDE)), await read(briefsAt('oak-park-2027'))];
  for (const [k, v] of Object.entries(opBriefs)) if (SHARED.includes(k.split('|')[0])) own[k] = v;
  writeFileSync(briefsAt(GUIDE), `${JSON.stringify(own)}\n`);
  races.sort((a, b) => ['city', 'school', 'council', 'education'].indexOf(a.section) - ['city', 'school', 'council', 'education'].indexOf(b.section));

  // The hero's map: the village's precincts. Every voter gets the same ballot.
  const precincts = await soft('precincts', () => readLayer(PRECINCTS, (a) => a.Precinct_Number, "Township_Name='RIVER FOREST'"), null);
  if (precincts) {
    if (precincts.length < 5) throw new Error(`only ${precincts.length} River Forest precincts`);
    writeFileSync(new URL('outline.json', OUT), `${JSON.stringify(outlineOf(precincts))}\n`);
    console.log(`Map: ${precincts.length} precincts`);
  } else if (!existsSync(new URL('outline.json', OUT))) {
    const place = await soft('Census boundary', () => censusPlace('River Forest village', '17'), null);
    if (place) { writeFileSync(new URL('outline.json', OUT), `${JSON.stringify(outlineOf(place))}\n`); console.log('Map: the Census boundary, until Cook County GIS answers'); }
  }

  const laws = await soft('govbot bills', () => recentBills('il'), prev?.laws ?? []);
  const all = races.reduce((n, r) => n + r.candidates.length, 0);
  const data = {
    election: ELECTION,
    sources: {
      candidates: { pages: { 'Illinois State Board of Elections': DISCLOSURE }, asOf: filed ? today : prev?.sources.candidates.asOf ?? today, checked: filed ? readAt : prev?.sources.candidates.checked },
      money: { url: DISCLOSURE, file: ISBE_BASE },
      proposals: {},
    },
    races,
    measures: [],
    laws,
  };
  writeFileSync(new URL('ballot.json', OUT), `${JSON.stringify(data)}\n`);
  console.log(`Wrote src/data/${GUIDE}/: ${races.length} races, ${all} candidates`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main().catch((e) => { console.error(e); process.exit(1); });
