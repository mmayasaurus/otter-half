// The line on Home: my turn in the shared well. Reads the documents as they are stored, because this file loads at every
// start and must not pull in the game. It also wakes the watch for a turn that was passed offline before the app was
// closed; the watch (and the rest of the game's code with it) is only fetched when there is such a turn.

import { useEffect } from 'react';
import { link } from '@/core/nav';
import type { TodayItem } from '@/core/registry';
import { useCollection, useDoc, useSession } from '@/core/sdk';

const ID = 'arcade-tidestack';

export function useWellToday(): TodayItem | null {
  const { me, partner } = useSession();
  const myId = me?.id ?? null;
  const { docs } = useCollection<{ status?: string; turn?: string }>(`${ID}.wells`);
  const { data: draft } = useDoc<{ leaving?: boolean }>(`${ID}.drafts`, myId && `draft.${myId}`);
  const leaving = draft?.leaving === true;
  useEffect(() => {
    if (!leaving) return;
    import('./departure').then((m) => m.watchDeparture(), (error: unknown) => console.warn('Tidestack: the saved turn waits a little longer', error));
  }, [leaving]);

  if (!myId || !partner) return null;
  let newest = 0;
  let turn: string | undefined;
  for (const { id, data } of docs) {
    const n = Number(/^voyage-(\d+)$/.exec(id)?.[1]);
    if (!(n > newest)) continue;
    newest = n;
    turn = data?.status === 'sailing' ? data.turn : undefined;
  }
  if (turn !== myId) return null;
  return {
    id: 'well', icon: '🪵', link: link(ID, '/well'), order: 45,
    label: leaving ? 'Your turn is waiting to sail' : 'Your paws on the shared well', state: leaving ? 'saved-for-partner' : 'open',
  };
}
