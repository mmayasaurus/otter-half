// Goals that are resting until a date, and goals tucked away for good (or for now).
import { useState } from 'react';
import type { ReactNode } from 'react';
import { now } from '@/core/sdk';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useToday as useDayKey } from '@/core/services';
import { Button, Card, EmptyState, ListRow, Screen, SegmentedControl, Skeleton, formatRelative, toast } from '@/core/ui';
import { saveCareItem } from '@/kits/pet-cove-kit';
import type { CareItem } from '@/kits/pet-cove-kit';
import { NOT_SAVED, remember, saveProblem, useGoalActions } from '../actions';
import { useMyGoals, useReady } from '../hooks';
import { formatLong } from '../logic/dates';
import { GOAL_LIMITS } from '../logic/schedule';
import { restingItems, tuckedItems } from '../logic/today';
import { endPause } from '../pauses';

export default function Tucked(): ReactNode {
  const nav = useNav();
  const today = useDayKey();
  const ready = useReady();
  const { all, active } = useMyGoals();
  const actions = useGoalActions();
  const [busy, setBusy] = useState(false);
  const tab = nav.query.get('tab') === 'away' ? 'away' : 'resting';
  const items = tab === 'resting' ? restingItems(all, today) : tuckedItems(all);

  const bringBack = async (item: CareItem): Promise<void> => {
    if (active.length >= GOAL_LIMITS.activeGoals) {
      toast(`Your kelp bed is full at ${GOAL_LIMITS.activeGoals}. Tuck one away first.`);
      return;
    }
    setBusy(true);
    try {
      // A finished one-off stays finished: planting it again makes a fresh one.
      if (item.schedule.kind === 'once') {
        const { id: _id, prevIds: _prev, doneOn: _done, createdAt: _made, ...rest } = item;
        await saveCareItem({ ...rest, schedule: { kind: 'once', part: item.schedule.part }, archivedAt: undefined, pausedUntil: undefined });
      } else {
        await saveCareItem({ ...item, archivedAt: undefined, pausedUntil: undefined });
        remember(endPause(item, today));
      }
      sfx.play('place');
      haptics.tap();
      toast(`${item.title} is back in the kelp.`);
    } catch (error) {
      console.warn('[pet-goals] bringing a goal back was not saved', error);
      toast(saveProblem(error, NOT_SAVED));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Tucked away" headerExtra={
      <SegmentedControl label="Show" options={[{ value: 'resting', label: 'Resting' }, { value: 'away', label: 'Tucked away' }] as const} value={tab}
        onChange={(t) => nav.go(t === 'away' ? '/tucked?tab=away' : '/tucked', { replace: true })} />
    }>
      {items.length === 0 ? (!ready ? <Skeleton variant="card" lines={2} /> : tab === 'resting'
        ? <EmptyState icon="🛌" title="Nothing resting." />
        : <EmptyState icon="🌿" title="Nothing tucked away. Everything's out in the kelp." />
      ) : (
        <Card padded={false}>
          {items.map((i) => (
            <ListRow key={i.id} leading={i.icon} title={i.title} clamp={false}
              subtitle={tab === 'resting' ? `Back on ${formatLong(i.pausedUntil as string)}` : `Tucked away ${formatRelative(i.archivedAt ?? 0, now())}`}
              trailing={tab === 'resting'
                ? <Button size="sm" variant="secondary" aria-label={`Wake ${i.title} now`} onClick={() => void actions.wake(i)}>Wake now</Button>
                : <Button size="sm" variant="secondary" disabled={busy} aria-label={i.schedule.kind === 'once' ? `Plant ${i.title} again` : `Bring back ${i.title}`} onClick={() => void bringBack(i)}>{i.schedule.kind === 'once' ? 'Plant again' : 'Bring back'}</Button>} />
          ))}
        </Card>
      )}
    </Screen>
  );
}
