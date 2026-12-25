// When the app may bring up notifications by itself (spec 4.2). Pure.
import { PUSH_CLIENT_CONFIG } from '../config';
import type { OfferState, PushMoment, PushState } from '../types';

export const NO_OFFERS: Readonly<OfferState> = { count: 0, lastAt: null };

/** Routes of the first run: nothing is ever offered on top of them. */
const NO_OFFER_PATHS = ['/welcome', '/join', '/install'];

const under = (path: string, base: string): boolean => path === base || path.startsWith(`${base}/`) || path.startsWith(`${base}?`);

export interface OfferContext {
  state: PushState;
  moment: PushMoment;
  nowMs: number;
  path: string;
  hasPartner: boolean;
}

/**
 * May this moment be offered now? "Turn off on this phone" needs no extra argument: it leaves the state at
 * 'not-asked' but the caller's `optedOut` keeps the offer away (settings is the way back).
 */
export function shouldOffer(o: OfferState, c: OfferContext & { optedOut?: boolean }): boolean {
  if (c.moment === 'settings') return true;
  if (c.state !== 'not-asked') return false;
  if (c.optedOut) return false;
  const { max, gapsMs } = PUSH_CLIENT_CONFIG.offers;
  if (o.count >= max) return false;
  if (o.lastAt !== null && c.nowMs - o.lastAt < (gapsMs[o.count] ?? 0)) return false;
  if (NO_OFFER_PATHS.some((base) => under(c.path, base))) return false;
  if (c.moment === 'first-turn' && !c.hasPartner) return false;
  return true;
}

export function recordOffer(o: OfferState, nowMs: number): OfferState {
  return { count: o.count + 1, lastAt: nowMs };
}

/** Stored prefs may be old or damaged; anything odd counts as "no offers yet". */
export function readOffers(value: unknown): OfferState {
  const v = value as Partial<OfferState> | null | undefined;
  if (!v || typeof v.count !== 'number' || !(v.count >= 0)) return { ...NO_OFFERS };
  return { count: Math.floor(v.count), lastAt: typeof v.lastAt === 'number' ? v.lastAt : null };
}

/** The part of an inbox item the first-turn moment looks at. */
export interface TurnLike { from?: unknown; to?: unknown; kind?: unknown; at?: unknown }

/** Did I just hand a turn to my partner? Looks for a turn from me to them sent after `sinceMs`. */
export function handedOverTurn(items: readonly (TurnLike | null | undefined)[], meId: string, partnerId: string, sinceMs: number): boolean {
  return items.some(
    (it) => Boolean(it) && it!.from === meId && it!.to === partnerId && it!.kind === 'turn' && typeof it!.at === 'number' && it!.at > sinceMs,
  );
}
