// Letting the tide decide (spec 4.9). The answer follows from the pick alone, so both phones show the same one.
import { rng } from '@/core/gamekit';
import type { LocalDay, OptId, Pick, PickDoc, Tide } from '../types';
import { titleKey } from './options';

type TideSource = { id: string; order: readonly OptId[]; tide?: Tide };

/** Coin and wheel: one draw, or draws until one side of two has won twice. */
export function tideOutcome(p: TideSource): { rounds: OptId[]; winner: OptId } {
  const r = rng(`${p.id}:tide`);
  const rounds = [r.pick(p.order)];
  if (p.tide?.best3 && p.order.length === 2) {
    while (Math.max(...p.order.map((id) => rounds.filter((x) => x === id).length)) < 2) rounds.push(r.pick(p.order));
  }
  return { rounds, winner: rounds[rounds.length - 1]! };
}

/** Which option lies under each clam, left to right, once they have been shuffled. */
export const clamHiding = (p: TideSource): OptId[] => rng(`${p.id}:clams`).shuffle(p.order);

export interface Swap { a: number; b: number }
/** The swaps everybody watches. They only entertain: what hides where is drawn apart from them. */
export function clamShow(p: TideSource, swaps = 5): Swap[] {
  const r = rng(`${p.id}:look`);
  const n = p.order.length;
  return Array.from({ length: swaps }, () => {
    const a = r.int(0, n - 1);
    const b = (a + r.int(1, n - 1)) % n;
    return { a: Math.min(a, b), b: Math.max(a, b) };
  });
}

export const WHEEL_TURNS = 5;
/** Slice i covers [i, i + 1) · step, clockwise from the top. `at` 0..1 says where inside the slice the pointer stops. */
export function wheelAngle(index: number, count: number, at: number, turns = WHEEL_TURNS): number {
  const step = 360 / count;
  return turns * 360 + (360 - (index + 0.15 + 0.7 * at) * step);
}
/** The slice under the pointer (at the top) when the wheel is turned clockwise by `angle`. */
export function sliceUnderPointer(angle: number, count: number): number {
  const at = (((360 - (angle % 360)) % 360) + 360) % 360;
  return Math.min(count - 1, Math.floor(at / (360 / count)));
}
export function wheelStop(p: TideSource, winner: OptId, round = 0): number {
  const at = rng(`${p.id}:look`).fork(round).next();
  return wheelAngle(p.order.indexOf(winner), p.order.length, at);
}
/** Half turns of the coin: odd lands on the other side than it started from. */
export function coinTumbles(p: TideSource, from: OptId, to: OptId, round = 0): number {
  if (from === to) return 6;
  return rng(`${p.id}:look`).fork(round).chance(0.5) ? 5 : 7;
}

/** Today's earlier answer to the same question with the same options, if there is one. The newest counts. */
export function sameAsk(p: Pick, picks: readonly Pick[], today: LocalDay, dayKey: (ts: number) => LocalDay): Pick | null {
  const key = (x: PickDoc): string => [titleKey(x.question), ...x.order.map((id) => titleKey(x.options[id]?.title ?? '')).sort()].join('\n');
  const wanted = key(p);
  let best: Pick | null = null;
  for (const x of picks) {
    if (x.id === p.id || x.deletedAt || x.status !== 'decided' || x.result?.via !== 'tide') continue;
    if (dayKey(x.result.at) !== today || key(x) !== wanted) continue;
    if (!best?.result || x.result.at > best.result.at) best = x;
  }
  return best;
}
