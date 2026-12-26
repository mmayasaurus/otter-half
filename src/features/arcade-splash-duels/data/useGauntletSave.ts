// The private resume save, one per slot (free, a daily, a challenge).
import { useCallback, useMemo } from 'react';
import { db, now, useDoc, useMe } from '@/core/sdk';
import type { GauntletSave, Slot } from '../logic/gauntlet';
import { SAVES } from './collections';

const STALE_FREE_MS = 24 * 3_600_000;
const saveId = (memberId: string, slot: Slot): string => `${memberId}.${slot}`;

export function useGauntletSave(slot: Slot | undefined): {
  save: GauntletSave | undefined; loading: boolean; write: (save: GauntletSave) => void; clear: (save: GauntletSave) => void;
} {
  const me = useMe();
  const { data, loading } = useDoc<GauntletSave>(SAVES, slot ? saveId(me.id, slot) : null);
  const write = useCallback((save: GauntletSave) => void db.set<GauntletSave>(SAVES, saveId(me.id, save.slot), { ...save, savedAt: now() }, { private: true }), [me.id]);
  const clear = useCallback((save: GauntletSave) => void db.del(SAVES, saveId(me.id, save.slot)), [me.id]);
  return useMemo(() => ({ save: data, loading, write, clear }), [data, loading, write, clear]);
}

/** Forget a free gauntlet nobody has come back to for a day. */
export function tidySave(memberId: string): void {
  void db.load(SAVES).then(() => {
    const doc = db.get<GauntletSave>(SAVES, saveId(memberId, 'free'));
    if (doc && now() - doc.data.savedAt > STALE_FREE_MS) return db.del(SAVES, doc.id);
    return undefined;
  });
}
