// Sending a call, and naming one (spec 4.2, 4.3). Shared by the palette and the home widget.
import { useCallback } from 'react';
import { link } from '@/core/nav';
import { activity, notify } from '@/core/services';
import { channel, db, newId, now, useMe, usePartner } from '@/core/sdk';
import { noteRippleEvent } from '@/kits/pet-cove-kit';
import { useMyOtter } from '@/kits/pet-otter-kit';
import { S } from '../content/strings';
import { C, FEATURE, LIVE, mergeMe, readMe, useChirps, usePrefsOf } from '../data';
import { MEANING_MAX } from '../limits';
import { canChirp, isQuiet, nextFav } from '../logic/chirps';
import { cleanText } from '../logic/text';
import type { ChirpDoc, LiveChirp, MeaningDoc, OtterCall } from '../types';

export const chirpKey = (fromId: string): string => `${FEATURE}:chirp:${fromId}`;
const quiet = (what: string) => (e: unknown): void => console.warn(`pet-pockets: ${what}`, e);

/** Resolves false when unpaired or out of breath: then nothing was written. */
export function useSendChirp(): (call: OtterCall, re?: string) => boolean {
  const me = useMe();
  const partner = usePartner();
  const otter = useMyOtter();
  const theirPrefs = usePrefsOf(partner?.id);
  const chirps = useChirps();
  const otterName = otter?.name ?? S.anOtter;
  return useCallback((call, re) => {
    if (!partner) return false;
    const at = now();
    if (!canChirp(chirps.filter((c) => c.data.from === me.id).map((c) => c.data.at), at).ok) return false;
    const id = newId();
    const answer = re ? { re } : {};
    void db.set<ChirpDoc>(C.chirps, id, { from: me.id, to: partner.id, call, at, ...answer });
    channel<LiveChirp>(LIVE).send({ t: 'chirp', id, call, at, ...answer });
    // Quiet water on the other side only means no inbox item. Nothing here says so.
    if (!isQuiet(theirPrefs?.quietUntil, at)) {
      notify.partner({ feature: FEATURE, kind: 'nudge', title: S.notify.chirp(otterName), link: link(FEATURE, '/?to=chirp'), key: chirpKey(me.id) })
        .catch(quiet('chirp notice'));
    }
    readMe(me.id).then((mine) => mergeMe(me.id, { fav: nextFav(mine?.fav, call) })).catch(quiet('favourites'));
    void noteRippleEvent('chirp-sent');
    return true;
  }, [chirps, me.id, otterName, partner, theirPrefs]);
}

/** Saves the couple's meaning of a call; an empty text brings the default back. */
export async function saveMeaning(call: OtterCall, raw: string, meId: string): Promise<void> {
  const cleaned = cleanText(raw, MEANING_MAX);
  const current = db.get<MeaningDoc>(C.meanings, call)?.data;
  if (!cleaned.ok) {
    if (cleaned.why === 'empty' && current) await db.del(C.meanings, call);
    return;
  }
  if (current?.text === cleaned.text) return;
  await db.set<MeaningDoc>(C.meanings, call, { text: cleaned.text, by: meId, at: now() });
  await activity.post({ feature: FEATURE, text: S.meanings.feed, icon: '🤫', together: true, key: `${FEATURE}:first-meaning` });
}
