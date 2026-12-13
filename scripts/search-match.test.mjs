// The site search's matcher (src/lib/match.ts): node --test scripts/search-match.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compile, distance, fold, markRanges, match, oneOff, prepare, rank, suggest, vocabulary } from '../src/lib/match.ts';

const finds = (q, title, rest = '') => match(compile(q), prepare(title, rest)) !== null;
const tier = (q, title, rest = '') => match(compile(q), prepare(title, rest))?.tier ?? 0;

test('folds case, accents, U.S. and apostrophes', () => {
  assert.equal(fold('José RAMÍREZ'), 'jose ramirez');
  assert.equal(fold('U.S. Representative'), 'us representative');
  assert.equal(fold('O’Malley'), 'omalley');
  assert.ok(finds('jose ramirez', 'José Ramírez'));
  assert.ok(finds('omalley', "Judge (Vacancy of O'Malley)"));
});

test('any word order, every word must match', () => {
  assert.ok(finds('johnson brandon', 'Brandon Johnson'));
  assert.ok(finds('ford 7th', 'U.S. Representative, 7th District', 'La Shawn Ford'));
  assert.ok(!finds('ford 8th', 'U.S. Representative, 7th District', 'La Shawn Ford'));
});

test('a word can start a word, but a number is a whole number', () => {
  assert.ok(finds('alder', 'Alderperson, 5th Ward'));
  assert.ok(finds('ward 5', 'Alderperson, 5th Ward'));
  assert.ok(!finds('ward 5', 'Alderperson, 50th Ward'));
  assert.ok(finds('25th', 'Alderperson, 25th Ward'));
});

test('one letter off, only for words of five or more letters', () => {
  assert.ok(finds('pritzkr', 'JB Pritzker'));
  assert.ok(finds('johnosn', 'Brandon Johnson'));
  assert.ok(finds('mayr', 'Mayor') === false);
  assert.ok(!finds('pritzk3rr', 'JB Pritzker'));
  assert.ok(oneOff('kelly', 'kelley') && oneOff('kelly', 'kelyl') && !oneOff('kelly', 'kellyxx'));
});

test('synonyms, single words and phrases', () => {
  assert.ok(finds('alderman 25th ward', 'Alderperson, 25th Ward'));
  assert.ok(finds('school board', 'Member of the Chicago Board of Education, Subdistrict 1A'));
  assert.ok(finds('judge', 'Justice of the Supreme Court'));
  assert.ok(finds('congress 7', 'U.S. Representative, 7th District'));
  assert.ok(finds('referendum', 'Proposal 1', 'ballot question'));
});

test('quoted phrases match those words in that order', () => {
  assert.ok(finds('"board of review"', 'Board of Review, 2nd District'));
  assert.ok(!finds('"review board"', 'Board of Review, 2nd District'));
});

test('ranks the whole title, then every word in the title, then a start of a word, then a typo', () => {
  assert.equal(tier('mayor', 'Mayor'), 5);
  assert.equal(tier('city clerk', 'City Clerk of Chicago'), 4);
  assert.equal(tier('kelly mayor', 'John Kelly', 'Mayor Chicago'), 3);
  assert.equal(tier('alder', 'Alderperson, 5th Ward'), 4, 'a synonym is a whole word');
  assert.equal(tier('treas', 'City Treasurer'), 2);
  assert.equal(tier('johnsen', 'Brandon Johnson'), 1);
  const items = [{ t: 'Brandon Johnsen', past: 0 }, { t: 'Mayor pro tem', past: 0 }, { t: 'Mayor', past: 1 }, { t: 'Mayor', past: 0 }];
  const got = rank(items, compile('mayor'), (x) => prepare(x.t), (x) => (x.past ? 0 : 1)).map((r) => `${r.item.t}${r.item.past ? ' (past)' : ''}`);
  assert.deepEqual(got, ['Mayor', 'Mayor (past)', 'Mayor pro tem']);
});

test('marks the matched words, and only the typed start of a longer one', () => {
  const q = compile('treas 5');
  const text = 'Treasurer, 5th Ward';
  assert.deepEqual(markRanges(text, q).map(([s, e]) => text.slice(s, e)), ['Treas', '5th']);
  const a = compile('alderman');
  assert.deepEqual(markRanges('Alderperson, 5th Ward', a).map(([s, e]) => 'Alderperson, 5th Ward'.slice(s, e)), ['Alderperson']);
  const t = compile('pritzkr');
  const m = match(t, prepare('JB Pritzker'));
  assert.deepEqual(markRanges('JB Pritzker', t, m.typos).map(([s, e]) => 'JB Pritzker'.slice(s, e)), ['Pritzker']);
});

test('did you mean', () => {
  const v = vocabulary([prepare('Brandon Johnson'), prepare('Alderperson, 5th Ward'), prepare('Justice of the Supreme Court')]);
  assert.equal(suggest('brnadn johnsn', v), 'brandon johnson');
  // The closest words may find nothing together; the first combination that does wins.
  const v2 = vocabulary([prepare('Brandon Johnson'), prepare('Pat Jensen')]);
  const finds2 = (s) => [prepare('Brandon Johnson'), prepare('Pat Jensen')].some((p) => match(compile(s), p));
  assert.equal(suggest('brnadon jonsen', v2, finds2), 'brandon johnson');
  assert.equal(suggest('supreme', v), null);
  assert.equal(suggest('zzzzzzzz', v), null);
  assert.equal(distance('kitten', 'sitting'), 3);
  // Every word is corrected, and only a suggestion whose words all really match (no typo) is offered:
  // "johnsen" is one letter from Ann Johnsen, but only "brandon johnson" finds a person.
  const people = [prepare('Brandon Johnson'), prepare('Ann Johnsen'), prepare('Pat Jensen')];
  const strict = (s) => people.some((p) => (match(compile(s), p)?.tier ?? 0) >= 2);
  assert.equal(suggest('brnadon jonsen', vocabulary(people), strict), 'brandon johnson');
  assert.equal(suggest('brnadon zzzzzz', vocabulary(people), strict), null);
});
