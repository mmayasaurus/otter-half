// The 30-day drawer (spec 3.9).
import { now } from '@/core/sdk';
import { sfx } from '@/core/fx';
import { Button, Card, EmptyState, ListRow, Screen, formatRelative } from '@/core/ui';
import { useRecentlyRemoved } from '@/kits/us-plan-kit';
import { COLL } from '../constants';
import { nice } from '../content/copy';
import { useListsApp, useLists } from '../hooks';
import { itemView } from '../logic/itemState';
import type { ItemDoc, ListDoc } from '../types';

/** The kit's drawer wants plain optional marks; a stored null is already gone by the time it is read. */
type Gone<T> = Omit<T, 'deletedAt' | 'deletedBy'> & { deletedAt?: number; deletedBy?: string };

export function Removed() {
  const { act } = useListsApp();
  const { lists } = useLists();
  const goneLists = useRecentlyRemoved<Gone<ListDoc>>(COLL.lists);
  const goneItems = useRecentlyRemoved<Gone<ItemDoc>>(COLL.items);
  const home = new Map([...lists.map((l) => [l.id, l.data.title] as const), ...goneLists.map((l) => [l.id, l.data.title] as const)]);
  const rows = [
    ...goneLists.filter((l) => l.data.kind && l.data.title).map((l) => ({ key: `l${l.id}`, icon: l.data.emoji, title: l.data.title, sub: 'List', at: l.deletedAt, back: () => act.restoreList(l.id) })),
    // Renamed rows live on under their new name, and a row added again since is not gone at all.
    ...goneItems.filter((i) => !i.data.movedTo && itemView(i.data)?.removed && home.has(i.data.listId)).map((i) => ({
      key: `i${i.id}`, icon: '•', title: nice(i.data.title), sub: home.get(i.data.listId) ?? '', at: i.deletedAt, back: () => act.restoreItem(i.id),
    })),
  ].sort((a, b) => b.at - a.at);
  return (
    <Screen title="Recently removed">
      {rows.length === 0 ? <EmptyState icon="🫧" title="Nothing here" body="Removed things rest here for 30 days." /> : (
        <Card padded={false} className="divide-y divide-line overflow-hidden">
          {rows.map((r) => (
            <ListRow
              key={r.key} leading={<span aria-hidden="true" className="inline-block w-7 text-center text-xl">{r.icon}</span>} title={r.title} subtitle={`${r.sub} · ${formatRelative(r.at, now())}`}
              trailing={
                <Button
                  size="sm" variant="secondary" aria-label={`Bring back ${r.title}`}
                  onClick={() => {
                    sfx.play('pop');
                    r.back();
                  }}
                >
                  Bring back
                </Button>
              }
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}
