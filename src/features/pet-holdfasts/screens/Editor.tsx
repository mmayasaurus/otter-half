// One holdfast on one page: new, from a template, or an edit of a growing one (spec 3.3).
import { useState } from 'react';
import type { ReactNode } from 'react';
import { link, useNav } from '@/core/nav';
import { db, now } from '@/core/sdk';
import { activity, notify } from '@/core/services';
import { Button, ChipGroup, EmptyState, EmojiPicker, Screen, SegmentedControl, Select, Sheet, Skeleton, Stepper, TextField, toast } from '@/core/ui';
import { CoveError, saveCareItem } from '@/kits/pet-cove-kit';
import { COPY, MODES } from '../content/copy';
import { template } from '../content/templates';
import { WEEK_ORDER, previewLine } from '../logic/canopy';
import { ID, MAX_LIVE, STALKS, TITLE_MAX } from '../logic/constants';
import { blankDraft, draftOf, itemInput, problemOf, scheduleOf } from '../logic/form';
import type { Draft, Part, When } from '../logic/form';
import { initialStalk } from '../logic/growth';
import { plantedKey } from '../logic/effects';
import { fill } from '../logic/text';
import type { HoldfastMode, StalkDoc } from '../logic/types';
import { useGarden } from '../logic/useGarden';
import type { Growing } from '../logic/useGarden';
import { PerDay, TinyField } from '../ui/TinyFields';
import { useQuery } from '../ui/useQuery';
import { explain } from '../ui/useTending';
import { FullDialog } from './Garden';

const WHEN: { value: When; label: string }[] = [
  { value: 'daily', label: 'Every day' }, { value: 'weekdays', label: 'Certain days' }, { value: 'times-per-week', label: 'A few times a week' },
  { value: 'every-n-days', label: 'Every few days' }, { value: 'anytime', label: 'Whenever' },
];
const PARTS: { value: Part; label: string }[] = [
  { value: 'any', label: 'Any' }, { value: 'morning', label: 'Morning' }, { value: 'afternoon', label: 'Afternoon' }, { value: 'evening', label: 'Evening' },
];
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS = WEEK_ORDER.map((d) => ({ value: String(d), label: DAY_LABELS[d] }));
const MODE_OPTIONS = (Object.keys(MODES) as HoldfastMode[]).map((value) => ({ value, label: MODES[value].name }));

export function Editor({ itemId }: { itemId?: string }): ReactNode {
  const nav = useNav();
  const garden = useGarden();
  const g = itemId ? garden.find(itemId) : undefined;
  if (!itemId) return garden.loading ? <Waiting title={COPY.newTitle} /> : garden.live.length >= MAX_LIVE ? <Full /> : <Form />;
  if (g && !g.archived && g.bed.joined) return <Form g={g} />;
  if (garden.loading || !garden.ready) return <Waiting title={COPY.editTitle} />;
  return (
    <Screen title={COPY.editTitle} tone="cove">
      <EmptyState icon="🪨" title={g ? COPY.otherList : COPY.unknownTitle} body={g ? undefined : COPY.unknownBody} action={<Button onClick={() => nav.go('/', { replace: true })}>{COPY.toGarden}</Button>} />
    </Screen>
  );
}
const Waiting = ({ title }: { title: string }): ReactNode => <Screen title={title} tone="cove"><Skeleton variant="card" height={220} /></Screen>;
function Full(): ReactNode {
  const nav = useNav();
  return <Screen title={COPY.newTitle} tone="cove"><FullDialog open onClose={() => nav.go('/', { replace: true })} /></Screen>;
}

function Form({ g }: { g?: Growing }): ReactNode {
  const nav = useNav();
  const query = useQuery();
  const { me, partner, myOtter, today } = useGarden();
  const idea = template(g ? g.live.templateId : query.get('t'));
  const [draft, setDraft] = useState<Draft>(() => (g ? draftOf(g.item, me.id) : blankDraft(idea, { title: query.get('title'), icon: query.get('icon'), mode: query.get('mode') })));
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const set = (patch: Partial<Draft>): void => setDraft((d) => ({ ...d, ...patch }));
  const problem = problemOf(draft);
  const twin = draft.mode === 'parallel';

  const save = async (): Promise<void> => {
    if (busy || problem) return;
    setBusy(true);
    try {
      const item = await saveCareItem(itemInput(draft, me.id, g?.item));
      if (g) {
        toast(COPY.saved);
        nav.back();
        return;
      }
      const title = item.title;
      const to = link(ID, `/stalk/${item.id}`);
      await db.set<StalkDoc>(STALKS, item.id, initialStalk(item, me.id, now(), today, idea?.id));
      const quietly = (error: unknown): void => console.warn(`[${ID}] the news stayed behind`, error);
      if (partner) {
        void notify.partner({ feature: ID, kind: 'info', title: fill(COPY.plantedNote, { otter: myOtter, title }), body: COPY.plantedNoteBody, link: to, key: plantedKey(item.id) }).catch(quietly);
      }
      void activity.post({ feature: ID, text: fill(COPY.feedPlanted, { title }), icon: item.icon, link: to, key: plantedKey(item.id) }).catch(quietly);
      nav.go(`/?planted=${encodeURIComponent(item.id)}`, { replace: true });
    } catch (error) {
      toast(g && error instanceof CoveError && error.code === 'invalid' ? COPY.invalid : explain(error), { key: `${ID}:problem` });
      setBusy(false);
    }
  };

  return (
    <Screen title={g ? COPY.editTitle : COPY.newTitle} tone="cove" footer={<Button block loading={busy} disabled={problem !== null} onClick={() => void save()}>{g ? COPY.save : COPY.plantIt}</Button>}>
      <form className="flex flex-col gap-5 pb-6" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <div className="flex items-start gap-3">
          <button type="button" onClick={() => setPicking(true)} aria-label={`${COPY.fIcon}: ${draft.icon}`} className="mt-7 grid size-12 shrink-0 place-items-center rounded-control border border-line-strong bg-surface text-2xl">{draft.icon}</button>
          <div className="min-w-0 flex-1" onBlur={() => setTouched(true)}>
            <TextField label={COPY.fTitle} value={draft.title} onChange={(title) => set({ title })} maxLength={TITLE_MAX} placeholder={COPY.fTitleHint} error={touched && problem === 'title' ? COPY.titleNeeded : undefined} />
          </div>
        </div>
        {idea && !g && <p className="-mt-2 text-sm text-ink-2">{idea.blurb}</p>}

        <div className="flex flex-col gap-2">
          <p className="font-bold text-ink" id="hg-mode">{COPY.fMode}</p>
          <SegmentedControl label={COPY.fMode} options={g ? MODE_OPTIONS.map((o) => ({ ...o, disabled: o.value !== draft.mode })) : MODE_OPTIONS} value={draft.mode} onChange={(mode) => { if (!g) set({ mode }); }} />
          <p className="text-sm text-ink-2">{g ? COPY.modeLocked : MODES[draft.mode].helper}</p>
          {!g && !partner && draft.mode !== 'either' && <p className="text-sm text-ink-2">{COPY.notPaired}</p>}
        </div>

        <div className="flex flex-col gap-3">
          <Select label={COPY.fWhen} options={WHEN} value={draft.when} onChange={(when) => set({ when: when as When })} />
          {draft.when === 'weekdays' && (
            <ChipGroup label={COPY.fDays} multiple options={DAYS} value={draft.weekdays.map(String)} onChange={(v) => set({ weekdays: v.map(Number) })} error={problem === 'days' ? COPY.dayNeeded : undefined} />
          )}
          {draft.when === 'times-per-week' && <Stepper label={COPY.fTimes} min={1} max={6} value={draft.times} onChange={(times) => set({ times })} />}
          {draft.when === 'every-n-days' && <Stepper label={COPY.fEvery} min={2} max={30} value={draft.n} onChange={(n) => set({ n })} />}
        </div>
        <ChipGroup label={COPY.fPart} options={PARTS} value={draft.part} onChange={(part) => set({ part: (part as Part | null) ?? 'any' })} />
        <TinyField label={twin ? COPY.myTiny : COPY.ourTiny} value={draft.tiny} onChange={(tiny) => set({ tiny })} ideas={idea} />
        {twin && <PerDay value={draft.perDay} onChange={(perDay) => set({ perDay })} />}
        {!g && <p className="rounded-card bg-tone-soft px-4 py-3 text-sm font-bold text-ink" aria-live="polite" data-testid="preview">🌿 {previewLine(scheduleOf(draft), draft.mode)}</p>}
      </form>
      <Sheet open={picking} onClose={() => setPicking(false)} title={COPY.fIcon}>
        <EmojiPicker label={COPY.fIcon} value={draft.icon} onChange={(icon) => { set({ icon }); setPicking(false); }} />
      </Sheet>
    </Screen>
  );
}
