// Which kind line a reveal reads (spec 6.2). Pure.
import { LINES, type LineSet } from '../content/lines';
import type { TideBand } from './pairScore';
import { seedFrom } from './seed';

export type { LineSet };

export interface LineFacts {
  /** The two results cannot be compared: different rules versions, or different pools. */
  mixed: boolean;
  /** Both dipped, but not both on the day itself. */
  late: boolean;
  /** Of the two, my result was the later one. */
  iWasLater: boolean;
  /** Equal scores. */
  level: boolean;
  /** How far apart the two dips are on the 20..100 scale, counted past its ends too. */
  gap?: number;
  /** The band of the pair score; undefined when the day has none. */
  band?: TideBand;
}

const CLOSE = 3;

export function lineSetFor(f: LineFacts): LineSet {
  if (f.mixed) return 'mixed';
  if (!f.band) return 'unrated';
  if (f.late) return f.iWasLater ? 'late-me' : 'late';
  if (f.level) return 'dead-heat';
  if (f.gap !== undefined && f.gap <= CLOSE) return 'close';
  return f.band;
}

/** Fills `{me}`, `{partner}` and `{game}`. */
export function fillLine(line: string, names: { me: string; partner: string; game: string }): string {
  return line.replace(/\{(me|partner|game)\}/g, (_, key: 'me' | 'partner' | 'game') => names[key]);
}

/** The same day always reads the same line of a set, on both phones. */
export function dipLine(set: LineSet, raftDay: string, names: { me: string; partner: string; game: string }): string {
  const lines = LINES[set];
  return fillLine(lines[seedFrom('dip-line', raftDay) % lines.length]!, names);
}
