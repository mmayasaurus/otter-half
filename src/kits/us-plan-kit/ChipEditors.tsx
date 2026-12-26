// The small sheets behind the bar's chips: one editor per kind, standard controls only, so nothing requires
// knowing the grammar. Every editor has the same two footer actions.
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Member } from '@/core/sdk';
import { Avatar, AvatarPair, Button, Chip, Sheet, Stepper, TextArea, TextField, cx } from '@/core/ui';
import { RepeatPicker } from './RepeatPicker';
import { endOf, minutesBetween } from './barModel';
import type { ChipValues } from './barModel';
import { BAR, EDITOR_TITLES } from './copy';
import { addDays, isLocalDay, nextWeekOf, weekendOf } from './days';
import { normalizeName } from './names';
import { resolveListHint } from './parse/quickAdd';
import type { LocalDay, QuickAddContext, QuickAddKind, QuickAddResult, RepeatRule, Unit, Who } from './types';

export interface EditorProps {
  /** false plays the closing animation */
  open: boolean;
  kind: QuickAddKind;
  mode: QuickAddContext['mode'];
  /** what the line means right now, chips included */
  result: QuickAddResult;
  /** the start day a repeat counts from */
  start: LocalDay;
  today: LocalDay;
  weekStartsOn: 0 | 1;
  lists: { id: string; name: string }[];
  me: Member;
  partner: Member | null;
  /** the chip comes from typed words, so it can be turned back into text */
  typed: boolean;
  /** the chip exists already (typed, set by hand or a default) */
  present: boolean;
  onSet<K extends QuickAddKind>(kind: K, value: ChipValues[K]): void;
  /** "Just text" or "Remove" */
  onDrop(): void;
  onClose(): void;
}

const UNIT_CHOICES: readonly Unit[] = ['g', 'kg', 'ml', 'l', 'pack', 'can', 'bottle', 'bag'];

/** Two to a row, or one below the other with large text. */
const HALF = 'min-w-[min(9rem,100%)] flex-1';

function unitStep(unit: Unit | undefined): number {
  if (unit === 'g' || unit === 'ml') return 50;
  return unit === 'kg' || unit === 'l' ? 0.5 : 1;
}

/** Sheet, footer and the two shared actions. */
function Frame({ p, onDone, children }: { p: EditorProps; onDone: () => void; children: ReactNode }) {
  return (
    <Sheet
      open={p.open}
      onClose={p.onClose}
      title={EDITOR_TITLES[p.kind]}
      footer={
        <div className="flex flex-wrap gap-3">
          {p.present && (
            <Button variant="ghost" className="shrink-0 whitespace-nowrap" onClick={p.onDrop}>
              {p.typed ? BAR.justText : BAR.remove}
            </Button>
          )}
          <Button className="min-w-28 flex-1" onClick={onDone}>
            {BAR.done}
          </Button>
        </div>
      }
    >
      {children}
    </Sheet>
  );
}

function QtyEditor(p: EditorProps) {
  const [qty, setQty] = useState(p.result.qty ?? 2);
  const [unit, setUnit] = useState<Unit | undefined>(p.result.unit);
  const step = unitStep(unit);
  const choices = unit && !UNIT_CHOICES.includes(unit) ? [...UNIT_CHOICES, unit] : UNIT_CHOICES;
  return (
    <Frame p={p} onDone={() => p.onSet('qty', unit ? { qty, unit } : { qty })}>
      <Stepper
        label={BAR.quantity}
        value={qty}
        min={Math.min(step, qty)}
        max={9999}
        step={step}
        formatValue={(n) => (unit ? `${n} ${unit}` : `×${n}`)}
        onChange={(n) => setQty(step === 1 ? n : Math.max(step, Math.round(n / step) * step))}
      />
      <div role="group" aria-label={BAR.units} className="mt-4 flex flex-wrap gap-2">
        <Chip selected={unit === undefined} onClick={() => setUnit(undefined)}>{BAR.noUnit}</Chip>
        {choices.map((u) => (
          <Chip key={u} selected={unit === u} onClick={() => setUnit(u)}>{u}</Chip>
        ))}
      </div>
    </Frame>
  );
}

function DayEditor(p: EditorProps) {
  const [day, setDay] = useState(p.result.day ?? p.start);
  const quick: [string, LocalDay][] = [
    [BAR.today, p.today], [BAR.tomorrow, addDays(p.today, 1)], [BAR.thisWeekend, weekendOf(p.today)],
    [BAR.nextWeek, nextWeekOf(p.today, p.weekStartsOn)],
  ];
  return (
    <Frame p={p} onDone={() => (isLocalDay(day) ? p.onSet('day', day) : p.onClose())}>
      <div className="grid grid-cols-2 gap-2">
        {quick.map(([label, d]) => {
          const on = p.present && p.result.day === d;
          return (
            <Button key={label} variant="secondary" className={on ? 'bg-primary-soft' : undefined} aria-pressed={on} onClick={() => p.onSet('day', d)}>
              {label}
            </Button>
          );
        })}
      </div>
      <TextField className="mt-4" type="date" label={BAR.otherDay} value={day} onChange={setDay} />
    </Frame>
  );
}

function TimeEditor(p: EditorProps) {
  const [time, setTime] = useState(p.result.time ?? '');
  const [end, setEnd] = useState(p.result.time && p.result.minutes ? endOf(p.result.time, p.result.minutes) : '');
  const done = () => {
    if (!/^\d{2}:\d{2}$/.test(time)) return p.onClose();
    const minutes = p.mode === 'event' && /^\d{2}:\d{2}$/.test(end) ? minutesBetween(time, end) : null;
    return p.onSet('time', minutes === null ? { time } : { time, minutes });
  };
  return (
    <Frame p={p} onDone={done}>
      <div className="flex flex-wrap gap-3">
        <TextField className={HALF} type="time" label={BAR.starts} value={time} onChange={setTime} />
        {p.mode === 'event' && <TextField className={HALF} type="time" label={BAR.ends} optional value={end} onChange={setEnd} />}
      </div>
    </Frame>
  );
}

function RepeatEditor(p: EditorProps) {
  const [rule, setRule] = useState<RepeatRule | undefined>(p.result.repeat);
  const done = () => {
    if (rule) p.onSet('repeat', { rule, from: p.start });
    else if (p.present) p.onDrop();
    else p.onClose();
  };
  return (
    <Frame p={p} onDone={done}>
      <RepeatPicker value={rule} onChange={setRule} allowAfterDone={p.mode === 'todo'} anchor={p.start} weekStartsOn={p.weekStartsOn} />
    </Frame>
  );
}

function WhoEditor(p: EditorProps) {
  const choices: { who: Who; label: string; face: ReactNode }[] = [
    { who: p.me.id, label: BAR.me, face: <Avatar member={p.me} size={56} decorative /> },
    ...(p.partner ? [{ who: p.partner.id, label: p.partner.name, face: <Avatar member={p.partner} size={56} decorative /> }] : []),
    { who: 'both', label: BAR.us, face: <AvatarPair members={[p.me, p.partner]} size={44} /> },
  ];
  return (
    <Frame p={p} onDone={p.onClose}>
      <div className="flex gap-3">
        {choices.map((c) => {
          const on = p.result.who === c.who;
          return (
            <button
              key={c.who}
              type="button"
              aria-pressed={on}
              onClick={() => p.onSet('who', c.who)}
              className={cx('flex min-h-28 min-w-0 flex-1 flex-col items-center justify-center gap-2 rounded-card border-2 px-2 py-3 font-extrabold text-ink',
                on ? 'border-primary bg-primary-soft' : 'border-line bg-surface')}
            >
              <span aria-hidden="true" className="grid h-14 place-items-center">{c.face}</span>
              <span className="max-w-full truncate">{c.label}</span>
            </button>
          );
        })}
      </div>
    </Frame>
  );
}

function ListEditor(p: EditorProps) {
  const chosen = p.result.listHint ? resolveListHint(p.result.listHint, p.lists) : null;
  return (
    <Frame p={p} onDone={p.onClose}>
      <div className="flex flex-wrap gap-2">
        {p.lists.map((l) => (
          <Chip key={l.id} selected={l.id === chosen} onClick={() => p.onSet('list', normalizeName(l.name))}>{l.name}</Chip>
        ))}
      </div>
    </Frame>
  );
}

function NoteEditor(p: EditorProps) {
  const [note, setNote] = useState(p.result.note ?? '');
  const done = () => {
    const text = note.trim();
    if (text !== '') p.onSet('note', text);
    else if (p.present) p.onDrop();
    else p.onClose();
  };
  return (
    <Frame p={p} onDone={done}>
      <TextArea label={BAR.note} value={note} onChange={setNote} maxLength={200} showCount autoFocus />
    </Frame>
  );
}

const EDITORS = { qty: QtyEditor, day: DayEditor, time: TimeEditor, repeat: RepeatEditor, who: WhoEditor, list: ListEditor, note: NoteEditor };

export function ChipEditor(p: EditorProps) {
  const Editor = EDITORS[p.kind];
  return <Editor {...p} />;
}
