// Documents for the unit tests: two people, checks and pairs in every state the logic knows.
import type { Check, CheckDoc, HalfBody, PairLike, RoomState } from '../types';
import { parseId } from './ids';

export const ME = 'm-ada';
export const YOU = 'm-bo';
/** A Friday noon, UTC, in week 2026-W52. */
export const NOW = Date.UTC(2026, 11, 25, 12);
export const WEEK = '2026-W52';
export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

export function check(id: string, data: Partial<CheckDoc> = {}): Check {
  const p = parseId(id);
  return { id, data: { v: 1, week: p?.week ?? WEEK, n: p?.n ?? 1, mode: p?.mode ?? 'own', ...data } };
}
export const own = (id: string, mine?: number, theirs?: number, more: Partial<CheckDoc> = {}): Check =>
  check(id, { at: { ...(mine === undefined ? {} : { [ME]: mine }), ...(theirs === undefined ? {} : { [YOU]: theirs }) }, ...more });
export const room = (id: string, state: Partial<RoomState> = {}, more: Partial<CheckDoc> = {}): Check =>
  check(id, { room: { host: ME, length: 'quick', firstUp: ME, beat: 'thanks.0', beatAt: NOW, startedAt: NOW, lastAt: NOW, ...state }, ...more });

export const half = (more: Partial<HalfBody> = {}): HalfBody => ({ v: 1, length: 'quick', ...more });
export const pair = {
  mineOnly: (body = half()): PairLike => ({ status: 'mine-only', mine: { body, sealedAt: NOW, openToPartner: false }, waiting: 'partner' }),
  theirsOnly: (body?: HalfBody): PairLike => ({ status: 'theirs-only', theirs: { ...(body ? { body, via: 'lapsed', sealedAt: NOW } : {}) } }),
  both: (mine = half(), theirs = half()): PairLike => ({ status: 'both', mine: { body: mine, sealedAt: NOW, openToPartner: 'pair' }, theirs: { body: theirs, via: 'pair' } }),
  revealed: (mine = half(), theirs = half(), seenAt = NOW): PairLike => ({ ...pair.both(mine, theirs), status: 'revealed', seenAt }),
};
