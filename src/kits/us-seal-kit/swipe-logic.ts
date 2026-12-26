// SwipeStack rules (spec 4.5): when a release counts as a vote, and which cards are on the pile. Pure.
import type { Vote } from './types';

export const YES_NO_PX = 96;
export const FLICK_PX = 24;
export const FLICK_SPEED = 0.5; // px per ms
export const LATER_PX = 110;
export const LATER_DRIFT_PX = 60;
export const FLY_MS = 220;
/** After a vote the buttons and keys rest this long, so a double tap never votes on a card nobody has seen. */
export const REST_MS = 300;

/** The vote a release commits to, or null to spring back. `vx` is the horizontal speed in px/ms, signed. */
export function swipeVote(d: { dx: number; dy: number; vx: number }, allowLater: boolean): Vote | null {
  if (d.dx >= YES_NO_PX || (d.dx >= FLICK_PX && d.vx >= FLICK_SPEED)) return 'yes';
  if (d.dx <= -YES_NO_PX || (d.dx <= -FLICK_PX && d.vx <= -FLICK_SPEED)) return 'no';
  if (allowLater && d.dy <= -LATER_PX && Math.abs(d.dx) < LATER_DRIFT_PX) return 'later';
  return null;
}

/** Which stamp shows while dragging, and how strongly. */
export function stampFor(dx: number, dy: number, allowLater: boolean): { vote: Vote; opacity: number } | null {
  if (allowLater && dy < 0 && -dy > Math.abs(dx) && Math.abs(dx) < LATER_DRIFT_PX) return { vote: 'later', opacity: Math.min(1, -dy / LATER_PX) };
  if (dx === 0) return null;
  return { vote: dx > 0 ? 'yes' : 'no', opacity: Math.min(1, Math.abs(dx) / YES_NO_PX) };
}

export const tilt = (dx: number): number => Math.max(-12, Math.min(12, dx / 18));

/** A card this stack has voted on, with the card that was below it at that moment. */
export interface Voted { key: string; next?: string; vote: Vote }

/**
 * A feature either drops voted cards from `cards` (useBlindMatch's queue) or keeps passing the whole list. A record is
 * therefore only needed while its card is still where it was: once the feature removed it, or put it back further down
 * (a "later" card coming round again), the feature's list is the truth.
 */
export function pruneVoted(voted: readonly Voted[], keys: readonly string[]): Voted[] {
  const at = new Map(keys.map((k, i) => [k, i]));
  return voted.filter((v) => {
    const mine = at.get(v.key);
    if (mine === undefined) return false;
    const below = v.next === undefined ? undefined : at.get(v.next);
    return below === undefined || mine < below;
  });
}

/**
 * Keys on the pile, top first. An undone card goes back on top even if the feature lists it elsewhere, or not yet. "Later"
 * means the back of the pile, also in a list that never changes and also when it is the only card left: the pile ends when
 * every card has had a yes or a no.
 */
export function pile(keys: readonly string[], voted: readonly Voted[], top: string | null): string[] {
  const away = pruneVoted(voted, keys);
  const hidden = new Set(away.map((v) => v.key));
  const again = away.filter((v) => v.vote === 'later').map((v) => v.key);
  const rest = [...keys.filter((k) => !hidden.has(k)), ...again].filter((k) => k !== top);
  return top === null ? rest : [top, ...rest];
}
