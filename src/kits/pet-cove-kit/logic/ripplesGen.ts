// The ripple generator (spec 4.12): the same three invitations for both partners on a given day. Pure.
import { RIPPLE_TEMPLATES } from '../content/ripples';
import type { LocalDay, ModuleId, RippleTemplate } from '../types';
import { dayNum } from './dates';
import { shuffled } from './seed';

const LANES = ['me', 'you', 'us'] as const;

/**
 * One template per lane for `day`. Each lane walks a seeded shuffle of its pool in blocks as long as the pool;
 * a block never starts with the template the previous block ended on, so no lane repeats yesterday's ripple.
 */
function pickLane(pool: RippleTemplate[], lane: string, raftId: string, n: number): RippleTemplate | undefined {
  const size = pool.length;
  if (size === 0) return undefined;
  if (size === 1) return pool[0];
  if (size === 2) return pool[((n % 2) + 2) % 2];
  const block = Math.floor(n / size);
  const index = ((n % size) + size) % size;
  const order = (b: number): RippleTemplate[] => shuffled(pool, `${raftId}|${lane}|${b}|ripples`);
  const cur = order(block);
  // The raw previous block's last entry is never moved by its own swap (size >= 3), so one look back is enough.
  const prevLast = order(block - 1)[size - 1];
  if (cur[0].id === prevLast.id) [cur[0], cur[1]] = [cur[1], cur[0]];
  return cur[index];
}

export function generateRipples(day: LocalDay, raftId: string, installed: (m: ModuleId) => boolean): RippleTemplate[] {
  const n = dayNum(day);
  const out: RippleTemplate[] = [];
  for (const lane of LANES) {
    const pool = RIPPLE_TEMPLATES.filter((t) => t.lane === lane && (t.module === undefined || installed(t.module)));
    const pick = pickLane(pool, lane, raftId, n);
    if (pick) out.push(pick);
  }
  return out;
}
