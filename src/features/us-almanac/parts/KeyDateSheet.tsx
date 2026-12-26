// The editor of one key date (spec 3.6, 4.7).
import { useState, type ReactElement } from 'react';
import { haptics, sfx } from '@/core/fx';
import { Button, ChipGroup, EmojiPicker, Sheet, Stack, Switch, TextField, toast } from '@/core/ui';
import { RefChip, removeKeyDate, restoreKeyDate, saveKeyDate, useUs, WhoChips, type KeyDate, type KeyDateKind } from '@/kits/us-common-kit';
import { COPY } from '../content/copy';
import {
  ACTIVE_MAX, activeCount, canHideYear, canSave, dayProblem, draftOf, inputOf, KIND_LABELS, kindDefaults, kindOrder, looksForward, TITLE_MAX, twinOf,
  type DateEdits, type People,
} from '../keyDateView';

const T = COPY.dates;
const complain = (what: string) => (error: unknown): void => console.error(`us-almanac: could not ${what} a date`, error);

/** Soft removal, with six seconds to think again. */
export function removeWithUndo(date: Pick<KeyDate, 'id'>): void {
  removeKeyDate(date.id).catch(complain('remove'));
  toast(T.removedToast, {
    duration: 6000,
    key: `us-almanac.removed.${date.id}`,
    action: { label: T.undo, onClick: () => void restoreKeyDate(date.id).catch(complain('restore')) },
  });
}

interface Shown {
  /** Null makes a new one. */
  date: KeyDate | null;
  /** The kind a new one starts as. */
  kind: KeyDateKind | null;
}

export function KeyDateSheet({ open, date, kind, dates, onClose }: Shown & { open: boolean; dates: readonly KeyDate[]; onClose(): void }): ReactElement {
  // While it slides away the sheet keeps showing what it had, though the address has already moved on. Each opening starts afresh.
  const [last, setLast] = useState<Shown & { open: boolean; turn: number }>({ open, date, kind, turn: 0 });
  if (open ? !last.open || last.date !== date || last.kind !== kind : last.open) {
    setLast(open ? { open, date, kind, turn: last.open ? last.turn : last.turn + 1 } : { ...last, open });
  }
  return <Editor key={`${last.turn}|${last.date?.id ?? 'new'}`} open={open} date={last.date} kind={last.kind} dates={dates} onDone={onClose} />;
}

function Editor({ open, date, kind, dates, onDone }: Shown & { open: boolean; dates: readonly KeyDate[]; onDone(): void }): ReactElement {
  const { me, partner, profile, today } = useUs();
  const people: People = { me: me.id, partner: partner?.id ?? null, partnerName: partner?.name ?? null };
  const order = kindOrder(profile.apartMode);
  const [startKind] = useState<KeyDateKind>(() => kind ?? order[0]);
  const [edits, setEdits] = useState<DateEdits>({});
  const [picking, setPicking] = useState(false);
  const edit = (patch: DateEdits): void => setEdits((e) => ({ ...e, ...patch }));

  // `date` is live: what my partner changes meanwhile shows here, except where I have already put something else.
  const draft = draftOf(date, edits, people, startKind);
  const problem = dayProblem(draft, today);
  const twin = twinOf(draft, dates);
  const full = !date && activeCount(dates) >= ACTIVE_MAX;

  const save = (): void => {
    const input = inputOf(draft, date, edits);
    if (input) saveKeyDate(input).catch(complain('save'));
    sfx.play('pop');
    haptics.light();
    onDone();
  };

  const footer = (
    <Stack gap={2}>
      {twin ? <p role="status" className="rounded-control bg-warn-soft px-4 py-2.5 text-sm font-bold text-ink">{T.twin(twin.title)}</p> : null}
      {full ? (
        <p role="status" className="rounded-control bg-surface-2 px-4 py-3 text-center text-ink-2">{T.full}</p>
      ) : (
        <Button block disabled={!canSave(draft, today)} onClick={save}>{twin ? T.addAnyway : T.save}</Button>
      )}
    </Stack>
  );

  return (
    <Sheet open={open} onClose={onDone} title={date?.title ?? T.newTitle} size="full" footer={footer}>
      <Stack gap={5} className="pb-3">
        {date?.from ? <RefChip target={date.from} /> : null}
        <ChipGroup<KeyDateKind>
          label={T.kind}
          options={order.map((k) => ({ value: k, label: KIND_LABELS[k] }))}
          value={draft.kind}
          onChange={(k) => edit({ kind: k })}
        />
        <div className="flex items-end gap-3">
          <button
            type="button"
            aria-label={`${T.emoji}: ${draft.emoji}. Change`}
            className="grid size-12 shrink-0 place-items-center rounded-control bg-tone-soft text-2xl leading-none active:scale-95 motion-safe:transition-transform"
            onClick={() => setPicking(true)}
          >
            <span aria-hidden="true">{draft.emoji}</span>
          </button>
          <div className="min-w-0 flex-1">
            <TextField
              label={T.name}
              value={draft.title}
              maxLength={TITLE_MAX}
              placeholder={kindDefaults(draft.kind, people).placeholder}
              autoComplete="off"
              onChange={(title) => edit({ title })}
            />
          </div>
        </div>
        <TextField
          label={T.day}
          type="date"
          min={looksForward(draft) ? today : undefined}
          value={draft.day}
          error={problem === 'past' ? T.past : problem === 'unreal' ? T.unreal : undefined}
          onChange={(day) => edit({ day })}
        />
        <Switch label={T.yearly} value={draft.yearly} onChange={(yearly) => edit({ yearly })} />
        {canHideYear(draft) ? <Switch label={T.noYear} description={T.noYearHelper} value={draft.noYear} onChange={(noYear) => edit({ noYear })} /> : null}
        <Stack gap={1.5}>
          <span aria-hidden="true" className="px-1 text-sm font-bold text-ink">{T.whose}</span>
          <WhoChips label={T.whose} value={draft.who} onChange={(who) => edit({ who })} />
        </Stack>
        {date ? (
          <Button
            variant="ghost"
            className="self-center"
            onClick={() => {
              removeWithUndo(date);
              onDone();
            }}
          >
            {T.remove}
          </Button>
        ) : null}
      </Stack>
      <Sheet open={picking} onClose={() => setPicking(false)} title={T.emoji} size="half">
        <EmojiPicker
          label={T.emoji}
          value={draft.emoji}
          onChange={(emoji) => {
            edit({ emoji });
            setPicking(false);
          }}
        />
      </Sheet>
    </Sheet>
  );
}
