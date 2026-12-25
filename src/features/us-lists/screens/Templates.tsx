// Templates (spec 3.8): what the two of you saved, the last trips, and a few starters.
import type { ReactNode } from 'react';
import { useState } from 'react';
import { EllipsisVertical, PencilLine, Trash2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Button, Card, ListRow, Menu, Screen, Section, Sheet, Stack, promptDialog, toast } from '@/core/ui';
import { MAX_LIST_TITLE } from '../constants';
import { count, kindMeta, nice } from '../content/copy';
import { STARTERS } from '../content/starters.data';
import { useListsApp, useTemplates } from '../hooks';
import { qtyLabel } from '../logic/itemState';
import { routes } from '../refs';
import type { ListKind, TemplateItem } from '../types';

interface Shown { id: string; title: string; emoji: string; kind: ListKind; items: readonly TemplateItem[]; nights?: number | null }

export function Templates() {
  const { act } = useListsApp();
  const nav = useNav();
  const { templates } = useTemplates();
  const [peek, setPeek] = useState<{ what: Shown; open: boolean } | null>(null);
  const use = (t: Shown): void => nav.go(`${t.kind === 'packing' ? routes.newPacking : routes.newList}?template=${encodeURIComponent(t.id)}`);
  const rename = async (t: Shown): Promise<void> => {
    const title = await promptDialog({ title: 'Rename template', label: 'Name', initialValue: t.title, maxLength: MAX_LIST_TITLE });
    if (title?.trim()) act.renameTemplate(t.id, title);
  };
  const remove = (t: Shown): void => {
    const undo = act.removeTemplate(t.id);
    toast(`${t.title} removed`, { icon: '🫧', action: { label: 'Undo', onClick: undo } });
  };
  const rows = (list: readonly Shown[], own: boolean): ReactNode => (
    <Card padded={false} className="overflow-hidden">
      {list.map((t) => (
        <div key={t.id} className="flex items-center border-line not-first:border-t">
          <ListRow
            className="min-w-0 flex-1" leading={<span aria-hidden="true" className="text-2xl">{t.emoji}</span>} title={t.title}
            subtitle={`${kindMeta(t.kind).label} · ${count(t.items.length, 'thing')}${t.nights ? ` · ${count(t.nights, 'night')}` : ''}`}
            onClick={() => setPeek({ what: t, open: true })}
          />
          <Button size="sm" variant="secondary" className="mr-1" aria-label={`Use ${t.title}`} onClick={() => use(t)}>Use</Button>
          {own ? (
            <Menu
              label={`Options for ${t.title}`} icon={<EllipsisVertical />}
              items={[
                { label: 'Rename', icon: <PencilLine />, onSelect: () => void rename(t) },
                { label: 'Remove', icon: <Trash2 />, danger: true, onSelect: () => remove(t) },
              ]}
            />
          ) : <span className="w-2" />}
        </div>
      ))}
    </Card>
  );
  const flat = templates.map((t) => ({ ...t.data, id: t.id }));
  const saved = flat.filter((t) => t.source === 'saved');
  const trips = flat.filter((t) => t.source === 'trip');
  return (
    <Screen title="Templates">
      <Stack gap={6}>
        <Section title="Saved by you two">
          {saved.length ? rows(saved, true) : <p className="px-1 font-semibold text-ink-2">Save any list as a template from its ⋯ menu.</p>}
        </Section>
        {trips.length > 0 && <Section title="Last trips">{rows(trips, true)}</Section>}
        <Section title="Starters">{rows(STARTERS, false)}</Section>
      </Stack>
      <Sheet
        open={peek?.open ?? false} onClose={() => setPeek((p) => (p ? { ...p, open: false } : p))} title={peek ? `${peek.what.emoji} ${peek.what.title}` : ''}
        footer={peek && <Button block onClick={() => use(peek.what)}>Use this one</Button>}
      >
        <ul className="divide-y divide-line">
          {peek?.what.items.map((i, n) => (
            <li key={`${n}${i.title}`} className="flex justify-between gap-3 py-2 font-semibold text-ink">
              <span className="min-w-0 break-words">{nice(i.title)}</span><span className="nums shrink-0 text-ink-2">{qtyLabel({ qty: i.qty, unit: i.unit })}</span>
            </li>
          ))}
        </ul>
      </Sheet>
    </Screen>
  );
}
