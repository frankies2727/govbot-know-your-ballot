import { GUIDE_ELECTION_DAY } from './hosts';
import { daysUntil } from './store';
import type { Race } from './types';

/**
 * What's at stake in a race, from the seat's current holder(s) as the data
 * records them: an open seat in the source's own words, or the incumbent(s)
 * running to keep it. With no holder on record, a candidate the list marks
 * as the incumbent is running to keep the seat. Empty when nothing is known.
 * Once the election is over (`held`) it says what was at stake: "ran to keep
 * the seat", "wasn't on the ballot".
 */
export function stakes(race: Race, electionDate = GUIDE_ELECTION_DAY, listFinal = true): string {
  const held = daysUntil(electionDate) < 0;
  // While the candidate list can still change, an absent holder may yet file: say so, and call no seat open.
  const final = listFinal || held;
  const keep = (n: number) => (held ? (n > 1 ? 'ran to keep their seats.' : 'ran to keep the seat.') : n > 1 ? 'are running to keep their seats.' : 'is running to keep the seat.');
  // Nobody has filed yet: nothing to say about who's running.
  if (!race.candidates.length) return '';
  const inc = race.incumbents ?? [];
  const away = inc.filter((i) => i.ballot == null);
  const leaving = away.filter((i) => i.note);
  const said = (i: { name: string; note?: string }) => {
    const surname = i.name.split(' & ')[0].trim().split(/\s+/).pop() ?? '';
    // A headline quoted as the reason has no full stop of its own.
    const s = i.note!.replace(/([^.!?”"’])$/, '$1.');
    return surname && s.includes(surname) ? s : `${i.name}: ${s}`;
  };
  // Several seats, some holders with a reason of their own (running for another seat): name each.
  if (leaving.length && away.length > 1) {
    const plain = away.filter((i) => !i.note);
    const running = inc.filter((i) => i.ballot != null);
    const list = (xs: { name: string }[]) => xs.map((i) => i.name).join(', ').replace(/, ([^,]*)$/, ' and $1');
    const plural = (n: number) => (n > 1 ? (held ? 'weren’t' : 'aren’t') : held ? 'wasn’t' : 'isn’t');
    return [
      running.length ? `${list(running)} ${keep(running.length)}` : final ? 'Open seats.' : '',
      plain.length ? `${list(plain)} ${plural(plain.length)} ${final ? 'on the ballot' : 'on the candidate list yet'}.` : '',
      // Holders with the same reason share one sentence.
      ...[...new Set(leaving.map((i) => i.note))].map((note) => said({ name: list(leaving.filter((i) => i.note === note)), note })),
    ].filter(Boolean).join(' ');
  }
  // The note names the person only sometimes ("Durbin announced…" vs "Lost the party's nomination…").
  if (leaving.length) return `${final ? 'Open seat. ' : ''}${said(leaving[0])}`;
  const running = inc.filter((i) => i.ballot != null);
  // A council of several seats: who is running to stay, and who isn't on the ballot.
  const absent = away.length ? ` ${away.map((i) => i.name).join(' and ')} ${away.length > 1 ? (held ? 'weren’t' : 'aren’t') : held ? 'wasn’t' : 'isn’t'} ${final ? 'on the ballot' : 'on the candidate list yet'}.` : '';
  if (running.length) return `${running.map((i) => i.name).join(' and ')} ${keep(running.length)}${absent}`;
  // The candidate list marks the incumbent (the roster may spell them differently: "Patty" / "Patricia").
  const marked = race.candidates.filter((c) => c.incumbent);
  if (marked.length) return `${marked.map((c) => c.name).join(' and ')} ${keep(marked.length)}`;
  // The holder isn't on this ballot and the source gave no reason.
  const gone = inc.filter((i) => i.ballot == null);
  if (gone.length) return final
    ? `Open seat. ${gone.map((i) => i.name).join(' and ')} ${gone.length > 1 ? (held ? 'weren’t' : 'aren’t') : held ? 'wasn’t' : 'isn’t'} on the ballot for this seat.`
    : `${gone.map((i) => i.name).join(' and ')} ${gone.length > 1 ? 'aren’t' : 'isn’t'} on the candidate list for this seat yet. The list isn’t final.`;
  return '';
}
