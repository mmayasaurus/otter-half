// A laugh on its own screen (spec 3.4 point 5, 4.7): the words, whether it floats back up, and inline editing.
import { useState, type ReactElement } from 'react';
import { haptics } from '@/core/fx';
import { useCollection } from '@/core/sdk';
import { Button, Chip, ChipGroup, Skeleton, Switch, TextArea, TextField, toast } from '@/core/ui';
import type { Keepsake } from '@/kits/us-common-kit';
import { COPY } from './copy';
import { useAbout, useDriftwood } from './hooks';
import { takeIntent } from './intent';
import { isAuthor, laughTitle, parseDay } from './logic';
import { COLL, CREDIT_MAX, LAUGH_MAX, LAUGH_TYPES, type Laugh, type LaughType, type VaultEntry } from './model';
import { editLaugh, report, setMuted } from './store';

export const TYPE_OPTIONS = (Object.keys(LAUGH_TYPES) as LaughType[]).map((value) => ({ value, label: LAUGH_TYPES[value].label, icon: LAUGH_TYPES[value].emoji }));

export function LaughBlock({ k, hasPhoto }: { k: Keepsake; hasPhoto: boolean }): ReactElement {
  const { laughs, ctx } = useDriftwood();
  const { meta } = useAbout(k.id);
  const { loading } = useCollection<VaultEntry>(COLL.vault);
  const [editing, setEditing] = useState(() => takeIntent(k.id, 'edit'));
  const entry = laughs.find((l) => l.id === k.source.id);
  if (!entry) return loading ? <Skeleton variant="text" lines={2} /> : <h2 className="font-display text-[1.75rem] font-semibold leading-tight text-ink">{k.title}</h2>;
  if (editing && isAuthor(k, meta, ctx.me.id)) return <LaughEditor entry={entry} hasPhoto={hasPhoto} onDone={() => setEditing(false)} />;
  const type = LAUGH_TYPES[entry.type] ?? LAUGH_TYPES.joke;
  const floats = entry.muted !== true;
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-card bg-shell-soft p-5">
        <h2 className="whitespace-pre-line break-words font-display text-[1.6rem] font-semibold leading-snug text-ink">{entry.type === 'quote' || !entry.text ? laughFull(entry) : entry.text}</h2>
        {entry.credit ? <p className="mt-2 font-semibold text-ink-2">said by {entry.credit}</p> : null}
        <p className="mt-3 w-fit rounded-pill bg-surface px-3 py-1.5 text-sm font-bold text-ink"><span aria-hidden="true">{type.emoji}</span> {type.label}</p>
      </div>
      <Switch
        label={floats ? 'Resurfaces now and then' : 'Stays in the vault'} description={floats ? 'On a quiet day this one may float back up, for both of you.' : "It won't float back up by itself, for either of you."} value={floats}
        onChange={(on) => { setMuted(entry.id, !on).catch(report('changing a laugh')); }}
      />
    </div>
  );
}
/** The whole quote in its marks; laughTitle() shortens for lists. */
const laughFull = (entry: Laugh): string => (entry.text ? `“${entry.text}”` : laughTitle(entry));

function LaughEditor({ entry, hasPhoto, onDone }: { entry: Laugh; hasPhoto: boolean; onDone(): void }): ReactElement {
  const { ctx } = useDriftwood();
  const [type, setType] = useState(entry.type);
  const [text, setText] = useState(entry.text);
  const [credit, setCredit] = useState(entry.credit ?? '');
  const [day, setDay] = useState(entry.day);
  const save = async (): Promise<void> => {
    try {
      if (!(await editLaugh(entry, hasPhoto, { type, text, credit, day: day > ctx.today ? ctx.today : day }))) return;
      haptics.light();
      onDone();
    } catch (e) {
      report('changing a laugh')(e);
      toast(COPY.notKept, { tone: 'warn' });
    }
  };
  return (
    <form className="flex flex-col gap-4 rounded-card border border-line bg-surface p-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <ChipGroup label="What is it" options={TYPE_OPTIONS} value={type} onChange={setType} />
      {type === 'quote' ? <CreditField value={credit} onChange={setCredit} /> : null}
      <TextArea label="The laugh" value={text} maxLength={LAUGH_MAX} minRows={2} maxRows={6} onChange={setText} />
      <TextField label="When was this?" type="date" max={ctx.today} value={day} onChange={(v) => { if (parseDay(v)) setDay(v); }} />
      <div className="flex gap-2">
        <Button variant="ghost" onClick={onDone}>Never mind</Button>
        <Button type="submit" block disabled={!text.trim() && !hasPhoto}>Save</Button>
      </div>
    </form>
  );
}

export function CreditField({ value, onChange }: { value: string; onChange(v: string): void }): ReactElement {
  const { ctx } = useDriftwood();
  return (
    <div className="flex flex-col gap-2">
      <TextField label="Said by" value={value} maxLength={CREDIT_MAX} autoComplete="off" onChange={onChange} />
      <div className="flex flex-wrap gap-2">
        {[ctx.me, ctx.partner].map((m) => (m ? <Chip key={m.id} selected={value.trim() === m.name} onClick={() => onChange(m.name.slice(0, CREDIT_MAX))}>{m.name}</Chip> : null))}
      </div>
    </div>
  );
}
