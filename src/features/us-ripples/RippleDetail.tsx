import { useEffect, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { markSeen, noteKey } from './actions';
import { COPY } from './catalog';
import { COLL } from './constants';
import { useInboxSweep, useRaft, useRows, useVisible, useWaterClock } from './hooks';
import { RippleCard } from './RippleCard';
import { seenKey, visibleTo } from './ripples';
import type { Ripple } from './types';

/** `/ripple/:id`: where a notification or a shared ripple opens. */
export function RippleDetail({ id }: { id: string }): ReactElement {
  const { me, partner } = useRaft();
  const nav = useNav();
  const visible = useVisible();
  const { rows, loading } = useRows<Ripple>(COLL.ripples);
  const at = useWaterClock(rows);
  const row = rows.find((r) => r.id === id);
  const showing = row != null && visibleTo(row.data, me.id, at);
  const landing = !showing ? null : row.data.from !== me.id ? seenKey.ripple(id) : row.data.answer ? seenKey.answer(id) : null;
  useInboxSweep(partner ? [noteKey.ripple(partner.id), noteKey.answer(partner.id)] : []);
  useEffect(() => {
    if (landing && visible) markSeen(me.id, [landing]);
  }, [landing, visible, me.id]);

  return (
    <Screen title="Ripple">
      {loading ? <Skeleton className="h-40 w-full" /> : row && showing ? <RippleCard key={id} row={row} detail /> : (
        <EmptyState icon="🌊" title={COPY.drifted} body={COPY.driftedBody} action={<Button onClick={() => nav.go('/', { replace: true })}>{COPY.backToPond}</Button>} />
      )}
    </Screen>
  );
}
