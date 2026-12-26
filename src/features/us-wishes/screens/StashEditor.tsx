// One idea in the stash (spec 3.9). A new one is saved by its button; an existing one saves field by field.
// Deliberately no photo, thread, reaction, share or Calendar here: each would write something my partner could see.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Trash2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { db } from '@/core/sdk';
import { Button, Card, Menu, Screen, SegmentedControl, Select, Skeleton, TextArea, TextField } from '@/core/ui';
import { useKeyDates } from '@/kits/us-common-kit';
import { formatMoney, parseMoney } from '@/kits/us-plan-kit';
import { Gone, undoToast } from '../components/common';
import { Parcel } from '../components/Parcel';
import { hush } from '../components/stash';
import { COLL, STASH_NOTE_MAX, THOUGHT_DRAFT_MAX, TITLE_MAX } from '../constants';
import { THOUGHT_PROMPTS } from '../content/prompts';
import { BAND, COPY, STATUS, inDays } from '../copy';
import { draftKey, useDrafted, usePick, useWishRows, useWishesApp } from '../hooks';
import { pickable, resolveOcc, type Occasion, type StashRow } from '../logic/occasions';
import { cleanLine, cleanText } from '../logic/text';
import { markState, notesFrom } from '../logic/wishes';
import { addIdea, removePrivate, restorePrivate, saveIdea, useMarks, useStash } from '../private/store';
import { routes } from '../refs';
import { STATUSES, parseWish, type Occ, type StashStatus } from '../types';

/** `''` is "just because"; `KEPT` is the day this idea already has, when the picker no longer offers it. */
const KEPT = '=';
type Form = { title: string; occ: string; budget: string; notes: string; thought: string; status: StashStatus };
const occPatch = (o: Occ | Occasion): Record<string, unknown> => ({ dateId: o.dateId, day: o.day, title: o.title, emoji: o.emoji ?? null });

function Fields({ form, set, options, budgetBad, titleBad, onBlur, onStatus, status }: {
  form: Form;
  set(patch: Partial<Form>): void;
  options: { value: string; label: string }[];
  budgetBad: boolean;
  titleBad: boolean;
  onBlur?(): void;
  onStatus(s: StashStatus): void;
  status: StashStatus;
}): ReactElement {
  const { name } = useWishesApp();
  const prompt = usePick(THOUGHT_PROMPTS);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex justify-center"><Parcel key={status} status={status} size={92} /></div>
      <TextField label="Idea" value={form.title} maxLength={TITLE_MAX} error={titleBad ? 'Give it a name first' : undefined} onChange={(title) => set({ title })} onBlur={onBlur} />
      <SegmentedControl label="Status" size="sm" options={STATUSES.map((s) => ({ value: s, label: STATUS[s] }))} value={status} onChange={onStatus} />
      <Select label="For" options={options} value={form.occ || 'none'} onChange={(v) => set({ occ: v === 'none' ? '' : v })} onBlur={onBlur} />
      <TextField label="Budget" optional value={form.budget} inputMode="decimal" error={budgetBad ? COPY.stash.money : undefined} onChange={(budget) => set({ budget })} onBlur={onBlur} />
      <TextArea label="Notes" optional value={form.notes} maxLength={STASH_NOTE_MAX} minRows={2} hint="Only you ever see these" onChange={(notes) => set({ notes })} onBlur={onBlur} />
      <TextArea label="Why this one?" optional value={form.thought} maxLength={THOUGHT_DRAFT_MAX} minRows={2} placeholder={prompt} hint={COPY.stash.why(name)} onChange={(thought) => set({ thought })} onBlur={onBlur} />
    </div>
  );
}

function useOccasions(): { offered: Occasion[]; options: { value: string; label: string }[] } {
  const { partner, today } = useWishesApp();
  const offered = pickable(useKeyDates(), partner?.id ?? null, today);
  return { offered, options: [{ value: 'none', label: 'Just because' }, ...offered.map((o) => ({ value: o.dateId, label: `${o.emoji ? `${o.emoji} ` : ''}${o.title}, ${inDays(o.inDays)}` }))] };
}
const readBudget = (text: string, cur: string): { minor: number; cur: string } | null | 'bad' => {
  if (!text.trim()) return null;
  const minor = parseMoney(text, cur);
  return minor === null ? 'bad' : { minor, cur };
};

export function NewIdea(): ReactElement {
  const { me, profile } = useWishesApp();
  const { go, back, query } = useNav();
  const { offered, options } = useOccasions();
  const wishId = query.get('wish') ?? undefined;
  const [base] = useState<Form>(() => {
    const wish = wishId ? parseWish(db.get(COLL.wishes, wishId)?.data) : null;
    return {
      title: wish?.title ?? '', occ: '', budget: '', thought: '', status: 'idea',
      notes: wish ? notesFrom(wish, { band: (b) => BAND[b], where: (w) => `Where: ${w}` }, STASH_NOTE_MAX) : '',
    };
  });
  const form = useDrafted<Form>(draftKey('stash', wishId ? `new-${wishId}` : 'new'), base);
  const [touched, setTouched] = useState(false);
  const [tried, setTried] = useState(false);
  // Coming from an occasion's card, that occasion is the answer until I say otherwise.
  const asked = query.get('occ');
  const value: Form = { ...form.value, occ: !touched && asked && offered.some((o) => o.dateId === asked) ? asked : form.value.occ };
  const budget = readBudget(value.budget, profile.currency);
  const saving = useRef(false);
  const save = (status: StashStatus): void => {
    setTried(true);
    const title = cleanLine(value.title, TITLE_MAX);
    if (!title || budget === 'bad' || saving.current) return;
    saving.current = true;
    const occ = offered.find((o) => o.dateId === value.occ);
    const notes = cleanText(value.notes, STASH_NOTE_MAX);
    const thought = cleanText(value.thought, THOUGHT_DRAFT_MAX);
    const work = addIdea(me.id, {
      title, status: status === 'given' ? 'idea' : status, ...(notes ? { notes } : {}), ...(thought ? { thought } : {}), ...(budget ? { budget } : {}), ...(wishId ? { wishId } : {}),
      ...(occ ? { occ: { dateId: occ.dateId, day: occ.day, title: occ.title, ...(occ.emoji ? { emoji: occ.emoji } : {}) } } : {}),
    }).then((id) => {
      form.clear();
      if (status === 'given') go(routes.give(id), { replace: true });
      else back();
    });
    hush(work.finally(() => void (saving.current = false)));
  };
  return (
    <Screen title="A new idea" footer={<Button block onClick={() => save(value.status)}>Tuck it away</Button>}>
      <Fields
        form={value} status={value.status} options={options} budgetBad={tried && budget === 'bad'} titleBad={tried && !value.title.trim()}
        set={(patch) => { if ('occ' in patch) setTouched(true); form.set({ occ: value.occ, ...patch }); }}
        onStatus={(s) => (s === 'given' ? save('given') : form.set({ status: s }))}
      />
    </Screen>
  );
}

export function StashItem({ id }: { id: string }): ReactElement {
  const { items, loading } = useStash();
  const row = items.find((r) => r.id === id);
  if (row) return <Editor row={row} />;
  if (loading) return <Screen title="An idea"><Skeleton height={320} /></Screen>;
  return <Gone to={routes.stash} label="Back to the chest" />;
}

function Editor({ row }: { row: StashRow }): ReactElement {
  const { profile, today, name, partner } = useWishesApp();
  const { go, back } = useNav();
  const dates = useKeyDates();
  const { offered, options } = useOccasions();
  const { marks } = useMarks();
  const { rows: wishes } = useWishRows();
  const item = row.data;
  const occ = item.occ && resolveOcc(item.occ, dates, today);
  const inPicker = occ && offered.some((o) => o.dateId === occ.dateId && o.day === occ.day);
  const base: Form = {
    title: item.title, occ: occ ? (inPicker ? occ.dateId : KEPT) : '', budget: item.budget ? formatMoney(item.budget.minor, item.budget.cur) : '',
    notes: item.notes ?? '', thought: item.thought ?? '', status: item.status,
  };
  const form = useDrafted<Form>(draftKey('stash', row.id), base);
  const { value } = form;
  const budget = value.budget === base.budget ? item.budget ?? null : readBudget(value.budget, profile.currency);
  const gone = useRef(false);

  /** Everything that is different and makes sense. What does not make sense yet stays in the draft. */
  const commit = (over: Partial<Form> = {}): void => {
    if (gone.current) return;
    const next = { ...value, ...over };
    const title = cleanLine(next.title, TITLE_MAX);
    const patch: Record<string, unknown> = {};
    if (title && title !== item.title) patch.title = title;
    const notes = cleanText(next.notes, STASH_NOTE_MAX);
    if (notes !== (item.notes ?? '')) patch.notes = notes || null;
    const thought = cleanText(next.thought, THOUGHT_DRAFT_MAX);
    if (thought !== (item.thought ?? '')) patch.thought = thought || null;
    if (budget !== 'bad' && next.budget !== base.budget) patch.budget = budget;
    if (next.occ !== base.occ) {
      const chosen = offered.find((o) => o.dateId === next.occ);
      patch.occ = chosen ? occPatch(chosen) : null;
    } else if (occ?.moved && Object.keys(patch).length) patch.occ = occPatch(occ);
    // Only a tap on the control changes the status, never the copy of it that a form or an old draft carries.
    if (over.status && over.status !== item.status) {
      patch.status = over.status;
      if (item.status === 'given') patch.givenDay = null;
    }
    if (Object.keys(patch).length) hush(saveIdea(row.id, patch));
    if (title && budget !== 'bad') form.clear();
  };
  const latest = useRef(commit);
  useEffect(() => {
    latest.current = commit;
  });
  // The back gesture and the falling lid do not take focus out of a field first.
  useEffect(() => () => latest.current(), []);

  const remove = (): void => {
    gone.current = true;
    form.clear();
    hush(removePrivate(row.id));
    undoToast('Taken out', () => hush(restorePrivate(row.id)));
    back();
  };
  const mark = item.wishId ? marks.find((m) => m.id === item.wishId) : undefined;
  const line = mark && markState(mark.data, wishes.find((w) => w.id === mark.id)?.data);
  const shown = item.shownAt !== undefined;
  return (
    <Screen title="An idea" actions={<Menu label="More" items={[{ label: 'Remove', icon: Trash2, danger: true, onSelect: remove }]} />}>
      <div className="flex flex-col gap-4 pb-6">
        {line && line.state !== 'open' && <Card variant="flat" padded="sm" tone="shell"><p className="font-bold text-ink">{line.state === 'has-it' ? COPY.onIt.hasIt(name) : COPY.onIt.off(name)}</p></Card>}
        {line?.was && <p className="text-sm font-semibold text-ink-2">{COPY.onIt.was(line.was)}</p>}
        {item.status === 'given' && (
          <Card variant="flat" padded="sm" tone="shell">
            <p className="font-bold text-ink">{shown ? COPY.stash.hasStory(name) : COPY.stash.between}</p>
            {shown ? <Button className="mt-2" size="sm" variant="secondary" onClick={() => go(routes.gift(row.id))}>See the card</Button>
              : partner && <Button className="mt-2" size="sm" variant="secondary" onClick={() => go(routes.give(row.id))}>Show {name} the story</Button>}
          </Card>
        )}
        <Fields
          form={value} status={item.status} budgetBad={budget === 'bad'} titleBad={!value.title.trim()}
          options={occ && !inPicker ? [...options, { value: KEPT, label: `${occ.title} (${inDays(occ.inDays)})` }] : options}
          set={(patch) => {
            form.set(patch);
            if ('occ' in patch) commit(patch);
          }}
          onBlur={() => commit()}
          onStatus={(s) => {
            if (s !== 'given') return shown ? undefined : commit({ status: s });
            commit();
            if (!shown) go(routes.give(row.id));
          }}
        />
      </div>
    </Screen>
  );
}
