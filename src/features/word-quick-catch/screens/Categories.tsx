// Packs and the couple's own categories (spec 3.6).
import { useState } from 'react';
import { Home, Pencil, Trash2 } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import type { Doc } from '@/core/sdk';
import { Badge, Button, Card, Chip, ListRow, Menu, Screen, Section, Skeleton, Switch, TextField, confirmDialog, promptDialog, toast } from '@/core/ui';
import { useRaftDay } from '@/kits/word-duo-kit';
import { OwnerBadge } from '@/kits/word-play-kit';
import { CUSTOM_MAX, CUSTOM_MAX_LEN } from '../config';
import { STARTERS, t } from '../data/strings';
import { checkCustom } from '../logic/custom';
import { PACK_ICON } from '../parts/bits';
import { addCustom, editCustom, removeCustom, useCustomCats, usePackSettings, usePacks } from '../store';
import type { CustomCatDoc } from '../types';

const SHOWN = 4;
const PROBLEM = { short: 'cats.short', double: 'cats.double', full: 'cats.full' } as const;

function OwnRow({ cat, others }: { cat: Doc<CustomCatDoc>; others: readonly string[] }) {
  const { text, by, on } = cat.data;
  const edit = async () => {
    const next = await promptDialog({
      title: 'Edit category', label: 'Category', initialValue: text, maxLength: CUSTOM_MAX_LEN, confirmLabel: 'Save',
      validate: (value) => {
        const check = checkCustom(value, others, false);
        return check.ok ? null : t(PROBLEM[check.reason]);
      },
    });
    if (next === null) return;
    const check = checkCustom(next, others, false);
    if (check.ok && check.text !== text) editCustom(cat.id, { text: check.text });
  };
  const remove = async () => {
    if (await confirmDialog({ title: 'Delete this category for both of you?', body: `"${text}"`, confirmLabel: 'Delete', cancelLabel: 'Keep it', danger: true })) removeCustom(cat.id);
  };
  return (
    <ListRow
      leading={<OwnerBadge owner={by} />} title={text} clamp={false}
      trailing={
        <span className="flex items-center gap-1">
          <Switch label={`Use "${text}"`} hideLabel value={on} onChange={(v) => editCustom(cat.id, { on: v })} />
          <Menu label={`Options for "${text}"`} items={[
            { label: 'Edit', icon: Pencil, onSelect: () => void edit() },
            { label: 'Delete', icon: Trash2, danger: true, onSelect: () => void remove() },
          ]} />
        </span>
      }
    />
  );
}

function Own() {
  const settings = usePackSettings();
  const { cats, loading } = useCustomCats();
  const { dayKey } = useRaftDay();
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const texts = cats.map((c) => c.data.text);
  const page = Math.floor(Date.parse(dayKey) / 86_400_000) % Math.ceil(STARTERS.length / SHOWN);
  const starters = STARTERS.slice(page * SHOWN, (page + 1) * SHOWN).filter((s) => checkCustom(s, texts, true).ok);
  const add = () => {
    const check = checkCustom(text, texts, true);
    if (!check.ok) return setProblem(t(PROBLEM[check.reason]));
    addCustom(check.text);
    sfx.play('pop');
    haptics.success();
    toast('In the pack.', { icon: '✍️' });
    setText('');
    setProblem(null);
  };
  return (
    <Section title="Your own">
      <div className="flex flex-col gap-4">
        <Card padded="sm"><Switch label="Use our own categories" value={settings.custom} onChange={settings.setCustom} /></Card>
        {cats.length >= CUSTOM_MAX ? <p role="status" className="text-ink-2">{t('cats.full')}</p> : (
          <div>
            <div className="flex items-start gap-2">
              <TextField
                className="min-w-0 flex-1" label="A new category" hideLabel placeholder={t('cats.placeholder')} value={text} error={problem ?? undefined}
                onChange={(v) => {
                  setText(v);
                  setProblem(null);
                }}
                onSubmit={add} maxLength={CUSTOM_MAX_LEN} autoComplete="off"
              />
              <Button disabled={text.trim() === ''} onClick={add}>Add</Button>
            </div>
            {starters.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Ideas to start from">
                {starters.map((s) => <Chip key={s} size="sm" icon="💡" onClick={() => setText(s)}>{s}</Chip>)}
              </div>
            )}
          </div>
        )}
        {loading ? <Skeleton lines={3} /> : cats.length === 0
          ? <p className="rounded-card border-2 border-dashed border-line-strong p-4 text-center text-balance text-ink-2">{t('empty.cats')}</p>
          : <Card padded={false}>{cats.map((c) => <OwnRow key={c.id} cat={c} others={cats.filter((x) => x.id !== c.id).map((x) => x.data.text)} />)}</Card>}
      </div>
    </Section>
  );
}

export function Categories() {
  const settings = usePackSettings();
  const { book, failed, retry } = usePacks();
  return (
    <Screen title="Categories" subtitle="Shared by both of you">
      <div className="mx-auto flex max-w-lg flex-col gap-6">
        <Section title="Packs">
          {failed ? <Button block variant="secondary" onClick={retry}>{t('packs.error')}</Button> : !book ? <Skeleton lines={7} /> : (
            <Card padded={false}>
              {book.packs.map(({ id, title, blurb }) => {
                const Icon = PACK_ICON[id];
                const on = settings.on.includes(id);
                const last = on && settings.on.length === 1;
                return (
                  <ListRow
                    key={id} clamp={false} leading={<span className="grid size-10 place-items-center rounded-control bg-tone-soft text-tone"><Icon size={20} strokeWidth={2.3} aria-hidden="true" /></span>}
                    title={title} subtitle={last ? t('setup.lastPack') : blurb}
                    trailing={
                      <span className="flex items-center gap-2">
                        <Badge label={`${book.cats[id].length} categories`}>{book.cats[id].length}</Badge>
                        <Switch label={title} hideLabel value={on} disabled={last} onChange={() => settings.toggle(id)} />
                      </span>
                    }
                  />
                );
              })}
            </Card>
          )}
          <Card padded="sm" className="mt-3"><Switch label="Our place" leading={Home} description={t('cats.home')} value={settings.home} onChange={settings.setHome} /></Card>
        </Section>
        <Own />
      </div>
    </Screen>
  );
}
