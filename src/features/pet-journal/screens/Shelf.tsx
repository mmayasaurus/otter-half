import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { Shuffle } from 'lucide-react';
import { useNav } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { now } from '@/core/sdk';
import { useToday } from '@/core/services';
import { Button, Card, EmptyState, IconButton, ListRow, Screen, Skeleton, Stack, formatDay } from '@/core/ui';
import { usePrompts } from '../content/load';
import { shelfInfo } from '../content/shelves';
import { answeredIn } from '../logic/pages';
import { shelfOrder } from '../logic/pick';
import { monthOf } from '../logic/weeks';
import { useLaunch } from '../query';
import { useRecentPages } from '../store';
import type { Who } from '../store';
import type { ShelfId } from '../types';
import { ShelfMark } from '../ui/ShelfGlyph';

export default function Shelf({ who, shelf }: { who: Who; shelf: ShelfId }): ReactNode {
  const nav = useNav();
  const { carry } = useLaunch();
  const { prompts, failed, retry } = usePrompts();
  const { pages } = useRecentPages();
  const month = monthOf(useToday());
  const info = shelfInfo(shelf);
  const answered = useMemo(() => answeredIn(pages), [pages]);
  const order = useMemo(() => (prompts ? shelfOrder(prompts, shelf, answered, `${who.me.id}:${month}`) : null), [prompts, shelf, answered, who.me.id, month]);
  const open = (id: string): void => nav.go(carry(`/write/${id}`));
  const pick = (): void => {
    const pool = order?.fresh.length ? order.fresh : order?.done ?? [];
    if (pool.length) open(pool[Math.floor(Math.random() * pool.length)].id);
  };
  return (
    <Screen title={info.name} subtitle={info.blurb} actions={<IconButton label="Pick one for me" icon={<Shuffle size={22} strokeWidth={2.4} />} onClick={pick} disabled={!order} />}>
      {failed && <EmptyState icon="🌾" title="The questions are out of reach" body="They need a moment of connection the first time." action={<Button onClick={retry}>Try again</Button>} />}
      {!order && !failed && <Skeleton className="h-64 rounded-card" />}
      {order && (
        <Stack gap={4}>
          <Card padded={false}>
            {order.fresh.map((p) => <ListRow key={p.id} clamp={false} title={p.text} chevron onClick={() => open(p.id)} />)}
            {order.done.map((p) => <ListRow key={p.id} clamp={false} title={p.text} subtitle={`last answered ${formatDay(answered[p.id], now())}`} chevron onClick={() => open(p.id)} />)}
          </Card>
          {shelf === 'settle' && getFeature('pet-calm') && (
            <Card padded={false}><ListRow leading={<ShelfMark shelf="settle" size={40} />} clamp={false} title="For rough moments, Still Water keeps a shelf called In the Lee." chevron onClick={() => nav.open('pet-calm', '/?shelf=lee&from=pet-journal')} /></Card>
          )}
        </Stack>
      )}
    </Screen>
  );
}
