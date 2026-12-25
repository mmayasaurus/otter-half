// The editor of one key date (spec 3.6, 4.7).
import { useState, type ReactElement } from 'react';
import { haptics, sfx } from '@/core/fx';
import { Button, ChipGroup, EmojiPicker, Sheet, Stack, Switch, TextField, toast } from '@/core/ui';
import { RefChip, removeKeyDate, restoreKeyDate, saveKeyDate, useUs, WhoChips, type KeyDate, type KeyDateKind } from '@/kits/us-common-kit';
import { COPY } from '../content/copy';
import {
  ACTIVE_MAX, activeCount, canHideYear, canSave, dayProblem, draftOf, inputOf, KIND_LABELS, kindDefaults, kindOrder, looksForward, newDraft, TITLE_MAX, touch,
  twinOf, withKind, type People,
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

export function KeyDateSheet({ open, date, kind, dates, onClose }: {
  open: boolean;
  /** Null makes a new one. */
  date: KeyDate | null;
  /** The kind a new one starts as. */
  kind: KeyDateKind | null;
  dates: readonly KeyDate[];
  onClose(): void;
}): ReactElement {
  return (
    <Sheet open={open} onClose={onClose} title={date?.title ?? T.newTitle} size="full">
      <Editor key={date?.id ?? 'new'} date={date} kind={kind} dates={dates} onDone={onClose} />
    </Sheet>
  );
}

function Editor({ date, kind, dates, onDone }: { date: KeyDate | null; kind: KeyDateKind | null; dates: readonly KeyDate[]; onDone(): void }): ReactElement {
  const { me, partner, profile, today } = useUs();
  const people: People = { me: me.id, partner: partner?.id ?? null, partnerName: partner?.name ?? null };
  const order = kindOrder(profile.apartMode);
  const [draft, setDraft] = useState(() => (date ? draftOf(date, people) : newDraft(kind ?? order[0], people)));
  const [picking, setPicking] = useState(false);

  const problem = dayProblem(draft, today);
  const twin = twinOf(draft, dates);
  const full = !date && activeCount(dates) >= ACTIVE_MAX;

  const save = (): void => {
    saveKeyDate(inputOf(draft)).catch(complain('save'));
    sfx.play('pop');
    haptics.light();
    onDone();
  };

  return (
    <Stack gap={5} className="pb-3">
      {date?.from ? <RefChip target={date.from} /> : null}
      <ChipGroup<KeyDateKind>
        label={T.kind}
        options={order.map((k) => ({ value: k, label: KIND_LABELS[k] }))}
        value={draft.kind}
        onChange={(k) => setDraft((d) => withKind(d, k, people))}
      />
      <TextField
        label={T.name}
        value={draft.title}
        maxLength={TITLE_MAX}
        placeholder={kindDefaults(draft.kind, people).placeholder}
        autoComplete="off"
        onChange={(title) => setDraft((d) => ({ ...d, title }))}
      />
      <TextField
        label={T.day}
        type="date"
        min={looksForward(draft) ? today : undefined}
        value={draft.day}
        error={problem === 'past' ? T.past : problem === 'unreal' ? T.unreal : undefined}
        onChange={(day) => setDraft((d) => ({ ...d, day }))}
      />
      <Switch label={T.yearly} value={draft.yearly} onChange={(yearly) => setDraft((d) => touch(d, { yearly }))} />
      {canHideYear(draft) ? <Switch label={T.noYear} description={T.noYearHelper} value={draft.noYear} onChange={(noYear) => setDraft((d) => ({ ...d, noYear }))} /> : null}
      <Stack gap={1.5}>
        <span aria-hidden="true" className="text-sm font-bold text-ink-2">{T.whose}</span>
        <WhoChips label={T.whose} value={draft.who} onChange={(who) => setDraft((d) => touch(d, { who }))} />
      </Stack>
      <Stack gap={1.5}>
        <span aria-hidden="true" className="text-sm font-bold text-ink-2">{T.emoji}</span>
        <button
          type="button"
          aria-label={`${T.emoji}: ${draft.emoji}. Change`}
          className="grid size-14 place-items-center rounded-control bg-surface-2 text-3xl leading-none active:scale-95 motion-safe:transition-transform"
          onClick={() => setPicking(true)}
        >
          <span aria-hidden="true">{draft.emoji}</span>
        </button>
      </Stack>
      <Sheet open={picking} onClose={() => setPicking(false)} title={T.emoji} size="half">
        <EmojiPicker
          label={T.emoji}
          value={draft.emoji}
          onChange={(emoji) => {
            setDraft((d) => touch(d, { emoji }));
            setPicking(false);
          }}
        />
      </Sheet>
      <Stack gap={2}>
        {twin ? <p role="status" className="rounded-control bg-warn-soft px-4 py-3 text-sm font-bold text-ink">{T.twin(twin.title)}</p> : null}
        {full ? (
          <p role="status" className="rounded-control bg-surface-2 px-4 py-3 text-center text-ink-2">{T.full}</p>
        ) : (
          <Button block disabled={!canSave(draft, today)} onClick={save}>{twin ? T.addAnyway : T.save}</Button>
        )}
        {date ? (
          <Button
            block
            variant="ghost"
            onClick={() => {
              removeWithUndo(date);
              onDone();
            }}
          >
            {T.remove}
          </Button>
        ) : null}
      </Stack>
    </Stack>
  );
}
