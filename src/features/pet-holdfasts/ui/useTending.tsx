// Everything a thumb can do to a holdfast: tick, tiny, undo, paw, join. One action at a time.
import { useCallback, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { OfflineError } from '@/core/sdk';
import { link } from '@/core/nav';
import { notify } from '@/core/services';
import { toast } from '@/core/ui';
import { CoveError, completeCareItem, joinCareItem, saveCareItem, undoCare, useCareToast } from '@/kits/pet-cove-kit';
import type { CareItem } from '@/kits/pet-cove-kit';
import { COPY, POOLS } from '../content/copy';
import { ID, TINY_MAX } from '../logic/constants';
import { clearNote, joinedKey, plantedKey } from '../logic/effects';
import { fill, pick } from '../logic/text';
import type { Garden, Growing } from '../logic/useGarden';

export function explain(error: unknown): string {
  if (error instanceof CoveError && error.code === 'done-for-today') return COPY.doneAlready;
  if (error instanceof CoveError && error.code === 'not-yours') return COPY.otherList;
  if (error instanceof CoveError && error.code === 'invalid') return COPY.listFull;
  if (!(error instanceof CoveError) && !(error instanceof OfflineError)) console.warn(`[${ID}] an action did not go through`, error);
  return COPY.hiccup;
}

export interface Tending {
  toastNode: ReactNode;
  /** the item an action is running for */
  busy: string | null;
  /** what just happened, in one line */
  note: string | null;
  say(line: string | null): void;
  tick(g: Growing, tiny?: boolean): void;
  /** joins first when it is not on my list yet */
  paw(g: Growing): void;
  undo(entryId: string): void;
  join(item: CareItem, size?: { tiny: string; perDay: number }): Promise<boolean>;
}

export function useTending(garden: Garden, onPaw?: () => void): Tending {
  const { toastNode, show } = useCareToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const said = useRef(0);
  const say = useCallback((line: string | null): void => { said.current += 1; setNote(line); }, []);
  const lock = useRef(false);
  const { me, partner, myOtter, partnerName, today } = garden;

  const run = useCallback(async (id: string, act: () => Promise<void>): Promise<boolean> => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(id);
    try {
      await act();
      return true;
    } catch (error) {
      toast(explain(error), { key: `${ID}:problem` });
      return false;
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }, []);

  const tellJoined = useCallback((item: CareItem): void => {
    if (!partner) return;
    clearNote(plantedKey(item.id));
    void notify.partner({
      feature: ID, kind: 'info', title: fill(COPY.joinedNote, { otter: myOtter, title: item.title }),
      link: link(ID, `/stalk/${item.id}`), key: joinedKey(item.id, me.id),
    }).catch((error: unknown) => console.warn(`[${ID}] the note stayed behind`, error));
  }, [partner, myOtter, me.id]);

  const tick = useCallback((g: Growing, tiny = false): void => {
    void run(g.item.id, async () => {
      const before = said.current;
      show(await completeCareItem(g.item.id, tiny ? { tiny: true } : {}));
      const seed = `${g.item.id}${today}`;
      const pool = g.item.mode === 'side-by-side' ? (partner ? POOLS.marked : [COPY.markedAlone]) : POOLS.grew;
      // The garden may have had bigger news from this very tick: a lantern, or the canopy. That line stays.
      if (said.current === before) say(fill(pick(pool, seed), { title: g.item.title, partner: partnerName }));
    });
  }, [run, show, say, today, partner, partnerName]);

  const paw = useCallback((g: Growing): void => {
    void run(g.item.id, async () => {
      if (!g.bed.joined) {
        await joinCareItem(g.item.id);
        tellJoined(g.item);
      }
      show(await completeCareItem(g.item.id));
      onPaw?.();
    });
  }, [run, show, tellJoined, onPaw]);

  const undo = useCallback((entryId: string): void => {
    void run(entryId, async () => {
      say(null);
      toast(await undoCare(entryId) ? COPY.undone : COPY.undoLate);
    });
  }, [run, say]);

  const join = useCallback((item: CareItem, size?: { tiny: string; perDay: number }): Promise<boolean> =>
    run(item.id, async () => {
      await joinCareItem(item.id);
      if (size && item.mode === 'parallel') {
        const tiny = [...size.tiny.trim()].slice(0, TINY_MAX).join('') || undefined;
        await saveCareItem({ ...item, per: { ...item.per, [me.id]: { ...item.per?.[me.id], tiny, perDay: size.perDay } } });
      }
      tellJoined(item);
      say(fill(COPY.joined, { title: item.title }));
    }), [run, me.id, say, tellJoined]);

  return useMemo(() => ({ toastNode, busy, note, say, tick, paw, undo, join }), [toastNode, busy, note, say, tick, paw, undo, join]);
}
