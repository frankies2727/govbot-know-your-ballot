// The home page's search over every guide: each race, candidate, seat holder
// who isn't running, judge up for retention and ballot question, by name.
// Written at build time to dist/kyb-search.json, which src/HomeSearch.tsx
// fetches only once someone starts a search, so the home page itself stays
// light. Compact rows (about 3,500 of them); the page builds the links.
//
//   g: [guide id, "Chicago · Feb 23, 2027", election date]
//   r: [guide index, contest id, title, kind]   kind 0 race, 1 judge's retention, 2 ballot question
//   c: [contest index, name, party, holder?]    holder 1 = holds the seat, not on this ballot

import { readFileSync } from 'node:fs';
import { GUIDE_PATHS, type GuideId } from '../../src/hosts';
import type { Race } from '../../src/types';

export interface SearchIndex { g: [string, string, string][]; r: [number, string, string, number][]; c: (string | number)[][] }

// The guides whose page opens a judge's retention from #race=<id> (Illinois's does; the others open races and questions).
const RETENTION_LINKS = new Set<GuideId>(['illinois']);
const NAMES: Partial<Record<GuideId, string>> = {
  illinois: 'Illinois', michigan: 'Michigan', minnesota: 'Minnesota', wisconsin: 'Wisconsin',
  'chicago-2027': 'Chicago', 'jacksonville-2027': 'Jacksonville', 'denver-2027': 'Denver', 'oak-park-2027': 'Oak Park', 'wisconsin-2027': 'Wisconsin spring',
};
const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const party = (c: { party?: string }) => (c.party && !/^(no party|nonpartisan|unaffiliated)$/i.test(c.party) ? c.party : '');
const office = (r: Race) => r.office.replace(/\s*\(\d+ seats?\)\s*$/i, '');

interface Ballot { election: { date: string }; races: Race[]; retentions?: { id: string; judge: string; court: string }[]; measures?: { id: string; title: string }[] }

export function searchIndex(): SearchIndex {
  const out: SearchIndex = { g: [], r: [], c: [] };
  for (const id of Object.keys(GUIDE_PATHS) as GuideId[]) {
    let b: Ballot;
    try { b = JSON.parse(readFileSync(`src/data/${id}/ballot.json`, 'utf8')); } catch { continue; }
    const gi = out.g.push([id, `${NAMES[id] ?? id} · ${day(b.election.date)}`, b.election.date]) - 1;
    for (const r of b.races) {
      const ri = out.r.push([gi, r.id, office(r), 0]) - 1;
      for (const c of r.candidates) out.c.push([ri, c.name, party(c)]);
      for (const h of r.incumbents ?? []) if (h.ballot === undefined && h.name) out.c.push([ri, h.name, party(h), 1]);
    }
    if (RETENTION_LINKS.has(id)) for (const x of b.retentions ?? []) out.r.push([gi, x.id, `Retain ${x.judge}? (${x.court})`, 1]);
    for (const m of b.measures ?? []) out.r.push([gi, m.id, m.title, 2]);
  }
  return out;
}
