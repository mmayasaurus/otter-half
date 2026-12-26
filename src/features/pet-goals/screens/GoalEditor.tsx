// Make or change one goal in under a minute.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Archive, Sparkles } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { go, link, useNav } from '@/core/nav';
import { useSession } from '@/core/sdk';
import { useToday as useDayKey } from '@/core/services';
import { Button, Chip, ChipGroup, EmojiPicker, EmptyState, Row, Screen, Select, Sheet, Skeleton, Stack, TextField, confirmDialog, toast } from '@/core/ui';
import { ShareDial, saveCareItem, useShareDefault } from '@/kits/pet-cove-kit';
import type { CareItem } from '@/kits/pet-cove-kit';
import { saveProblem, useGoalActions } from '../actions';
import { AnchorField } from '../components/AnchorField';
import { SchedulePicker } from '../components/SchedulePicker';
import { AREAS, DEFAULT_ICON, areaOf } from '../content/areas';
import type { AreaId } from '../content/areas';
import { TITLE_PLACEHOLDERS, pick } from '../content/copy';
import { LAUNCHES } from '../content/launches';
import { findGoal, useIdeas, useInstalled, useMyGoals, useReady } from '../hooks';
import { draftFromIdea } from '../logic/ideas';
import { launchLabel, parseQuery } from '../logic/launch';
import { GOAL_LIMITS, KEEP_LAUNCH, applyPrefill, defaultDraft, draftFromItem, itemInputFromDraft, sameDraft, tidy, validateGoal } from '../logic/schedule';
import type { GoalDraft } from '../logic/schedule';
import { LOWERED_NOTE, UNPAIRED_NOTE, isLowering, partnerSeesLine } from '../logic/share';
import { suggestTiny } from '../logic/tiny';

/** A draft left behind with the phone's back gesture, kept for as long as the page lives. */
let leftBehind: { path: string; draft: GoalDraft } | null = null;

function keepDraft(path: string, draft: GoalDraft): void {
  leftBehind = { path, draft };
  toast('Not saved yet. Your draft is still here.', { duration: 6000, key: 'pet-goals:draft', action: { label: 'Pick it up', onClick: () => go(link('pet-goals', path)) } });
}

export default function GoalEditor({ goalId }: { goalId?: string }): ReactNode {
  const nav = useNav();
  const goals = useMyGoals();
  const ready = useReady();
  const existing = findGoal(goals.all, goalId);
  const [usual] = useShareDefault('goals');
  const query = useMemo(() => parseQuery(nav.query.toString()), [nav.query]);
  const library = useIdeas(!goalId && Boolean(query.idea));
  const title = goalId ? 'Edit goal' : 'New goal';

  if (goalId ? !existing && !ready : !ready || library.status === 'loading' && Boolean(query.idea)) {
    return <Screen title={title}><Stack gap={4}>{[0, 1, 2, 3].map((n) => <Skeleton key={n} variant="block" height={56} />)}</Stack></Screen>;
  }
  if (goalId && !existing) {
    return (
      <Screen title={title}>
        <EmptyState icon="🌊" title="That goal isn't here." action={<Button onClick={() => nav.go('/', { replace: true })}>See today</Button>} />
      </Screen>
    );
  }
  const idea = library.ideas?.find((i) => i.id === query.idea);
  const start = existing ? draftFromItem(existing) : applyPrefill(idea ? draftFromIdea(idea, usual) : defaultDraft(usual), query);
  return <Editor existing={existing} start={start} meId={goals.meId} title={title} full={!goalId && goals.active.length >= GOAL_LIMITS.activeGoals} />;
}

interface EditorProps { existing?: CareItem; start: GoalDraft; meId: string; title: string }

/** Whether there is room is asked once, on opening: the thirtieth goal must not pull the form away from under its own save. */
function Editor({ full, ...form }: EditorProps & { full: boolean }): ReactNode {
  const nav = useNav();
  const [noRoom] = useState(full);
  if (noRoom) {
    return (
      <Screen title={form.title}>
        <EmptyState icon="🌿" title={`Your kelp bed is full at ${GOAL_LIMITS.activeGoals}.`} body="Tuck one away to plant another." action={<Button onClick={() => nav.go('/tucked')}>See what's resting</Button>} />
      </Screen>
    );
  }
  return <EditorForm {...form} />;
}

function EditorForm({ existing, start, meId, title }: EditorProps): ReactNode {
  const nav = useNav();
  const today = useDayKey();
  const { partner } = useSession();
  const installed = useInstalled();
  const actions = useGoalActions();
  // The form owns its values from here on; a sync in the background never overwrites what is being typed.
  const [first] = useState(start);
  const [path] = useState(() => nav.path + (nav.query.size > 0 ? `?${nav.query}` : ''));
  const [draft, setDraft] = useState<GoalDraft>(() => (leftBehind?.path === path ? leftBehind.draft : first));
  const [touched, setTouched] = useState(false);
  const reduced = useReducedMotion();
  // What a step means is said under the dial, which sits right above the footer: bring it into view with the choice.
  const sharing = useRef<HTMLDivElement>(null);
  const shownShare = useRef(draft.share);
  useEffect(() => {
    if (shownShare.current === draft.share) return;
    shownShare.current = draft.share;
    sharing.current?.scrollIntoView({ block: 'end', behavior: reduced ? 'auto' : 'smooth' });
  }, [draft.share, reduced]);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const suggestion = useRef(0);
  const change = (part: Partial<GoalDraft>): void => setDraft((d) => ({ ...d, ...part }));

  const { ok, errors } = validateGoal(draft, today, existing?.schedule.date);
  const dirty = !sameDraft(draft, first);
  const icon = draft.icon || areaOf(draft.areaId)?.emoji || DEFAULT_ICON;

  // Left with the phone's own back gesture: nothing can ask first, so the draft is kept and offered back.
  const latest = useRef({ draft, dirty, settled: false, gone: false, leaving: 0 as ReturnType<typeof setTimeout> | 0 });
  latest.current.draft = draft;
  latest.current.dirty = dirty;
  useEffect(() => {
    const state = latest.current;
    clearTimeout(state.leaving || undefined);
    state.gone = false;
    leftBehind = null;
    return () => {
      state.gone = true;
      if (state.settled || !state.dirty) return;
      // A moment later, so that a remount of the same screen (React's strict mode) does not count as leaving.
      state.leaving = setTimeout(() => keepDraft(path, state.draft), 0);
    };
  }, [path]);

  const leave = async (): Promise<void> => {
    if (dirty && !(await confirmDialog({ title: 'Leave without saving?', confirmLabel: 'Leave', cancelLabel: 'Keep writing' }))) return;
    latest.current.settled = true;
    nav.back();
  };

  const save = async (): Promise<void> => {
    setTouched(true);
    if (!ok || saving) return;
    setSaving(true);
    // From here on the goal is on its way: leaving now is not leaving a draft behind.
    latest.current.settled = true;
    try {
      await saveCareItem(itemInputFromDraft(draft, { ownerId: meId, existing, toLink: link, defaultIcon: icon }));
      sfx.play('place');
      haptics.tap();
      toast(existing ? 'Saved.' : 'Planted.');
      if (!latest.current.gone) nav.back();
    } catch (error) {
      console.warn('[pet-goals] a goal was not saved', error);
      latest.current.settled = false;
      if (latest.current.gone) {
        keepDraft(path, draft);
        return;
      }
      toast(saveProblem(error, "That didn't save. Try once more."));
      setSaving(false);
    }
  };

  const launches = LAUNCHES.filter((l) => installed(l.module) || l.id === draft.launchId);
  const opens = [
    { value: 'tick', label: 'Just a tick' },
    ...launches.map((l) => ({ value: l.id, label: l.label })),
    ...(draft.launchId === KEEP_LAUNCH ? [{ value: KEEP_LAUNCH, label: launchLabel(existing?.launch) ?? 'An exercise' }] : []),
  ];
  const titleError = errors.title && (touched || tidy(draft.title) !== '') ? errors.title : undefined;

  return (
    <Screen title={title} back={() => void leave()}
      footer={
        <Row gap={2}>
          {existing && !existing.archivedAt && (
            <Button variant="ghost" icon={Archive} onClick={() => void actions.tuckAway(existing).then((done) => { if (done) { latest.current.settled = true; nav.go('/', { replace: true }); } })}>Tuck away</Button>
          )}
          <Button className="flex-1" disabled={!ok} loading={saving} onClick={() => void save()}>Save</Button>
        </Row>
      }>
      <Stack gap={6}>
        <Row gap={3} align="start">
          <button type="button" onClick={() => setPicking(true)} aria-label={`Icon: ${icon}. Change it`}
            className="mt-6.5 grid size-13 shrink-0 place-items-center rounded-full border-2 border-dashed border-line-strong bg-surface text-2xl">{icon}</button>
          <TextField className="min-w-0 flex-1" label="I will…" value={draft.title} onChange={(v) => { change({ title: v }); if (!v) setTouched(true); }} placeholder={pick(TITLE_PLACEHOLDERS, today)}
            maxLength={GOAL_LIMITS.title} error={titleError} autoFocus={!existing && !draft.title} />
        </Row>
        <div>
          <TextField label="Tiny version" optional value={draft.tiny} onChange={(tiny) => change({ tiny })} maxLength={GOAL_LIMITS.tiny} clearable error={errors.tiny}
            hint="For a low-battery day. It counts exactly the same." />
          <Chip size="sm" icon={Sparkles} className="mt-2" onClick={() => change({ tiny: suggestTiny(draft.title, suggestion.current++) })}>Suggest one</Chip>
        </div>
        <AnchorField cue={draft.cue} title={draft.title} error={errors.cue} onChange={(cue) => change({ cue })} />
        <SchedulePicker draft={draft} onChange={change} errors={errors} today={today} />
        <ChipGroup label="Area" options={[...AREAS.map((a) => ({ value: a.id as string, label: `${a.emoji} ${a.name}` })), { value: 'none', label: 'None' }]}
          value={draft.areaId ?? 'none'} onChange={(v) => change({ areaId: v === 'none' ? null : (v as AreaId) })} />
        {opens.length > 1 && (
          <Select label="Opens" options={opens} value={draft.launchId ?? 'tick'} onChange={(v) => change({ launchId: v === 'tick' ? null : v })}
            hint={draft.launchId ? 'A tap opens it. Finishing there ticks the goal.' : undefined} />
        )}
        <div ref={sharing} className="scroll-mt-28 scroll-mb-32">
          <h2 className="mb-2 font-body text-sm font-bold text-ink">Who sees this</h2>
          <ShareDial value={draft.share} onChange={(share) => change({ share })} category="goals" />
          {draft.share !== 'me' && <p className="mt-1 text-sm text-ink-2">{partnerSeesLine(draft.share, partner?.name)}</p>}
          {draft.share === 'me' && !partner && <p className="mt-1 text-sm text-ink-2">{UNPAIRED_NOTE}</p>}
          {existing && isLowering(first.share, draft.share) && <p className="mt-1 text-sm font-bold text-ink">{LOWERED_NOTE}</p>}
        </div>
      </Stack>
      <Sheet open={picking} onClose={() => setPicking(false)} title="Pick an icon" size="half">
        <EmojiPicker label="Icon" value={icon} onChange={(emoji) => { change({ icon: emoji }); setPicking(false); }} />
      </Sheet>
    </Screen>
  );
}
