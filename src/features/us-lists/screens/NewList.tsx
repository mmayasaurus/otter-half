// A new list (spec 3.2, 4.12): what kind, what it is called, who sees it, and what to start from.
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Row, Screen, SegmentedControl, Select, Stack, Stepper, TextField, cx } from '@/core/ui';
import { useHandoff } from '@/kits/us-common-kit';
import { countableRate } from '../actions';
import { IconPick } from '../components/IconPick';
import { TagPicker } from '../components/Packing';
import { MAX_LIST_TITLE } from '../constants';
import { KINDS, kindMeta } from '../content/copy';
import { BARE_ESSENTIALS, TAG_PACKS } from '../content/packing.data';
import { STARTERS } from '../content/starters.data';
import { useListsApp, useTemplates } from '../hooks';
import type { AddInput } from '../logic/add';
import { bestTrip } from '../logic/packing';
import { instantiate, previewLine, starterPacking } from '../logic/templates';
import { dayMonth } from '../logic/todo';
import { routes } from '../refs';
import type { ListKind, TemplateItem, TripTag } from '../types';

interface Source { id: string; label: string; title: string; emoji: string; nights?: number | null; items: readonly TemplateItem[] }

/** Things handed over from another feature, minus the ones taken out on the way here (`?handoff=1&drop=0,3`). */
export function useHandedOver(): { items: AddInput[]; title?: string; kind?: ListKind; from?: NonNullable<ReturnType<typeof useHandoff<'add-items'>>>['draft']['from']; done(): void } | null {
  const { query } = useNav();
  const waiting = useHandoff('add-items');
  if (!waiting || query.get('handoff') !== '1') return null;
  const drop = new Set((query.get('drop') ?? '').split(',').filter(Boolean).map(Number));
  const { items, from, listKind } = waiting.draft;
  return { items: items.filter((_, i) => !drop.has(i)).map((title) => ({ title })), title: from?.title, kind: listKind, from, done: waiting.done };
}

export function NewList({ packing = false }: { packing?: boolean }) {
  const { act, me, partner } = useListsApp();
  const nav = useNav();
  const { templates } = useTemplates();
  const handed = useHandedOver();
  const wanted = nav.query.get('template') ?? '';
  const saved = useMemo(() => templates.filter((t) => t.data.source === 'saved'), [templates]);
  const given = saved.find((t) => t.id === wanted)?.data ?? templates.find((t) => t.id === wanted)?.data ?? STARTERS.find((s) => s.id === wanted);
  const [picked, setKind] = useState<ListKind | null>(null);
  const kind: ListKind = packing ? 'packing' : picked ?? given?.kind ?? handed?.kind ?? 'groceries';
  const meta = kindMeta(kind);

  const [typedTitle, setTitle] = useState<string | null>(null);
  const [pickedEmoji, setEmoji] = useState<string | null>(null);
  const [seen, setSeen] = useState<'both' | 'me'>('both');
  const [pickedSource, setSource] = useState<string | null>(null);
  const [nights, setNights] = useState(2);
  const [tags, setTags] = useState<TripTag[]>([]);

  const like = packing ? bestTrip(templates, tags) : null;
  const sources: Source[] = [];
  if (like) {
    const when = dayMonth(new Date(like.data.at).toISOString().slice(0, 10)).split(' ')[1];
    sources.push({ ...like.data, id: like.id, label: `Like last time: ${like.data.title} · ${like.data.nights ?? 0} nights · ${when}` });
  }
  if (packing) sources.push({ id: 'essentials', label: tags.length ? 'Bare essentials, plus the trip' : 'Bare essentials', title: '', emoji: '🧳', items: starterPacking(BARE_ESSENTIALS, TAG_PACKS, tags) });
  for (const t of templates) if (t.data.kind === kind && t.id !== like?.id && (t.data.source === 'saved' || t.id === wanted)) sources.push({ ...t.data, id: t.id, label: t.data.title });
  if (!packing) for (const s of STARTERS) if (s.kind === kind) sources.push({ ...s, label: s.title });
  const fallback = sources.some((s) => s.id === wanted) ? wanted : handed ? '' : packing ? sources[0].id : '';
  const source = sources.find((s) => s.id === (pickedSource ?? fallback));

  const title = typedTitle ?? (source?.title || handed?.title || (packing ? 'Trip' : meta.label)).slice(0, MAX_LIST_TITLE);
  const emoji = pickedEmoji ?? source?.emoji ?? meta.emoji;
  const isPrivate = partner !== null && seen === 'me';
  const items: AddInput[] = [
    ...(source ? instantiate({ items: [...source.items], nights: source.nights, kind }, {
      me: me.id, partner: isPrivate ? null : partner?.id ?? null, nights: packing ? nights : undefined, countableRate,
    }) : []),
    ...(handed?.items ?? []),
  ];

  const create = (): void => {
    const id = act.createList({
      kind, title: title.trim() || meta.label, emoji, isPrivate, trip: packing ? { nights, tags } : undefined, from: isPrivate ? undefined : handed?.from,
      templateId: source && templates.some((t) => t.id === source.id) ? source.id : undefined,
    }, items);
    handed?.done();
    sfx.play('success');
    nav.go(routes.list(id), { replace: true });
  };
  const choose = (k: ListKind): void => {
    sfx.play('tap');
    if (k === 'packing') {
      const query = nav.query.toString(); // a hand-over or a template comes along
      return nav.go(query ? `${routes.newPacking}?${query}` : routes.newPacking);
    }
    setKind(k);
    setSource(null);
    setEmoji(null);
  };

  return (
    <Screen
      title={packing ? 'Packing list' : 'New list'}
      footer={<Button block onClick={create} disabled={!title.trim()}>Create</Button>}
    >
      <Stack gap={6}>
        {!packing && (
          <div role="radiogroup" aria-label="What kind of list" className="grid grid-cols-2 gap-3">
            {KINDS.map((k) => (
              <button
                key={k.id} type="button" role="radio" aria-checked={kind === k.id} onClick={() => choose(k.id)}
                className={cx(
                  'flex min-h-28 flex-col items-start justify-between rounded-card border-2 p-3 text-left transition-colors active:scale-[0.98]',
                  kind === k.id ? 'border-primary bg-primary-soft' : 'border-line bg-surface',
                )}
              >
                <span aria-hidden="true" className="text-3xl leading-none">{k.emoji}</span>
                <span>
                  <span className="block font-display text-lg leading-tight font-semibold text-ink">{k.label}</span>
                  <span className="text-sm leading-tight font-semibold text-ink-2">{k.line}</span>
                </span>
              </button>
            ))}
          </div>
        )}
        <Row gap={3} align="end">
          <IconPick value={emoji} onChange={setEmoji} />
          <TextField label={packing ? 'Where to' : 'Name'} value={title} onChange={setTitle} maxLength={MAX_LIST_TITLE} className="min-w-0 flex-1" onSubmit={create} />
        </Row>
        {packing && (
          <>
            <Stepper label="Nights" value={nights} onChange={setNights} min={1} max={30} />
            <TagPicker value={tags} onChange={setTags} />
          </>
        )}
        {partner && (
          <Labelled label="Who sees it">
            <SegmentedControl
              label="Who sees it" value={seen} onChange={setSeen} block
              options={[{ value: 'both', label: 'Both of us' }, { value: 'me', label: 'Just me' }]}
            />
            {seen === 'me' && <p className="text-sm font-semibold text-ink-2">{partner.name}’s phone never hears about it. You can share it later.</p>}
          </Labelled>
        )}
        <Select
          label="Start from" value={source?.id ?? ''} onChange={setSource}
          options={[...(packing ? [] : [{ value: '', label: 'Blank' }]), ...sources.map((s) => ({ value: s.id, label: s.label })), ...(packing ? [{ value: '', label: 'Blank' }] : [])]}
        />
        {items.length > 0 && (
          <p aria-live="polite" className="rounded-control bg-surface-2 px-4 py-3 text-sm font-bold text-ink">
            {packing ? previewLine(items.length, nights, items.some((i) => i.perNight)) : `${items.length} things to begin with`}
          </p>
        )}
      </Stack>
    </Screen>
  );
}

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-extrabold text-ink-2">{label}</p>
      {children}
    </div>
  );
}
