import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, Chip, ChipGroup, SegmentedControl, Select, Switch, TextArea, TextField, cx, toast } from '@/core/ui';
import {
  CUSTOM_FIELD_MAX, CUSTOM_MIN_LEN, DEPTH_NAMES, MAX_WAITING_BOTTLES, TOPICS, TOPIC_LABELS,
} from '../constants';
import { definedMaxLen } from '../defineDeck';
import { cleanText, textLength, textLimit } from '../logic/custom';
import { useRuntime } from '../runtime';
import { updateBottle } from '../store/customStore';
import type { BottleSlot, CustomCard, Depth, Setting, Topic } from '../types';
import { useCustomCards } from '../useCustomCards';
import { BottleGlyph } from './glyphs';
import { isLargeText } from './largeText';

interface Draft { text: string; extra: Record<string, string>; sealed: boolean; depth: Depth; setting: Setting; topics: Topic[] }

const draftOf = (c?: CustomCard): Draft => ({
  text: c?.text ?? '', extra: { ...c?.extra }, sealed: c?.sealed ?? true,
  depth: c?.tags?.depth ?? 2, setting: c?.tags?.setting ?? 'anywhere', topics: [...(c?.tags?.topics ?? [])],
});

const DEPTHS = ([1, 2, 3, 4] as const).map((d) => ({ value: String(d), label: DEPTH_NAMES[d] }));
const SETTINGS: { value: Setting; label: string }[] = [
  { value: 'anywhere', label: 'Anywhere' }, { value: 'together', label: 'Together' }, { value: 'apart', label: 'Apart' },
];
const TOO_SHORT = "A few more words and it's a card.";
const TOO_MANY = 'Thirty bottles are already drifting. Let a few wash up first.';
const DECK_FULL = 'This deck is full of bottles. Remove one of yours to make room.';

/** What a screen reader is told about the room left: only at 20, 10 and 0, never on every key. */
function roomLeft(left: number): string {
  if (left < 0) return 'Too long';
  if (left === 0) return 'No characters left';
  if (left <= 10) return '10 characters left';
  if (left <= 20) return '20 characters left';
  return '';
}

interface EditorProps {
  slot: BottleSlot;
  onSaved?: () => void;
  /** The slot's fields by key as they stand, at first and after every change: for a preview. Untouched ones are missing. */
  onDraft?: (fields: Record<string, string>) => void;
}

/** Write a card for your partner to be dealt some day, or change one (`editId`). */
export function BottleEditor({ slot, editId, onSaved, onDraft }: EditorProps & { editId?: string }) {
  const { mine } = useCustomCards(slot.deckId);
  const editing = editId ? mine.find((c) => c.id === editId) : undefined;
  if (editId && !editing) return <p className="py-6 text-center text-ink-2">This bottle is no longer here.</p>;
  return <Editor key={editId ?? 'new'} slot={slot} editing={editing} mine={mine} onSaved={onSaved} onDraft={onDraft} />;
}

function Editor({ slot, editing, mine, onSaved, onDraft }: EditorProps & { editing?: CustomCard; mine: CustomCard[] }) {
  const { db, me } = useRuntime();
  const { add } = useCustomCards(slot.deckId);
  const tagsId = useId();
  const [draft, setDraft] = useState(() => draftOf(editing));
  const [tagsOpen, setTagsOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [corked, setCorked] = useState(false);
  // Two taps in one moment are one bottle. The ref answers at once, before React has drawn anything.
  const saving = useRef(false);
  const patch = (p: Partial<Draft>) => { setProblem(null); setDraft((d) => ({ ...d, ...p })); };

  const tell = useRef(onDraft);
  useEffect(() => { tell.current = onDraft; });
  useEffect(() => { tell.current?.({ ...draft.extra }); }, [draft.extra]);

  const limit = textLimit(slot, definedMaxLen(slot.deckId));
  const length = textLength(cleanText(draft.text));
  const fieldLimit = (max?: number) => max ?? CUSTOM_FIELD_MAX;
  const overlong = useMemo(() => new Set((slot.fields ?? [])
    .filter((f) => textLength(cleanText(draft.extra[f.key] ?? '')) > (f.maxLen ?? CUSTOM_FIELD_MAX)).map((f) => f.key)),
  [slot, draft.extra]);
  const tooLong = (!slot.noText && length > limit) || overlong.size > 0;
  const waiting = mine.filter((c) => c.dealtAt === undefined).length;
  const full = !editing && waiting >= MAX_WAITING_BOTTLES;

  const save = async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      // A new bottle keeps the form shut until it has drifted off and the form is empty again.
      if (!await write()) saving.current = false;
    } catch (e) {
      saving.current = false;
      throw e;
    }
  };

  /** True when a new bottle was corked. */
  const write = async (): Promise<boolean> => {
    const missing = (slot.fields ?? []).find((f) => f.required && !cleanText(draft.extra[f.key] ?? ''));
    if ((!slot.noText && length < CUSTOM_MIN_LEN) || missing) {
      setProblem(TOO_SHORT);
      return false;
    }
    const tags: CustomCard['tags'] = { depth: draft.depth, setting: draft.setting, topics: draft.topics };
    try {
      if (editing) {
        await updateBottle(db, { deckId: slot.deckId, id: editing.id, me: me?.id ?? '', slot, deckMax: definedMaxLen(slot.deckId),
          text: draft.text, extra: draft.extra, sealed: draft.sealed, tags });
        toast('Saved.');
        onSaved?.();
        return false;
      }
      await add(draft.text, { sealed: draft.sealed, extra: draft.extra, tags });
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      setProblem(e.message === 'too-many' ? (full ? TOO_MANY : DECK_FULL) : e.message === 'too-long' ? 'That is a little too long.' : TOO_SHORT);
      return false;
    }
    sfx.tone(520, 0.06);
    setTimeout(() => sfx.play('pop'), 90);
    haptics.medium();
    toast("Corked. It will wash up when it's ready.", { icon: <BottleGlyph /> });
    setCorked(true);
    return true;
  };

  if (corked) {
    return <Drifting onGone={() => { setDraft(draftOf()); setTagsOpen(false); setCorked(false); saving.current = false; onSaved?.(); }} />;
  }

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div>
        <h3 className="text-xl">{slot.label}</h3>
        <p className="mt-1 text-ink-2">{slot.hint}</p>
      </div>

      {!slot.noText && (
        <div>
          <TextArea label={slot.label} hideLabel value={draft.text} onChange={(text) => patch({ text })} placeholder={slot.placeholder}
            minRows={limit <= 40 ? 1 : 3} disabled={full} />
          <p className={cx('nums mt-1 text-right text-sm', length > limit ? 'font-bold text-bad' : 'text-ink-3')} aria-hidden>{length} / {limit}</p>
          <p className="sr-only" aria-live="polite">{roomLeft(limit - length)}</p>
        </div>
      )}

      {slot.fields?.map((f) => {
        const value = draft.extra[f.key] ?? '';
        const change = (v: string) => patch({ extra: { ...draft.extra, [f.key]: v } });
        return f.options
          ? <Select key={f.key} label={f.label} optional={!f.required} options={f.options.map((o) => ({ value: o, label: o[0].toUpperCase() + o.slice(1) }))} value={value} onChange={change} disabled={full} />
          : <TextField key={f.key} label={f.label} optional={!f.required} value={value} onChange={change} disabled={full}
            autoComplete="off" error={overlong.has(f.key) ? `Keep it to ${fieldLimit(f.maxLen)} characters.` : undefined} />;
      })}

      <Switch label="Keep it a surprise" value={draft.sealed} onChange={(sealed) => patch({ sealed })}
        description={draft.sealed ? 'They see that a bottle is waiting, not what it says.' : 'They can read it before it is dealt.'} />

      <div>
        <button type="button" aria-expanded={tagsOpen} aria-controls={tagsId} onClick={() => setTagsOpen((v) => !v)}
          className="flex min-h-11 w-full items-center justify-between gap-2 rounded-control text-left font-bold text-ink">
          Add tags
          <ChevronDown size={20} aria-hidden className={cx('transition-transform', tagsOpen && 'rotate-180')} />
        </button>
        <div id={tagsId} hidden={!tagsOpen} className="pt-2">
          <div className="flex flex-col gap-4">
            <Pick label="Depth" options={DEPTHS} value={String(draft.depth)} onChange={(d) => patch({ depth: Number(d) as Depth })} />
            <Pick label="Where it fits" options={SETTINGS} value={draft.setting} onChange={(setting) => patch({ setting })} />
            <div role="group" aria-label="Touches on">
              <p className="mb-2 text-sm font-bold text-ink-2">Touches on…</p>
              <div className="flex flex-wrap gap-2">
                {TOPICS.map((t) => (
                  <Chip key={t} selected={draft.topics.includes(t)}
                    onClick={() => patch({ topics: draft.topics.includes(t) ? draft.topics.filter((x) => x !== t) : [...draft.topics, t] })}>
                    {TOPIC_LABELS[t]}
                  </Chip>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div>
        {(problem ?? full) && <p role="alert" className="mb-2 text-sm font-bold text-bad">{problem ?? TOO_MANY}</p>}
        <Button type="submit" block disabled={tooLong || full}>{editing ? 'Save' : 'Cork it'}</Button>
      </div>
    </form>
  );
}

/** One of a few: a segmented row, or chips that wrap when the text is large. */
function Pick<T extends string>({ label, options, value, onChange }: {
  label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void;
}) {
  const [large] = useState(isLargeText);
  return large
    ? <ChipGroup label={label} options={options} value={value} onChange={(v) => { if (v) onChange(v); }} />
    : <SegmentedControl className="[&_button]:px-1" label={label} options={options} value={value} onChange={onChange} />;
}

/** The form has turned into a bottle: it bobs twice and drifts out of sight. */
function Drifting({ onGone }: { onGone: () => void }) {
  const reduced = useReducedMotion();
  const gone = useRef(onGone);
  useEffect(() => { gone.current = onGone; });
  useEffect(() => {
    const timer = setTimeout(() => gone.current(), reduced ? 450 : 1500);
    return () => clearTimeout(timer);
  }, [reduced]);
  return (
    <motion.div className="grid min-h-48 place-items-center overflow-hidden text-6xl text-cove" aria-hidden
      initial={reduced ? { opacity: 0 } : { opacity: 1, scale: 1.5 }}
      animate={reduced ? { opacity: 1 } : { scale: 1, y: [0, -14, 0, -10, 0, 0], x: [0, 0, 0, 0, 0, 260], opacity: [1, 1, 1, 1, 1, 0] }}
      transition={{ duration: reduced ? 0.15 : 1.45, ease: 'easeInOut' }}>
      <BottleGlyph />
    </motion.div>
  );
}
