// Offline check of the Cook County Clerk filing-page reader (pdftotext -layout text,
// with the page's left menu sharing lines with the records, as saved from a browser).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseFilings, parseTable } from './cook-clerk-filings.mjs';
import { clerkRace as raceOf } from './oak-park-2027.mjs';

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

// The wide (table) printout, as `pdftotext -bbox` gives it: the header's words, then a row whose
// name breaks mid-word and whose filing date wraps; a row a page break cut; the site's footer.
const W = (x, y, t) => `<word xMin="${x}" yMin="${y}" xMax="${x + 40}" yMax="${y + 18}">${t}</word>`;
const HEAD = ['JURIS', 'OFFIC', 'TERM', 'CAND', 'PART', 'ADDR', 'FILIN'].map((t, i) => W(253 + 75 * i, 157, t)).join('');
const BBOX = `<page width="792" height="612">${HEAD}
${W(253, 224, 'Berwyn')}${W(253, 238, 'North')}${W(253, 252, 'School')}${W(253, 266, 'District')}${W(253, 280, '98')}
${W(328, 238, 'Board')}${W(328, 252, 'Member')}${W(403, 245, '4')}${W(478, 238, 'Melissa')}${W(478, 252, 'Mouritse')}${W(478, 266, 'n')}
${W(553, 245, 'NON')}${W(628, 231, '1')}${W(628, 245, 'Example')}${W(703, 224, '2026/11/1')}${W(703, 238, '6')}${W(703, 252, '08:00')}${W(703, 266, 'AM')}
${W(253, 560, 'Cicero')}${W(253, 574, 'School')}</page><page width="792" height="612">
${W(253, 20, 'District')}${W(253, 34, '99')}${W(328, 20, 'Board')}${W(403, 20, '4')}${W(478, 20, 'Derek')}${W(478, 34, 'Dominick')}${W(553, 20, 'NON')}${W(703, 20, '2026/11/16')}
${W(266, 434, "CLERK'S")}${W(435, 434, 'ABOUT')}${W(710, 434, 'LINKS')}${W(405, 465, '(/contact-us)')}</page>`;

test('reads the table printout: broken words joined, cut rows mended, no address, no footer', () => {
  assert.deepEqual(parseTable(BBOX), [
    { jurisdiction: 'Berwyn North School District 98', term: '4', name: 'Melissa Mouritsen', filed: '2026-11-16', status: '' },
    { jurisdiction: 'Cicero School District 99', term: '4', name: 'Derek Dominick', filed: '2026-11-16', status: '' },
  ]);
  assert.ok(!JSON.stringify(parseTable(BBOX)).includes('Example'));
});

test('two copies of the page make one list: each filing once, a date from whichever copy has it', async () => {
  const { mergeCopies } = await import('./cook-clerk-filings.mjs');
  const a = [{ jurisdiction: 'Cicero School District 99', term: '4', name: 'Derek Dominick', filed: '2026-11-16', status: '' }];
  const b = [{ jurisdiction: 'Cicero School District 99', term: '4', name: 'Derek  Dominick', filed: '', status: '' },
    { jurisdiction: 'Cicero School District 99', term: '4', name: 'Martha Patricia Garcia', filed: '', status: '' }];
  assert.deepEqual(mergeCopies([b, a]).map((f) => [f.name, f.filed]), [['Derek  Dominick', '2026-11-16'], ['Martha Patricia Garcia', '']]);
});

test('reads the page copied as text: every filing, its status, never the address', async () => {
  const { parseText } = await import('./cook-clerk-filings.mjs');
  const TEXT = `Election Date:\n\nApril 06, 2027\nFilter by Status:\n\nAll\n587 Total
J. Sterling Morton High School District 201\nBoard Member\n4\nLuz Chavez\nNON\n1 Example Ave.\nBerwyn, IL 60402\n2026/11/16\n08:00 AM\nChallenged
Cicero School District 99\nBoard Member\n4\nDerek Dominick\nNON\n2 Example St.\nCicero, IL 60804\n2026/11/16\n08:00 AM
J. Sterling Morton High School District 201\nBoard Member\n2\nRosa Raygoza-Fernandez\nNON\n3 Example Ave.\nBerwyn, IL 60402\n2026/11/23\n04:30 PM\nChallenged\n`;
  const recs = parseText(TEXT);
  assert.deepEqual(recs, [
    { jurisdiction: 'J. Sterling Morton High School District 201', term: '4', name: 'Luz Chavez', filed: '2026-11-16', status: 'Challenged' },
    { jurisdiction: 'Cicero School District 99', term: '4', name: 'Derek Dominick', filed: '2026-11-16', status: '' },
    { jurisdiction: 'J. Sterling Morton High School District 201', term: '2', name: 'Rosa Raygoza-Fernandez', filed: '2026-11-23', status: 'Challenged' },
  ]);
  assert.ok(!JSON.stringify(recs).includes('Example'));
});
