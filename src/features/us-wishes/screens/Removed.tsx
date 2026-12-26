// Recently removed (spec 3.12). The shared drawer never mentions the stash, and the stash has its own behind the lid.
import type { ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Button, Card, EmptyState, ListRow, Screen, Section } from '@/core/ui';
import { useRecentlyRemoved } from '@/kits/us-plan-kit';
import { announce } from '../components/common';
import { hush } from '../components/stash';
import { COLL } from '../constants';
import { useWishesApp } from '../hooks';
import { restorePrivate, useRemovedIdeas } from '../private/store';
import { background, restoreDream, restoreGift, restoreWish } from '../store';
import type { Dream, GiftCard, Wish } from '../types';

interface Item { id: string; title: string; daysLeft: number }
function Drawer({ title, rows, onRestore }: { title?: string; rows: Item[]; onRestore(id: string): void }): ReactElement | null {
  if (rows.length === 0) return null;
  const list = (
    <Card padded={false}>
      {rows.map((r) => (
        <ListRow key={r.id} title={r.title} clamp={false} chevron={false} subtitle={`${r.daysLeft} ${r.daysLeft === 1 ? 'day' : 'days'} left`}
          trailing={<Button size="sm" variant="secondary" aria-label={`Restore ${r.title}`} onClick={() => { onRestore(r.id); announce('Restored'); }}>Restore</Button>} />
      ))}
    </Card>
  );
  return title ? <Section title={title}>{list}</Section> : list;
}

export function Removed(): ReactElement {
  const { me } = useWishesApp();
  const item = (r: { id: string; daysLeft: number; data: { title?: string } }): Item[] => (r.data.title ? [{ id: r.id, title: r.data.title, daysLeft: r.daysLeft }] : []);
  const dreams = useRecentlyRemoved<Dream>(COLL.dreams).flatMap(item);
  const wishes = useRecentlyRemoved<Wish>(COLL.wishes).filter((r) => r.data.by === me.id).flatMap(item);
  const gifts = useRecentlyRemoved<GiftCard>(COLL.gifts).filter((r) => r.data.by === me.id).flatMap(item);
  return (
    <Screen title="Recently removed" subtitle="Kept for 30 days">
      <div className="flex flex-col gap-5 pb-6">
        {dreams.length + wishes.length + gifts.length === 0 && <Nothing />}
        <Drawer title="Dreams" rows={dreams} onRestore={(id) => background(restoreDream(id))} />
        <Drawer title="My wishes" rows={wishes} onRestore={(id) => background(restoreWish(me.id, id))} />
        <Drawer title="My gift cards" rows={gifts} onRestore={(id) => background(restoreGift(me.id, id))} />
      </div>
    </Screen>
  );
}

export function RemovedIdeas(): ReactElement {
  const { back } = useNav();
  const rows = useRemovedIdeas();
  return (
    <Screen title="Recently removed" subtitle="Kept for 30 days" back={back}>
      {rows.length === 0 ? <Nothing /> : <Drawer rows={rows} onRestore={(id) => hush(restorePrivate(id))} />}
    </Screen>
  );
}
const Nothing = (): ReactElement => <EmptyState title="Nothing here" body="What you remove can be put back for 30 days." />;
