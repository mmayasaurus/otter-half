// The shared totals (spec 5.3, 7.3, 7.4): counted once per session, whichever phone gets there first. Pure.
import type { BatchOp } from '@/core/sdk';
import type { MemberId } from '@/kits/party-play-kit';
import { COUNTED, TALLIES, TALLIES_ID } from '../config';
import { playedCount, showsStars, valueOf } from './score';
import type { Stars, Summary, Tallies } from './types';

export const NO_TALLIES: Tallies = {
  runs: 0, lines: 0, points: 0, onBuoy: 0, bestBuoy: 0, rounds: 0, seeds: 0, echoes: 0, triples: 0, bestEcho: 0,
};

export const bestSoFar = (s: Summary, t: Tallies): number => (s.kind === 'buoy' ? t.bestBuoy : t.bestEcho);
export const isBest = (s: Summary, t: Tallies): boolean => s.full && valueOf(s) > bestSoFar(s, t);
export const counts = (s: Summary): boolean => playedCount(s) > 0;

export function tallyOps(s: Summary, sessionId: string, me: MemberId, at: number, best: boolean): BatchOp[] {
  const inc = (field: keyof Tallies, by: number): BatchOp => ({ op: 'inc', coll: TALLIES, id: TALLIES_ID, field, by });
  const guard: BatchOp = { op: 'set', coll: COUNTED, id: sessionId, data: { at, by: me, best }, opts: { ifRev: 0 } };
  const top = (patch: Partial<Tallies>): BatchOp[] => (s.full && best ? [{ op: 'merge', coll: TALLIES, id: TALLIES_ID, patch }] : []);
  return s.kind === 'buoy'
    ? [guard, inc('runs', 1), inc('lines', s.scored), inc('points', s.points), inc('onBuoy', s.onBuoy), ...top({ bestBuoy: s.points })]
    : [guard, inc('rounds', 1), inc('seeds', s.answered), inc('echoes', s.echoes), inc('triples', s.triples), ...top({ bestEcho: s.echoes })];
}

const many = (n: number, one: string, more = `${one}s`): string => `${n} ${n === 1 ? one : more}`;

export function totalLines(t: Tallies): string[] {
  const out: string[] = [];
  if (t.runs > 0) {
    out.push([many(t.runs, 'run'), `${many(t.points, 'point')} over ${many(t.lines, 'line')}`, `${t.onBuoy} right on the buoy`,
      ...(t.bestBuoy > 0 ? [`best ${t.bestBuoy} of 24`] : [])].join(' · '));
  }
  if (t.rounds > 0) {
    out.push([many(t.rounds, 'Echo round'), `${many(t.echoes, 'echo', 'echoes')} over ${many(t.seeds, 'seed')}`, many(t.triples, 'triple'),
      ...(t.bestEcho > 0 ? [`best ${t.bestEcho} of 15`] : [])].join(' · '));
  }
  return out;
}

/** The one line for the shared feed, or null: most sessions are nobody's news. Never a clue, never a word. */
export function feedText(s: Summary, best: boolean, before: number): string | null {
  if (!s.full) return null;
  if (s.kind === 'buoy') {
    if (s.stars === 3) return `landed three stars in Same Wave: ${s.points} of ${s.of}`;
    return best && before > 0 ? `set a new best in Same Wave: ${s.points} of ${s.of}` : null;
  }
  if (s.stars === 3) return `heard ${s.echoes} echoes out of ${s.of} in Echo`;
  return best && before > 0 ? `set a new best in Echo: ${s.echoes} of ${s.of}` : null;
}

export function handoffLine(s: Summary): string {
  return s.kind === 'buoy' ? `${s.points} of ${s.of} on the same wave in Buoy` : `${many(s.echoes, 'echo', 'echoes')} out of ${s.of} in Echo`;
}

const STAR_WORDS: Record<Stars, string> = { 0: '', 1: 'one star', 2: 'two stars', 3: 'three stars' };

/** "Buoy · 17 of 24 · two stars" */
export function historyTitle(s: Summary): string {
  const stars = showsStars(s) ? STAR_WORDS[s.stars] : '';
  return [s.kind === 'buoy' ? 'Buoy' : 'Echo', `${valueOf(s)} of ${s.of}`, ...(stars ? [stars] : [])].join(' · ');
}

export function summaryTitle(s: Summary): string {
  if (playedCount(s) === 0) return s.kind === 'buoy' ? 'Every line drifted by.' : 'Every seed drifted by.';
  return s.kind === 'buoy' ? `${s.points} of ${s.of} on the same wave.` : `${many(s.echoes, 'echo', 'echoes')} out of ${s.of}.`;
}

export function summaryLines(s: Summary, loudest?: string): string[] {
  if (playedCount(s) === 0) return ['Nothing to compare this time. Plenty more in the sea.'];
  const best = s.best ? ['A new best for the two of you.'] : [];
  if (s.kind === 'echo') {
    return [...(s.triples > 0 ? [`${many(s.triples, 'triple echo', 'triple echoes')}.`] : []), ...(loudest ? [`Loudest: ${loudest}.`] : []), ...best];
  }
  return [
    ...(s.onBuoy > 0 ? [`${s.onBuoy} right on the buoy.`] : []),
    ...(s.openWater > 0 ? [`${s.openWater} in open water.`] : s.scored >= 3 ? ['Not one in open water.'] : []),
    ...best,
  ];
}
