// node --test: the Denver, Jacksonville and Oak Park 2027 builds' parsing
// (scripts/denver-2027.mjs, scripts/jacksonville-2027.mjs, scripts/oak-park-2027.mjs).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allRaces as denverRaces, candidatesFrom, cleanName, raceFor } from './denver-2027.mjs';
import { allRaces as jaxRaces, councilMembers, declared } from './jacksonville-2027.mjs';
import { sameName } from './wiki.mjs';

test('Denver: SearchLight offices map to the ballot’s races', () => {
  assert.equal(raceFor('Mayor').id, 'mayor');
  assert.equal(raceFor('City Council At-Large Seat B').id, 'at-large-b');
  assert.deepEqual(raceFor('City Council', '7').area, { type: 'council', id: '7' });
  assert.equal(raceFor('City Council', null), null);
  assert.equal(raceFor('City Council At-Large'), null); // the old two-seat office, gone from 2027
  assert.equal(denverRaces().length, 16);
});

test('Denver: names tidied as registered, and matched to the officeholders’ spelling', () => {
  assert.equal(cleanName('Jacob Luria Jacob Luria'), 'Jacob Luria');
  assert.equal(cleanName('Quincy  shannon'), 'Quincy Shannon');
  assert.equal(cleanName('Paul D. López'), 'Paul D. López');
  assert.equal(cleanName('William Fenton II'), 'William Fenton II');
  assert.ok(sameName('Serena Gonzales Gutierrez', 'Serena Gonzales-Gutierrez'));
  assert.ok(sameName('Amanda P. Sandoval', 'Amanda Sandoval'));
  assert.ok(!sameName('Scott Gilmore', 'Stacie Gilmore'));
});

test('Denver: someone registered for two offices counts for the later one', () => {
  const { rows, moved } = candidatesFrom([
    { fullName: 'Shontel Lewis', officeSought: 'City Council', district: '8', committeeId: 709, filerId: 648 },
    { fullName: 'Shontel Lewis', officeSought: 'Mayor', district: null, committeeId: 791, filerId: 1313 },
    { fullName: 'Evelyn Barnes', officeSought: 'City Council', district: '8', committeeId: 817, filerId: 1337 },
    { fullName: 'Someone', officeSought: 'Treasurer', district: null, committeeId: 900, filerId: 1 },
  ]);
  assert.deepEqual(rows.map((r) => [r.name, r.officeSought]), [['Shontel Lewis', 'Mayor'], ['Evelyn Barnes', 'City Council']]);
  assert.equal(moved.length, 1);
});

test('Jacksonville: every seat, and the article’s declared candidates with party', () => {
  const races = jaxRaces();
  assert.equal(races.length, 24);
  assert.equal(races.filter((r) => r.area?.type === 'council').length, 14);
  const text = `==Primary election==
===Candidates===
====Declared====
*Harry Daniel Long III ''(Republican)''<ref name="a">{{cite web|title=x}}</ref>
*[[Donna Deegan]], incumbent mayor ''(Democrat)''<ref name="b"/>
*[[Wyman Duggan]], speaker pro tempore of the [[Florida House of Representatives]] ''(Republican)''
*Eric DuPree ''(Write-in)''
*Brian Griffin ''(NPA Write-in)''

====Publicly expressed interest====
*Rory Diamond ''(Republican)''`;
  assert.deepEqual(declared(text), [
    { name: 'Harry Daniel Long III', party: 'Republican', writeIn: false },
    { name: 'Donna Deegan', party: 'Democratic', writeIn: false },
    { name: 'Wyman Duggan', party: 'Republican', writeIn: false },
    { name: 'Eric DuPree', party: '', writeIn: true },
    { name: 'Brian Griffin', party: 'No Party Affiliation', writeIn: true },
  ]);
});

test('Jacksonville: the council page’s members by seat', () => {
  const html = '<a href="/city-council/city-council-members/al2">Ron Salem</a><a href="/city-council/city-council-members/al2">Ronald B. Salem</a><a href="/city-council/city-council-members/al2/bio">Bio</a><a href="/city-council/city-council-members/d08">Reggie Gaffney, Jr.</a>';
  assert.deepEqual([...councilMembers(html)], [['al2', 'Ron Salem'], ['d08', 'Reggie Gaffney, Jr.']]);
});

test('Oak Park: State Board offices map to the village’s races, and only Oak Park’s', async () => {
  const { raceFor: opRace, RACES } = await import('./oak-park-2027.mjs');
  const p = (office, districtType, district) => ({ office, districtType, district });
  assert.equal(opRace(p('Trustee', 'Village', 'Oak Park'), 'Oak Park'), 'village-trustee');
  assert.equal(opRace(p('Trustee', 'Village', 'River Forest'), 'River Forest'), null); // the neighbour's board
  assert.equal(opRace(p('Trustee', 'Library', 'Oak Park'), 'Oak Park'), 'library-trustee');
  assert.equal(opRace(p('Commissioner', 'Park', 'Oak Park'), 'Oak Park'), 'park-commissioner');
  assert.equal(opRace(p('Trustee', 'Comm College', 'Triton or 504'), 'Maywood'), 'triton-trustee');
  assert.equal(opRace(p('Member', 'School', '200'), 'River Forest'), 'd200-board'); // shared with River Forest
  assert.equal(opRace(p('Member', 'School', '200'), 'Woodstock'), null); // Woodstock’s District 200, not OPRF’s
  assert.equal(opRace(p('Member', 'School', 'CUSD 200'), 'Oak Park'), null);
  assert.equal(opRace(p('Member', 'School', '97'), 'Oak Park'), 'd97'); // term unknown until certified
  assert.equal(RACES.length, 7);
});

test('River Forest: State Board offices map to the village’s own races, and only River Forest’s', async () => {
  const { raceFor: rfRace, RACES, ANNOUNCED } = await import('./river-forest-2027.mjs');
  const p = (office, districtType, district) => ({ office, districtType, district });
  assert.equal(rfRace(p('Trustee', 'Village', 'River Forest'), 'River Forest'), 'village-trustee');
  assert.equal(rfRace(p('Trustee', 'Village', 'Oak Park'), 'Oak Park'), null); // the neighbour's board
  assert.equal(rfRace(p('Trustee', 'Library', 'River Forest'), 'River Forest'), 'library-trustee');
  assert.equal(rfRace(p('Commissioner', 'Park', 'River Forest'), 'River Forest'), 'park-commissioner');
  assert.equal(rfRace(p('Member', 'School', '90'), 'River Forest'), 'd90-board');
  assert.equal(rfRace(p('Member', 'School', '90'), 'Bolingbrook'), null); // another District 90
  assert.equal(rfRace(p('Member', 'School', '200'), 'River Forest'), null); // District 200 comes from Oak Park's data
  assert.equal(RACES.length, 4);
  assert.ok(ANNOUNCED.every((a) => RACES.some((r) => r.id === a.race)));
});

test('Berwyn: the Clerk’s districts and the State Board’s offices map to Berwyn’s races only', async () => {
  const { clerkRace, raceFor, RACES } = await import('./berwyn-2027.mjs');
  assert.equal(clerkRace('Berwyn North School District 98', '4'), 'd98-board');
  assert.equal(clerkRace('Berwyn South School District 100', '4'), 'd100-board');
  assert.equal(clerkRace('J. Sterling Morton High School District 201', '4'), 'd201-board');
  assert.equal(clerkRace('J. Sterling Morton High School District 201', '2'), 'd201-board-2-year');
  assert.equal(clerkRace('Morton Grove School District 70', '4'), null); // not "Morton" anything
  const p = (office, districtType, district) => ({ office, districtType, district });
  assert.equal(raceFor(p('Trustee', 'Comm College', 'Morton 527')), 'morton-trustee');
  assert.equal(raceFor(p('Commissioner', 'Park', 'North Berwyn')), 'north-park-commissioner');
  assert.equal(raceFor(p('Commissioner', 'Park', 'Berwyn')), 'park-commissioner');
  assert.equal(raceFor(p('Trustee', 'Comm College', 'Triton or 504')), null);
  assert.deepEqual(RACES.filter((r) => r.area).map((r) => r.area.id), ['98', '100']);
});
