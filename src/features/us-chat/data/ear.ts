// Ear Mode writes and live state (spec 4.11). Each pin is written only by its owner.
import { useEffect, useState } from 'react';
import { db, now, useDoc } from '@/core/sdk';
import { notify } from '@/core/services';
import { COLL, pinId } from '../model';
import type { EarInfo, EarMode, EarPin, MemberId } from '../model';
import { cleanNote, isActive, newPin } from '../logic/ear';
import { background, people } from './env';
import { announceEar, earKey } from './notify';
import { post } from './send';

export async function startEar(mode: EarMode, note: string | undefined): Promise<void> {
  const { me } = people();
  const ear: EarInfo = { mode };
  const n = cleanNote(note);
  if (n) ear.note = n;
  const marker = await post({ kind: 'ear', ear }, { quiet: true });
  await db.set(COLL.pins, pinId(me.id), newPin(mode, n, now(), { m: marker.m, id: marker.id }));
  background('asking for an ear', announceEar(mode));
}

/** New mode or note while it is pinned. The two hours do not start again, and nobody is told twice. */
export async function changeEar(pin: EarPin, mode: EarMode, note: string | undefined): Promise<void> {
  const { me } = people();
  const n = cleanNote(note) ?? null;
  await db.batch([
    { op: 'merge', coll: COLL.pins, id: pinId(me.id), patch: { mode, note: n } },
    { op: 'merge', coll: COLL.messages(pin.marker.m), id: pin.marker.id, patch: { ear: { mode, note: n } } },
  ]);
}

export async function endEar(pin: EarPin, helped: boolean): Promise<void> {
  const { me } = people();
  await db.merge(COLL.pins, pinId(me.id), { endedAt: now(), ...(helped ? { helped: true } : {}) });
  if (helped) await db.merge(COLL.messages(pin.marker.m), pin.marker.id, { ear: { helped: true } });
  // The request is over: an unread "would like your ear" must not send anyone running to it.
  background('taking back the ear notice', notify.clear(earKey(me.id)));
}

/** A clock that ticks every `ms` while mounted (Ear expiry, the partner's local time). */
export function useNow(ms: number): number {
  const [t, setT] = useState(() => now());
  useEffect(() => {
    const timer = setInterval(() => setT(now()), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return t;
}

export interface EarView { pin: EarPin | undefined; active: boolean }
export function useEar(member: MemberId | null | undefined, t: number): EarView {
  const { data } = useDoc<EarPin>(COLL.pins, member ? pinId(member) : null);
  // The clock only ticks every 30 s: a pin written since the last tick must still count as active.
  return { pin: data, active: isActive(data, Math.max(t, data?.startedAt ?? 0)) };
}
