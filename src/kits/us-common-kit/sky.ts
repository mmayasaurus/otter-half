// Sky store (spec 4.8): one overwritten document per member, no history. The rules are in skyRules.ts.
import { db, now, useDoc, type Json } from '@/core/sdk';
import { notify } from '@/core/services';
import { link } from '@/core/nav';
import { people, usePeople } from './ctx';
import { skyId } from './ids';
import { COLL, background } from './platform';
import { planSky, skyOf } from './skyRules';
import { useRerenderAt } from './time';
import type { MemberId, Sky, SkyInput } from './types';

/** A member's sky, or null when they have none or it has run out. */
export function useSky(member: MemberId): Sky | null {
  usePeople();
  const { data } = useDoc<Sky>(COLL.sky, member ? skyId(member) : null);
  useRerenderAt(data?.expiresAt);
  return skyOf(data, now());
}

/** Put up my sky for `hours` (default 8, 1 to 24), or until `away.backAt`. `tell` lets the partner know there is a new one. */
export async function setSky(s: SkyInput, o: { hours?: number; tell?: boolean } = {}): Promise<void> {
  const p = people();
  const sky = p && planSky(s, p.me.id, now(), o.hours);
  if (!p || !sky) return;
  await db.set(COLL.sky, skyId(p.me.id), sky as unknown as Json);
  if (o.tell) {
    background('announcing a sky', notify.partner({
      feature: 'us-ripples', kind: 'info', title: `${p.me.name} put up a new sky`, link: link('us-ripples'), key: `us-sky:${p.me.id}`,
    }));
  }
}

export async function clearSky(): Promise<void> {
  const p = people();
  if (p && db.get(COLL.sky, skyId(p.me.id))) await db.del(COLL.sky, skyId(p.me.id));
}
