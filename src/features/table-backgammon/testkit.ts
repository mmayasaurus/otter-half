// Positions and plays in shorthand, for the unit tests only.
import type { Seat } from '@/kits/table-core-kit';
import { BAR, OFF, moveOne, positionKey, type Both, type Pts, type Step } from './moves';

const index = (name: string): number => (name === 'bar' ? BAR : name === 'off' ? OFF : Number(name));

/** 'bar:1 6:14' → checkers by index. */
export function side(text: string): Pts {
  const out: Pts = new Array<number>(26).fill(0);
  for (const part of text.split(' ').filter(Boolean)) {
    const [at, n] = part.split(':') as [string, string];
    out[index(at)] = Number(n);
  }
  return out;
}

/** Position keys reached by '13/7 7/2*', whatever dice that took. */
export function after(pts: Both, seat: Seat, play: string): string {
  let at = pts;
  for (const step of play.split(' ')) {
    const [from, to] = step.replace('*', '').split('/') as [string, string];
    at = moveOne(at, seat, index(from), index(to)).pts;
  }
  return positionKey(at);
}

/** Where a list of steps ends. */
export function finish(pts: Both, seat: Seat, steps: readonly Step[]): string {
  let at = pts;
  for (const { from, die } of steps) at = moveOne(at, seat, from, Math.max(OFF, from - die)).pts;
  return positionKey(at);
}
