// Hearts on keepsakes (spec 4.7, 5.2) and the one feed moment they can cause.
import { useCallback, useEffect, useMemo } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { db, now, useCollection, useMe, usePartner } from '@/core/sdk';
import { activity } from '@/core/services';
import { toast } from '@/core/ui';
import { HERE, keepsakeLink } from '../links';
import { feedTextFor, heartState, type HeartDocs, type HeartState } from '../model/shelf';
import type { HeartDoc, KeepsakeLike } from '../model/types';
import { FEED, SHELF } from '../strings';

export const HEARTS = 'party-sandbar.hearts';

export interface Hearts {
  docs: HeartDocs;
  of(id: string): HeartState;
  /** Resolves true when this tap completed the pair. */
  toggle(keepsake: KeepsakeLike): boolean;
}

export function useHearts(): Hearts {
  const me = useMe();
  const partner = usePartner();
  const { docs } = useCollection<HeartDoc>(HEARTS);
  const byId = useMemo((): HeartDocs => Object.fromEntries(docs.filter((d) => d.data).map((d) => [d.id, d.data])), [docs]);
  const of = useCallback((id: string) => heartState(byId[id], me.id, partner?.id ?? null), [byId, me.id, partner?.id]);
  const toggle = useCallback((k: KeepsakeLike) => {
    const before = heartState(byId[k.id], me.id, partner?.id ?? null);
    void db.merge(HEARTS, k.id, { by: { [me.id]: before.mine ? null : now() } });
    return !before.mine && before.theirs;
  }, [byId, me.id, partner?.id]);
  return useMemo(() => ({ docs: byId, of, toggle }), [byId, of, toggle]);
}

/** Both hearts are in: a burst, a sound and a line, on the phone whose tap did it. */
export function celebratePair(origin: Element | null): void {
  celebrate('hearts', { origin, count: 26 });
  sfx.play('match');
  haptics.success();
  toast(SHELF.bothToast, { key: 'party-sandbar:pair' });
}

const posting = new Set<string>();

async function postPair(k: KeepsakeLike): Promise<void> {
  if (posting.has(k.id)) return;
  posting.add(k.id);
  try {
    // The key makes this once per keepsake for the Raft, whichever phone gets here first.
    await activity.post({
      feature: HERE, text: feedTextFor(k), icon: FEED.icon, link: keepsakeLink(k.id), together: true, key: `${HERE}:both-heart:${k.id}`,
    });
    await db.merge(HEARTS, k.id, { posted: true });
  } catch (err) {
    console.warn('[party-sandbar] the shared moment will be posted on a later visit', err);
  } finally {
    posting.delete(k.id);
  }
}

/** Whoever sees a finished pair first tells the feed. Mounted on the shelf. */
export function usePairMoments(keepsakes: readonly KeepsakeLike[], hearts: Hearts): void {
  const partner = usePartner();
  useEffect(() => {
    if (!partner) return;
    for (const k of keepsakes) {
      const doc = hearts.docs[k.id];
      if (doc && doc.posted !== true && hearts.of(k.id).both) void postPair(k);
    }
  }, [keepsakes, hearts, partner]);
}
