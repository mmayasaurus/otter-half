// "Did it happen?" for date nights, and where a trip stands (spec 4.6, 4.7).
import { addDays, diffDays } from '@/kits/us-plan-kit';
import { OUTCOME_WINDOW_DAYS, isWrapped, type LocalDay, type MemberId, type Occ } from '../model';
import { instantsOf } from './time';

const DAY = 86_400_000;

export interface OutcomeView {
  /** ask: nobody has answered · confirm: my partner says yes · null: no card */
  card: 'ask' | 'confirm' | null;
  happened: boolean;
  declined: boolean;
  /** I have said yes */
  mine: boolean;
  /** the partner who said yes first, when it was not me */
  saidBy: MemberId | null;
}

export function outcomeView(o: Occ, me: MemberId, now: number, tz: string): OutcomeView {
  const none: OutcomeView = { card: null, happened: false, declined: false, mine: false, saidBy: null };
  if (o.kind !== 'date' || isWrapped(o)) return none;
  const yes = Object.keys(o.state.outcome?.yes ?? {});
  const happened = yes.length > 0;
  const mine = yes.includes(me);
  const declined = !happened && !!o.state.outcome?.no;
  const { endAt } = instantsOf(o, tz);
  const open = now >= endAt && now < endAt + OUTCOME_WINDOW_DAYS * DAY;
  const card = !open || declined || mine ? null : happened ? 'confirm' : 'ask';
  return { card, happened, declined, mine, saidBy: yes.find((m) => m !== me) ?? null };
}

export type TripPhase =
  | { phase: 'before'; days: number }
  | { phase: 'during'; day: number; of: number; last: boolean }
  | { phase: 'after' };

export function tripPhase(o: Pick<Occ, 'day' | 'endDay'>, today: LocalDay): TripPhase {
  if (today < o.day) return { phase: 'before', days: diffDays(o.day, today) };
  if (today > o.endDay) return { phase: 'after' };
  const of = diffDays(o.endDay, o.day) + 1;
  const day = diffDays(today, o.day) + 1;
  return { phase: 'during', day, of, last: day === of && of > 1 };
}

/** Home's "Back from …?" card: ended, recent, not closed by me and no memory added yet. */
export function backFromTrip(o: Occ, me: MemberId, now: number, tz: string): boolean {
  if (o.kind !== 'trip' || isWrapped(o)) return false;
  const { endAt } = instantsOf(o, tz);
  return now >= endAt && now < endAt + OUTCOME_WINDOW_DAYS * DAY && !o.state.dismissed?.[me] && !o.state.memorySentAt;
}

/** An ended trip that has no keepsake yet (the phone that notices writes it). */
export function needsTripKeepsake(o: Occ, now: number, tz: string): boolean {
  return o.kind === 'trip' && !isWrapped(o) && !o.state.keptAt && now >= instantsOf(o, tz).endAt;
}

/** How far back Home has to look for cards. */
export const outcomeFrom = (today: LocalDay): LocalDay => addDays(today, -(OUTCOME_WINDOW_DAYS + 2));
