// Party notification preferences (spec 4.11): `party-sandbar.notifyPrefs/{memberId}`, written only by that member
// and read by play-kit (`notices.ts`) before it sends that member anything.
import { useCallback, useMemo } from 'react';
import { db, useDoc, useMe } from '@/core/sdk';
import { NOTIFY_ROWS } from '../strings';

/** Ship gate: a switch that does nothing must never ship. Play-kit's `deliver()` obeys the recipient's document. */
export const PREFS_HONOURED: boolean = true;
/**
 * The same gate for "Your move". Turn games tell the other phone through the Match kit, which does not read this
 * collection (docs/requests/party-sandbar--match-turn-prefs.md), and no game sends play-kit's own `turn` notice. Once it
 * does, set this to true and give `vague` and the footer in strings.ts back the wording of the spec.
 */
export const TURN_HONOURED: boolean = false;

export const PREFS = 'party-sandbar.notifyPrefs';
export type NotifyKey = (typeof NOTIFY_ROWS)[number]['key'];
export type PartyNotifyPrefs = Partial<Record<NotifyKey, boolean>>;

/** The switches that do something. */
export const SHOWN_ROWS = NOTIFY_ROWS.filter((r) => r.key !== 'turn' || TURN_HONOURED);

/** A missing document or key means the default. */
export function prefsOf(doc: PartyNotifyPrefs | undefined): Record<NotifyKey, boolean> {
  return Object.fromEntries(NOTIFY_ROWS.map((r) => [r.key, typeof doc?.[r.key] === 'boolean' ? doc[r.key] : r.fallback])) as Record<NotifyKey, boolean>;
}

export function useMyPartyPrefs(): [Record<NotifyKey, boolean>, (key: NotifyKey, on: boolean) => void] {
  const me = useMe();
  const { data } = useDoc<PartyNotifyPrefs>(PREFS, me.id);
  const set = useCallback((key: NotifyKey, on: boolean) => { void db.merge(PREFS, me.id, { [key]: on }); }, [me.id]);
  return [useMemo(() => prefsOf(data), [data]), set];
}
