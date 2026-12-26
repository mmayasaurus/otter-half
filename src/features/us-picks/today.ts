// Fair Pick's line for today. The registry loads this file at every app start: core and logic/moves.ts only.
import { link } from '@/core/nav';
import type { TodayItem } from '@/core/registry';
import { now, useCollection, useMe } from '@/core/sdk';
import { todayPick } from './logic/moves';
import { PICKS, type PickDoc } from './types';

export function useTodayItem(): TodayItem | null {
  const me = useMe()?.id;
  const { docs, loading } = useCollection<PickDoc>(PICKS);
  if (!me || loading) return null;
  const found = todayPick(docs.filter((d) => d.data?.order).map((d) => ({ ...d.data, id: d.id })), me, now());
  if (!found) return null;
  const { pick, state } = found;
  return { id: `us-picks.${pick.id}`, label: pick.question, icon: pick.emoji, state, link: link('us-picks', `/pick/${pick.id}`), order: 50 };
}
