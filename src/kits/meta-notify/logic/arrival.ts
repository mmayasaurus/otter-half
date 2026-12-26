// Does a bottle that just landed get a toast? (Spec 4.5, rules in order.) Pure.
import { NOTIFY_CONFIG } from '../config';
import type { MemberId, Notice, NotifyPrefs } from '../types';
import { samePlace } from './launch';
import { isConsumed, isRead, type MarkState } from './notice';
import { classOn } from './prefs';

export interface ArrivalContext {
  me: MemberId;
  now: number;
  path: string;
  prefs: NotifyPrefs;
  state: MarkState;
}

/** 'here': the member is already on its screen, so it is marked read without a toast. */
export type Arrival = 'toast' | 'here' | 'silent';

export function arrivalOf(n: Notice, ctx: ArrivalContext): Arrival {
  if (n.to !== ctx.me || n.resolvedAt !== undefined) return 'silent';
  if (n.cls === 'app') return 'silent';
  if (ctx.now - n.at > NOTIFY_CONFIG.toast.freshMs) return 'silent';
  if (isRead(n, ctx.state) || isConsumed(n, ctx.state)) return 'silent';
  // Being there comes first in effect: a bottle for the open screen is read even while the tide is quiet.
  if (samePlace(ctx.path, n.link)) return 'here';
  if (ctx.prefs.quietUntil !== null && ctx.prefs.quietUntil > ctx.now) return 'silent';
  if (!classOn(ctx.prefs, n)) return 'silent';
  return 'toast';
}
