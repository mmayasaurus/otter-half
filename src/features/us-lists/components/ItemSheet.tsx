// Everything about one row (spec 3.4). Text fields save when they lose focus or the sheet closes; the rest at once.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, CalendarPlus, Flag, Hand, Star, Trash2 } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { now } from '@/core/sdk';
import { Button, Chip, Row, Select, Sheet, Stack, Stepper, Switch, TextArea, TextField, formatDay } from '@/core/ui';
import { RefChip, WhoChips, canHandoff, handoff } from '@/kits/us-common-kit';
import { RepeatPicker, firstOccurrence, useLosingEdit } from '@/kits/us-plan-kit';
import { COLL, MAX_NOTE, MAX_TITLE, MAX_UNIT } from '../constants';
import { nice } from '../content/copy';
import { useBuys, useListsApp } from '../hooks';
import type { ListRowData } from '../hooks';
import { stepOf } from '../logic/amounts';
import { isHeld } from '../logic/dibs';
import type { ItemRow } from '../logic/itemState';
import { SECTION_META, mergeSectionOrder } from '../logic/sections';
import { movePatch } from '../logic/todo';
import { itemRef } from '../refs';
import { useName } from './bits';

/** far beyond any shop, in grams or in things */
const MOST = 99_999;

export interface ItemSheetProps {
  list: ListRowData;
  row: ItemRow;
  open: boolean;
  onClose(): void;
  /** the row's neighbours in its group, itself included; empty when its place is decided by dates */
  group: readonly ItemRow[];
  onRemove(row: ItemRow): void;
  onFlare(row: ItemRow): void;
  onDibs(row: ItemRow): void;
  /** a grocery rename can move the row to another document */
  onMoved(id: string): void;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-extrabold text-ink-2">{label}</p>
      {children}
    </div>
  );
}

export function ItemSheet({ list, row, open, onClose, group, onRemove, onFlare, onDibs, onMoved }: ItemSheetProps) {
  const { act, me, partner, today, weekStartsOn } = useListsApp();
  const name = useName();
  const { data, view } = row;
  const { kind } = list.data;
  const shared = !list.isPrivate && partner !== null;
  const [title, setTitle] = useState(data.title);
  const [note, setNote] = useState(data.note ?? '');
  const [unit, setUnit] = useState(view.unit ?? '');
  const typing = useRef<'title' | 'note' | 'unit' | null>(null);
  // The partner's edits show up here too, unless this very field is being typed in.
  useEffect(() => {
    if (typing.current !== 'title') setTitle(data.title);
  }, [data.title]);
  useEffect(() => {
    if (typing.current !== 'note') setNote(data.note ?? '');
  }, [data.note]);
  useEffect(() => {
    if (typing.current !== 'unit') setUnit(view.unit ?? '');
  }, [view.unit]);
  const { losing, restore } = useLosingEdit(COLL.items, row.id, 'note');
  const buys = useBuys(list.isPrivate);
  const starred = buys.some((b) => b.data.norm === data.norm && b.data.star === true);

  const saveTitle = (): void => {
    typing.current = null;
    const id = act.rename(list, row, title);
    if (id !== row.id) onMoved(id);
    if (!title.trim()) setTitle(data.title);
  };
  const saveNote = (): void => {
    typing.current = null;
    if (note.trim() !== (data.note ?? '')) act.setNote(row, note);
  };
  const saveUnit = (): void => {
    typing.current = null;
    if (unit.trim() !== (view.unit ?? '')) act.setUnit(row, unit);
  };
  const close = (): void => {
    if (typing.current === 'title') saveTitle();
    else if (typing.current === 'note') saveNote();
    else if (typing.current === 'unit') saveUnit();
    onClose();
  };
  const at = group.findIndex((r) => r.id === row.id);
  const shift = (by: -1 | 1): void => {
    haptics.light();
    act.place(list, row, group.filter((r) => r.id !== row.id), at + by);
  };
  const held = isHeld(data.dibs, now());
  const mine = held && data.dibs?.by === me.id;
  const adders = view.adders.map(name);
  const amount = { qty: view.qty ?? 1, unit: view.unit };

  return (
    <Sheet
      open={open}
      onClose={close}
      title={nice(data.title)}
      footer={
        <p className="text-center text-sm font-semibold text-ink-2">
          Added by {adders.join(' and ')} · {formatDay(view.lastAdd, now())}
        </p>
      }
    >
      <Stack gap={5}>
        <TextField
          label="Name" value={title} maxLength={MAX_TITLE} enterKeyHint="done"
          onChange={(v) => {
            typing.current = 'title';
            setTitle(v);
          }}
          onBlur={saveTitle} onSubmit={saveTitle}
        />
        {(kind === 'groceries' || kind === 'packing') && (
          <Row gap={3} align="end">
            <div className="shrink-0">
              <Stepper
                label="How many" value={amount.qty} min={stepOf(amount, -1) ? 0 : amount.qty} max={MOST} inline={false}
                onChange={(v) => act.bump(row, v > amount.qty ? 1 : -1)}
              />
            </div>
            <TextField
              label="Unit" value={unit} maxLength={MAX_UNIT} placeholder="kg, pack…" className="min-w-0 flex-1" optional
              onChange={(v) => {
                typing.current = 'unit';
                setUnit(v);
              }}
              onBlur={saveUnit} onSubmit={saveUnit}
            />
          </Row>
        )}
        {kind === 'todo' && (
          <>
            {partner && (
              <Field label="Who">
                <div className="flex flex-wrap items-center gap-2">
                  <WhoChips value={data.who ?? ''} onChange={(who) => act.patchItem(row.id, { who })} label="Who" />
                  <Chip selected={data.who == null} onClick={() => act.patchItem(row.id, { who: null })}>Whoever</Chip>
                </div>
              </Field>
            )}
            <Row gap={3} align="end">
              <TextField
                label="Day" type="date" value={data.due ?? ''} className="min-w-0 flex-1"
                onChange={(due) => act.patchItem(row.id, movePatch(data, due || (data.repeat ? firstOccurrence(data.repeat, today) : null)))}
              />
              <TextField label="Time" type="time" value={data.time ?? ''} className="w-32" onChange={(time) => act.patchItem(row.id, { time: time || null })} />
            </Row>
            <Field label="Repeat">
              <RepeatPicker
                value={data.repeat ?? undefined}
                allowAfterDone
                anchor={data.due ?? today}
                weekStartsOn={weekStartsOn}
                onChange={(repeat) => act.patchItem(row.id, {
                  // A merge would mix the old rule's fields into the new one; the row's rule is replaced whole.
                  repeat: repeat ? { ...Object.fromEntries(Object.keys(data.repeat ?? {}).map((k) => [k, null])), ...repeat } : null,
                  turn: null,
                  ...(repeat && !data.due ? { due: firstOccurrence(repeat, today) } : {}),
                })}
              />
            </Field>
          </>
        )}
        {kind === 'groceries' && (
          <Select
            label="Section" value={data.section ?? 'other'}
            options={mergeSectionOrder(list.data.sectionOrder).map((id) => ({ value: id, label: `${SECTION_META[id].emoji} ${SECTION_META[id].label}` }))}
            onChange={(section) => {
              haptics.light();
              act.setSection(list, row, section);
            }}
            hint={list.isPrivate ? undefined : 'Next time, it lands there by itself.'}
          />
        )}
        {kind === 'packing' && (
          <>
            {partner && (
              <Field label="Who packs it">
                <WhoChips value={data.col ?? me.id} onChange={(col) => act.setPane(list, row, col)} label="Who packs it" />
              </Field>
            )}
            <Switch
              label="Scales with nights" description="Longer trip, more of these." value={data.perNight === true}
              onChange={(perNight) => act.patchItem(row.id, { perNight })}
            />
          </>
        )}
        <TextArea
          label="Note" value={note} maxLength={MAX_NOTE} minRows={2} optional
          onChange={(v) => {
            typing.current = 'note';
            setNote(v);
          }}
          onBlur={saveNote}
        />
        {losing && (
          <Chip onClick={() => void restore()}>{losing.mine ? 'Restore your note' : `Restore ${partner?.name ?? 'your partner'}’s note`}</Chip>
        )}
        {kind === 'groceries' && (
          <Switch
            label="Staple" leading={<Star aria-hidden="true" className="size-5" />} description="Keeps it one tap away on the Staples grid." value={starred}
            onChange={(on) => {
              sfx.play('tap');
              act.star(data.title, data.section ?? 'other', list.isPrivate, on);
            }}
          />
        )}
        {data.from && <div><RefChip target={data.from} /></div>}
        <div className="flex flex-wrap gap-2 *:grow *:basis-[45%]">
          {shared && (!held || mine) && (
            <Button variant={mine ? 'secondary' : 'primary'} size="sm" icon={<Hand />} onClick={() => onDibs(row)}>
              {mine ? 'Let it go' : kind === 'packing' ? 'I’ll bring it' : 'I’ve got this'}
            </Button>
          )}
          {shared && kind !== 'packing' && !data.flare && (
            <Button variant="secondary" size="sm" icon={<Flag />} onClick={() => onFlare(row)}>Flare this</Button>
          )}
          {kind === 'todo' && canHandoff('us-calendar', 'new-event') && (
            <Button
              variant="secondary" size="sm" icon={<CalendarPlus />}
              onClick={() => {
                close();
                handoff({ to: 'us-calendar', action: 'new-event', draft: { title: data.title, day: data.due ?? undefined, from: list.isPrivate ? undefined : itemRef(row.id, data.title, list.data.emoji) } });
              }}
            >
              On the calendar
            </Button>
          )}
          {at >= 0 && group.length > 1 && (
            <>
              <Button variant="secondary" size="sm" icon={<ArrowUp />} disabled={at === 0} onClick={() => shift(-1)}>Move up</Button>
              <Button variant="secondary" size="sm" icon={<ArrowDown />} disabled={at === group.length - 1} onClick={() => shift(1)}>Move down</Button>
            </>
          )}
          <Button variant="ghost" size="sm" className="basis-full!" icon={<Trash2 />} onClick={() => onRemove(row)}>Remove</Button>
        </div>
      </Stack>
    </Sheet>
  );
}
