// Words into sentences: names in tokens, the one door to a split half, and what was passed on (spec 4.1, 4.2, 11.6).
import type { Half, How, ResolvedStop, Seat, StopAnswer, TaleNode } from '../types';

export type Names = Record<Seat, string>;

/** `{a}` and `{b}` become names. One pass with a function, so a name with `$` or braces in it stays as it is. */
export const fill = (text: string, names: Names): string => text.replace(/\{([ab])\}/g, (_, seat: string) => names[seat as Seat]);

/**
 * The half of a split scene that belongs to this seat. The only place outside the book where a half is read: never call
 * it with the partner's seat to show text. A test keeps it that way.
 */
export const visibleHalf = (node: TaleNode, seat: Seat): Half | undefined => node.split?.[seat];

/** What somebody passed on, as words. Null when they told it out loud. */
export function passedOn(node: TaleNode, seat: Seat, answer: StopAnswer | null | undefined): string | null {
  if (!answer || answer.n !== node.id || !('s' in answer) || answer.s === 'told') return null;
  if (answer.s === 'say') return answer.text;
  return visibleHalf(node, seat)?.gists[answer.s] ?? null;
}

export const SAY_MAX = 140;

/** My own line, ready to seal; null when there is nothing in it. */
export function sayAnswer(n: string, text: string): StopAnswer | null {
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, SAY_MAX).trim();
  return clean ? { n, s: 'say', text: clean } : null;
}

/** Who holds the tide when this stop is voted on. It changes sides each time it is used. */
export function tideAt(first: Seat, stops: readonly Pick<ResolvedStop, 'slot' | 'how'>[], slot: number): Seat {
  const used = stops.filter((s) => s.slot < slot && s.how === 'tide').length;
  return used % 2 === 0 ? first : first === 'a' ? 'b' : 'a';
}

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
const TIMES = ['', 'once', 'twice'];

/** "In sync at 3 of 5 forks, one third way, and the tide stepped in once." Parts that are zero are left out. */
export function howYouGotHere(stops: readonly { how?: How }[]): string {
  const hows = stops.flatMap((s) => (s.how ? [s.how] : []));
  const count = (how: How): number => hows.filter((h) => h === how).length;
  const parts: string[] = [];
  if (count('sync')) parts.push(`in sync at ${count('sync')} of ${hows.length} forks`);
  if (count('compromise')) parts.push(`${WORDS[count('compromise')]} third ${count('compromise') === 1 ? 'way' : 'ways'}`);
  if (count('tide')) parts.push(`the tide stepped in ${TIMES[count('tide')] ?? `${WORDS[count('tide')]} times`}`);
  if (count('easy')) parts.push(`${WORDS[count('easy')]} easy ${count('easy') === 1 ? 'nod' : 'nods'}`);
  if (count('drift')) parts.push(`${WORDS[count('drift')]} pure drift`);
  if (!parts.length) return '';
  const last = parts.pop() as string;
  const line = parts.length > 1 ? `${parts.join(', ')}, and ${last}` : parts.length ? `${parts[0]}, and ${last}` : last;
  return `${line.charAt(0).toUpperCase()}${line.slice(1)}.`;
}
