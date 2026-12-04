// Offline check of the Cook County Clerk filing-page reader (pdftotext -layout text,
// with the page's left menu sharing lines with the records, as saved from a browser).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseFilings, raceOf } from './cook-clerk-filings.mjs';

const PAGE = `
  board)
                                 School District 62
  Candidate Statement Tool       Office: Board Member
Jurisdiction: J. Sterling Morton High School District
201
Office: Board Member
Term: 4
Candidate: Luz Chavez
Party: NON
Address: 1 Example Ave.
         Berwyn IL 60402
Filing Date: 2026/11/16
             08:00 AM
Status: Challenged

  elected-officials/electoral-   Jurisdiction: Oak Park School District 97
                                 Office: Board Member
(/elections/previous-            Term: 2
                                 Candidate: Gavin Kearney
Results and Election Data        Party: NON
                                 Address: 2 Example St.
                                 Filing Date: 2026/11/20
                                 Status:
`;

test('reads each record, wrapped names and menu-shared lines included, never the address', () => {
  const recs = parseFilings(PAGE);
  assert.deepEqual(recs, [
    { jurisdiction: 'J. Sterling Morton High School District 201', term: '4', name: 'Luz Chavez', filed: '2026-11-16', status: 'Challenged' },
    { jurisdiction: 'Oak Park School District 97', term: '2', name: 'Gavin Kearney', filed: '2026-11-20', status: '' },
  ]);
  assert.ok(!JSON.stringify(recs).includes('Example'));
});

test('maps only Oak Park’s school boards, by term', () => {
  assert.equal(raceOf('Oak Park School District 97', '2'), 'd97-board-2-year');
  assert.equal(raceOf('Oak Park School District 97', '4'), 'd97-board');
  assert.equal(raceOf('Oak Park and River Forest High School District 200', '4'), 'd200-board');
  assert.equal(raceOf('River Forest School District 90', '4'), null);
});
