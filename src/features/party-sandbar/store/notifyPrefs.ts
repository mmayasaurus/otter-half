// Party notification preferences (spec 4.11): `party-sandbar.notifyPrefs/{memberId}`, written only by that member
// and meant to be read by play-kit's notifyPartner before it sends.
import { useCallback, useMemo } from 'react';
import { db, useDoc, useMe } from '@/core/sdk';
import { NOTIFY_ROWS } from '../strings';

/**
 * Ship gate. Play-kit's `notices.ts` does not look at this collection yet (docs/requests/
 * party-sandbar--notify-prefs.md). A switch that does nothing must never ship, so Comfort renders the section only
 * when this is true: flip it once `sendNotice` consults the recipient's document.
 */
export const PREFS_HONOURED: boolean = false;

export const PREFS = 'party-sandbar.notifyPrefs';
export type NotifyKey = (typeof NOTIFY_ROWS)[number]['key'];
export type PartyNotifyPrefs = Partial<Record<NotifyKey, boolean>>;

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
