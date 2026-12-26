// How a plan looks to the person holding the phone: the planner of a wrapped surprise sees the real thing.
import { KIND_EMOJI, WRAPPED_TITLE, isWrapped, type EventKind, type MemberId, type Occ, type SurprisePlan } from '../model';

/** A member by name. Not the kit's `whoName`, which says whose something is ("Sam's"). */
export const nameOf = (id: MemberId, me: { id: MemberId; name: string }, partner: { name: string } | null): string =>
  (id === me.id ? me.name : partner?.name) || 'Your partner';

export interface Face {
  title: string;
  emoji: string;
  kind: EventKind;
  place?: string;
  /** my own surprise, still wrapped: only I see this */
  secret: boolean;
  /** my partner's surprise, still wrapped */
  sealed: boolean;
}

export function faceOf(o: Occ, me: MemberId, plans: ReadonlyMap<string, SurprisePlan>): Face {
  if (!isWrapped(o)) return { title: o.title, emoji: o.emoji ?? KIND_EMOJI[o.kind], kind: o.kind, place: o.place, secret: false, sealed: false };
  const plan = o.surprise!.by === me ? plans.get(o.eventId) : undefined;
  if (!plan) return { title: WRAPPED_TITLE, emoji: '🎁', kind: 'plain', secret: false, sealed: o.surprise!.by !== me };
  return { title: plan.title, emoji: plan.emoji || KIND_EMOJI[plan.kind], kind: plan.kind, place: plan.place ?? undefined, secret: true, sealed: false };
}
