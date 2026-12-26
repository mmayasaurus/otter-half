// Together and Cove tools bump no counter, but what they post to the Wake is there for both to see. Whoever stands in
// such a moment has tried the tool behind it (spec 4.2, `meta.tried`).
import { useMemo } from 'react';
import { useFeatures } from '@/core/registry';
import { useSession } from '@/core/sdk';
import { useActivity } from '@/core/services';
import type { ActivityItem } from '@/core/services';

/** As far back as one page of the Wake; what was found once stays marked. */
const LOOK_BACK = 60;

/** The features a member stands behind in these moments, once each. Kits and the app itself are not things to try. */
export function triedInWake(
  items: readonly Pick<ActivityItem, 'feature' | 'by' | 'together'>[], me: string, features: readonly string[],
): string[] {
  const things = new Set(features.filter((id) => !id.startsWith('meta-')));
  const mine = items.filter((item) => (item.together || item.by === me) && things.has(item.feature));
  return [...new Set(mine.map((item) => item.feature))];
}

/** What I did lately according to the Wake. Each phone looks after its own member. */
export function useTriedInWake(): string[] {
  const { items } = useActivity(LOOK_BACK);
  const { features } = useFeatures();
  const me = useSession().me?.id;
  return useMemo(() => (me ? triedInWake(items, me, features.map((f) => f.id)) : []), [items, me, features]);
}
