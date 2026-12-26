// What a tap on a card that fits should do. The shell commits at different moments depending on the situation, and in a live
// match the very first `propose` is the move, so a mere lift must not call it there. Written down once, here (spec 3.2).
import type { ConfirmPolicy } from '@/kits/table-shell-kit';

export type TapPlan = 'lift' | 'lift+propose' | 'propose' | 'use-play-button';

/**
 * `isLifted`: the card is already up, so this is the second tap, a tap on the pile or a drag upwards.
 * by turns the first tap offers the move and the second one plays it; live and in practice the first tap only lifts;
 * a last card can't be taken back, so only the Play button lays it down.
 */
export function tapPlan(policy: ConfirmPolicy, isLifted: boolean): TapPlan {
  if (!isLifted) return policy === 'instant' || policy === 'instant-undo' ? 'lift' : 'lift+propose';
  return policy === 'explicit' ? 'use-play-button' : 'propose';
}
