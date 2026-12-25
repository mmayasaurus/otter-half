// Hearts on keepsakes (spec 4.7, 5.2) and the one feed moment they can cause.
import { useEffect, useMemo } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { db, useCollection, useMe, usePartner } from '@/core/sdk';
import { activity } from '@/core/services';
import { toast } from '@/core/ui';
import { heartKeepsake, PartyError } from '@/kits/party-play-kit';
import { HERE, keepsakeLink } from '../links';
import { feedTextFor, heartState, type HeartState } from '../model/shelf';
import type { HeartDoc, KeepsakeLike } from '../model/types';
import { FEED, SHELF } from '../strings';

/** Only the marker that a shared moment has been posted. The hearts themselves live on the keepsakes. */
const MARKERS = 'party-sandbar.hearts';

export interface Hearts {
  of(keepsake: Pick<KeepsakeLike, 'hearts'>): HeartState;
  /** True when this tap completed the pair. */
  toggle(keepsake: KeepsakeLike): boolean;
}

export function useHearts(): Hearts {
  const me = useMe();
  const partner = usePartner();
  const them = partner?.id ?? null;
  return useMemo(() => {
    const of = (k: Pick<KeepsakeLike, 'hearts'>) => heartState(k.hearts, me.id, them);
    return {
      of,
      toggle: (k) => {
        const before = of(k);
        heartKeepsake(k.id, !before.mine).catch((err: unknown) => {
          if (!(err instanceof PartyError && err.code === 'missing')) throw err;
          toast(SHELF.drifted, { key: 'party-sandbar:drifted' });
        });
        return !before.mine && before.theirs;
      },
    };
  }, [me.id, them]);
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
    await db.merge(MARKERS, k.id, { posted: true });
  } catch (err) {
    console.warn('[party-sandbar] the shared moment will be posted on a later visit', err);
  } finally {
    posting.delete(k.id);
  }
}

/** Whoever sees a finished pair first tells the feed. Mounted on the shelf. */
export function usePairMoments(keepsakes: readonly KeepsakeLike[], hearts: Hearts): void {
  const { docs, loading } = useCollection<HeartDoc>(MARKERS);
  useEffect(() => {
    if (loading) return;
    const posted = new Set(docs.filter((d) => d.data?.posted === true).map((d) => d.id));
    for (const k of keepsakes) if (!posted.has(k.id) && hearts.of(k).both) void postPair(k);
  }, [keepsakes, hearts, docs, loading]);
}
