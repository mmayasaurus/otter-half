// Which of the written lines a result gets: fixed by the match's own seed, so both phones and a re-render agree.
import { MY_WIN, PEBBLE_SAYS, RALLY_BEST, RALLY_LINES, THEIR_WIN, inWords } from '../content/copy';

const at = <T,>(list: readonly T[], seed: number): T => list[Math.abs(Math.floor(seed)) % list.length];

export function versusHeadline(o: { mine: boolean; name: string; score: readonly [number, number]; seed: number }): string {
  const set = Math.abs(o.score[0] - o.score[1]) <= 2 ? 'close' : 'clear';
  return o.mine ? at(MY_WIN[set], o.seed) : at(THEIR_WIN[set], o.seed)(o.name);
}
export const rallyHeadline = (n: number, record: boolean, seed: number): string => (record ? RALLY_BEST : at(RALLY_LINES, seed)(inWords(n)));
export const pebbleSays = (seed: number): string => at(PEBBLE_SAYS, seed);

/** A run shorter than this is nobody's proud record, even when it is the first. */
export const RECORD_FROM = 5;
export const isRecord = (n: number, best: number | undefined): boolean => n >= RECORD_FROM && n > (best ?? 0);
