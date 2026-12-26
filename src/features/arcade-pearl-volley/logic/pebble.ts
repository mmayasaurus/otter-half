// Pebble, the arcade's resident otter (spec 4.8): a bot that plays by a player's rules and never sees your finger.
import { rng } from '@/core/gamekit';
import { crossed, crossingAt, stepPearl, clampTo } from './pearl';
import { COURT, PEBBLE, PEBBLE_LINGER, PEBBLE_RETHINK, PEBBLE_WIDTH, type PebbleSkill } from './tuning';
import type { Band, ComfortLevel, Pearl, Seat, SeatInput } from './types';
import type { VolleyState } from './volley';

/** Where a pearl will meet the face line, for someone who takes `reads` of every current into account. */
export function predict(pearl: Pearl, bands: readonly Band[], seat: Seat, reads = 1): number {
  const p = { ...pearl };
  for (let i = 0; i < 600; i++) {
    const before = { x: p.x, y: p.y };
    stepPearl(p, bands, reads);
    if (crossed(p.y, seat)) return crossingAt(before, p, seat).x;
  }
  return p.x;
}

export interface Bot {
  /** Call once per step, before `stepVolley`. */
  think(s: VolleyState): SeatInput;
}

export function createPebble(level: ComfortLevel, seed: number, seat: Seat = 1): Bot {
  const skill: PebbleSkill = PEBBLE[level];
  let dice = rng(seed).fork('pebble:1');
  let rally = 1;
  let leg = '';
  let since = 0;
  let error = 0;
  let to: number | null = null;
  return {
    think(s) {
      if (s.rally !== rally) {
        rally = s.rally;
        dice = rng(seed).fork(`pebble:${rally}`);
      }
      const coming = s.toward === seat && (s.phase === 'flight' || s.phase === 'late');
      const now = `${s.rally}:${s.n}:${coming ? 'in' : 'out'}`;
      if (now !== leg) {
        leg = now;
        since = 0;
        if (coming) {
          to = null;
          error = (dice.range(-1, 1) + dice.range(-1, 1)) * (skill.e + skill.g * s.n);
        }
      }
      const at = since++;
      const half = PEBBLE_WIDTH / 2;
      if (coming) {
        if (at < skill.react) return { to: s.paddles[seat].x, top: skill.top };
        if (to === null || (at - skill.react) % PEBBLE_RETHINK === 0) {
          to = clampTo(predict(s.pearl, s.bands, seat, skill.reads) + error, half, COURT.w - half);
        }
        return { to, top: skill.top };
      }
      if (at < PEBBLE_LINGER) return { to: s.paddles[seat].x, top: skill.top };
      return { to: COURT.w / 2, top: skill.top / 2 };
    },
  };
}
