// "Add to a list" (spec 3.11): things another feature handed over, and the choice of where they go.
import { useEffect, useState } from 'react';
import { useNav } from '@/core/nav';
import { sfx } from '@/core/fx';
import { Button, Chip, EmptyState, Screen, Section, Stack, cx, toast } from '@/core/ui';
import { RefChip, useHandoff } from '@/kits/us-common-kit';
import { count, nice } from '../content/copy';
import { useAllItems, useLists, useListsApp } from '../hooks';
import type { ListRowData } from '../hooks';
import { routes } from '../refs';

export function AddHandoff() {
  const { act } = useListsApp();
  const nav = useNav();
  const waiting = useHandoff('add-items');
  const { lists } = useLists();
  const { byList } = useAllItems();
  const [dropped, setDropped] = useState<ReadonlySet<number>>(new Set());
  const [picked, setPicked] = useState<string | null>(null);
  const none = waiting === null;
  const { go } = nav;
  useEffect(() => {
    if (!none) return;
    const timer = setTimeout(() => go(routes.home, { replace: true }), 600); // a draft may still be on its way in
    return () => clearTimeout(timer);
  }, [none, go]);
  if (!waiting) return <Screen title="Add to a list" />;

  const { items, listKind, from } = waiting.draft;
  const kept = items.filter((_, i) => !dropped.has(i));
  const touched = (l: ListRowData): number => Math.max(0, ...(byList.get(l.id) ?? []).map((r) => r.view.lastAdd));
  const targets = lists.filter((l) => l.data.archivedAt == null && (!listKind || l.data.kind === listKind)).sort((a, b) => touched(b) - touched(a));
  const target = picked === 'new' ? undefined : targets.find((l) => l.id === picked) ?? targets[0];

  const confirm = (): void => {
    if (!target) {
      const query = `?handoff=1&drop=${[...dropped].join(',')}`;
      nav.go(`${listKind === 'packing' ? routes.newPacking : routes.newList}${query}`);
      return;
    }
    act.add(target, kept.map((title) => ({ title })), { from: target.isPrivate ? undefined : from });
    waiting.done();
    sfx.play('success');
    nav.go(routes.list(target.id), { replace: true });
    toast(`Added ${count(kept.length, 'thing')}`, { icon: target.data.emoji });
  };
  const cancel = (): void => {
    waiting.done();
    nav.go(routes.home, { replace: true });
  };

  return (
    <Screen
      title="Add to a list" back={cancel}
      footer={<Button block disabled={kept.length === 0} onClick={confirm}>{target ? `Add ${count(kept.length, 'thing')}` : 'Name the new list'}</Button>}
    >
      <Stack gap={6}>
        {from && <div><RefChip target={from} /></div>}
        {kept.length === 0 ? <EmptyState compact icon="🫧" title="Nothing left to add" /> : (
          <div className="flex flex-wrap gap-2">
            {items.map((title, i) => dropped.has(i) ? null : (
              <Chip key={`${i}${title}`} onRemove={() => setDropped((d) => new Set(d).add(i))} removeLabel={`Leave out ${title}`}>{nice(title)}</Chip>
            ))}
          </div>
        )}
        <Section title="Where to">
          <div role="radiogroup" aria-label="Which list" className="flex flex-col gap-2">
            {[...targets.map((l) => ({ id: l.id, emoji: l.data.emoji, label: l.data.title, lock: l.isPrivate })), { id: 'new', emoji: '✨', label: 'New list', lock: false }].map((o) => {
              const on = o.id === (target?.id ?? 'new');
              return (
                <button
                  key={o.id} type="button" role="radio" aria-checked={on} onClick={() => setPicked(o.id)}
                  className={cx('flex min-h-14 items-center gap-3 rounded-card border-2 px-4 text-left font-bold text-ink', on ? 'border-primary bg-primary-soft' : 'border-line bg-surface')}
                >
                  <span aria-hidden="true" className="text-2xl">{o.emoji}</span><span className="min-w-0 flex-1 truncate">{o.label}</span>{o.lock && <span role="img" aria-label="Just you">🔒</span>}
                </button>
              );
            })}
          </div>
        </Section>
      </Stack>
    </Screen>
  );
}
