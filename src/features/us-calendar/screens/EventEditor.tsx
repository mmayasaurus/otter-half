// Adding and changing a plan (spec 3.5, 4.4, 4.8). The rules live in logic/form.ts; this is the form.
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Button, Card, Chip, PartnerGate, Screen, SegmentedControl, Skeleton, Switch, TextArea, TextField, confirmDialog, toast } from '@/core/ui';
import { haptics, sfx } from '@/core/fx';
import { now } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { RefChip, WhoChips } from '@/kits/us-common-kit';
import { RepeatPicker } from '@/kits/us-plan-kit';
import {
  DRESS_MAX, HINT_MAX, NOTES_MAX, PLACE_MAX, REMIND_MAX, TITLE_MAX, isWrapped, occRoute, parseOccId, routes,
  type EventFields, type EventKind, type LocalDay, type Occ, type Row, type CalEvent, type Rule, type Scope, type SurprisePlan, type UsRef,
} from '../model';
import { ADDED, EDITOR, OUTCOME, fill, pick, remindLabel } from '../content/copy';
import { DRESS_CHIPS, HINT_EXAMPLES } from '../content/surprise';
import { buildOcc, normalizeSeries } from '../logic/expand';
import {
  ENDS_TOO_SOON, checkForm, formOf, formOfHandoff, formOfPlan, offsets, sameForm, toEvent, toFace, toFields, toPlan, toggleRemind, withAllDay, withDay, withEnd, withEndDay,
  withKind, withStart, withWrap, type Form, type FormCtx,
} from '../logic/form';
import { nameOf } from '../logic/face';
import { apartLine, dayText, shortWhen, wallAt } from '../logic/time';
import { addIdea, createEvent, previewSeries, removeEvent, restoreEvent, restoreOcc, saveOneOff, saveSeries, saveThisOne } from '../data/store';
import { createSurprise, removeSurprise, saveSurprise } from '../data/surprise';
import { background } from '../data/core';
import { useCalendar, useDefaultRemind, useOcc, type Calendar } from '../data/hooks';
import { ClockField, DayField } from '../ui/fields';
import { useLeave } from '../ui/leave';
import { PlaceholderFace } from '../ui/SurpriseCard';
import { Gone } from './EventDetail';

export interface Intake { title: string; day?: string; minutes?: number; kind?: string; from?: UsRef }

type Job =
  | { type: 'create'; ideaId?: string; from?: UsRef | null }
  | { type: 'one-off'; occ: Occ }
  | { type: 'this-one'; occ: Occ & { occDay: LocalDay }; series: EventFields }
  | { type: 'series'; ev: Row<CalEvent>; occDay: LocalDay }
  | { type: 'surprise'; occ: Occ; plan: SurprisePlan };

function useFormCtx(): FormCtx {
  const { me, today, tz } = useCalendar();
  const [defaultRemind] = useDefaultRemind();
  return useMemo(() => ({ me: me.id, today, tz, defaultRemind, nowClock: wallAt(now(), tz).clock }), [me.id, today, tz, defaultRemind]);
}

export function NewEvent({ intake, onSaved }: { intake: Intake | null; onSaved(day: LocalDay): void }): ReactElement {
  const c = useCalendar();
  const ctx = useFormCtx();
  const nav = useNav();
  if (c.loading) return <Waiting title="New plan" />;
  // The editor keeps what it opened with, so later renders of this line change nothing.
  const made = startOf(c, ctx, nav.query, intake);
  return <Editor key={nav.query.toString()} title="New plan" start={made.form} job={made.job} ctx={ctx} onSaved={onSaved} />;
}

function startOf(c: Calendar, ctx: FormCtx, q: URLSearchParams, intake: Intake | null): { form: Form; job: Job } {
  if (intake) return { form: formOfHandoff(intake, ctx), job: { type: 'create', from: intake.from } };
  const day = q.get('day') ?? undefined;
  const idea = c.ideas.find((i) => i.id === q.get('someday'));
  if (idea) {
    const form = formOfHandoff({ title: idea.data.title, day }, ctx);
    return {
      form: { ...form, emoji: idea.data.emoji ?? null, notes: idea.data.note ?? '', who: idea.data.who ?? 'both' },
      job: { type: 'create', ideaId: idea.id, from: idea.data.from },
    };
  }
  const key = q.get('dup');
  const id = key ? parseOccId(key) : null;
  const ev = key ? c.events.find((e) => e.id === (id?.eventId ?? key)) : undefined;
  if (ev && !isWrapped({ surprise: ev.data.surprise })) {
    const occ = buildOcc(ev, id?.occDay ?? null, id ? c.exceptions.find((x) => x.id === key) : undefined);
    return { form: formOf(occ, null, ctx), job: { type: 'create' } };
  }
  const form = formOfHandoff({ title: '', day: day ?? c.today }, ctx);
  return { form: q.get('surprise') === '1' && c.partner ? withWrap(form, true) : form, job: { type: 'create' } };
}

/** What became of the plan while its editor was open. */
type Fate = 'here' | 'removed' | 'moved';

export function EditEvent({ eventId, occDay, scope, onSaved }: { eventId: string; occDay: LocalDay | null; scope: Scope; onSaved(day: LocalDay): void }): ReactElement {
  const c = useCalendar();
  const ctx = useFormCtx();
  const found = useOcc(eventId, occDay);
  // The editor keeps what it opened with. My partner may move or remove the plan meanwhile; my words stay on screen.
  const opened = useRef<{ form: Form; job: Job; title: string } | null>(null);
  if (!opened.current && found.status === 'found') opened.current = jobOf(c, ctx, found.occ, scope);
  if (opened.current) {
    const fate: Fate = found.status === 'removed' || found.status === 'missing' ? 'removed' : found.status === 'redirect' && opened.current.job.type !== 'one-off' ? 'moved' : 'here';
    return <Editor title={opened.current.title} start={opened.current.form} job={opened.current.job} ctx={ctx} fate={fate} onSaved={onSaved} />;
  }
  if (found.status === 'loading') return <Waiting title="Change plan" />;
  if (found.status === 'redirect') return <Forward to={`${found.path}/edit?scope=${scope}`} />;
  // The plan's own page says that it is gone, and can bring it back.
  if (found.status === 'removed') return <Forward to={routes.event(eventId, occDay)} />;
  return <Gone />;
}

function jobOf(c: Calendar, ctx: FormCtx, occ: Occ, scope: Scope): { form: Form; job: Job; title: string } | null {
  const ev = c.events.find((e) => e.id === occ.eventId);
  if (!ev) return null;
  if (isWrapped(occ)) {
    const plan = c.plans.get(occ.eventId);
    return plan && occ.surprise!.by === c.me.id ? { form: formOfPlan(plan, occ, ctx), job: { type: 'surprise', occ, plan }, title: 'Change the surprise' } : null;
  }
  if (occ.occDay === null) return { form: formOf(occ, null, ctx), job: { type: 'one-off', occ }, title: 'Change plan' };
  const base = buildOcc(ev, occ.occDay);
  if (scope === 'all') {
    return {
      form: formOf(base, ev.data.repeat ?? null, ctx), job: { type: 'series', ev, occDay: occ.occDay },
      title: ev.data.day < c.today ? 'Change every one from now on' : 'Change every one',
    };
  }
  return { form: formOf(occ, null, ctx), job: { type: 'this-one', occ: occ as Occ & { occDay: LocalDay }, series: toFields(formOf(base, null, ctx)) }, title: `Just ${dayText(occ.day, c.today)}` };
}

function Forward({ to }: { to: string }): ReactElement {
  const nav = useNav();
  useEffect(() => nav.go(to, { replace: true }), [nav, to]);
  return <Waiting title="Change plan" />;
}
const Waiting = ({ title }: { title: string }): ReactElement => <Screen title={title}><Skeleton className="h-40 rounded-card" /></Screen>;

/** What a save leaves to do: the day to show, a plan to open, a line to say. */
interface Saved { day: LocalDay; open?: string; line?: string; undo?: () => void }

const KINDS: { value: EventKind; label: string; icon?: string }[] = [
  { value: 'plain', label: 'Plain' }, { value: 'date', label: 'Date night', icon: '🌙' }, { value: 'trip', label: 'Trip', icon: '🧳' },
];

function Editor({ title, start: initial, job, ctx, fate = 'here', onSaved }: {
  title: string; start: Form; job: Job; ctx: FormCtx; fate?: Fate; onSaved(day: LocalDay): void;
}): ReactElement {
  const c = useCalendar();
  const go = useLeave();
  // What the form opened with: a change that arrives while I type must not count as mine.
  const [first] = useState(initial);
  const [opened] = useState(job);
  const [f, set] = useState(initial);
  const [ending, setEnding] = useState(initial.end !== null || initial.endDay !== null);
  const dayId = 'us-calendar-day';

  const partnerTz = c.apart.apartMode && c.apart.partner && c.apart.partner.tz !== c.tz ? c.apart.partner.tz : null;
  const problem = checkForm(f);
  // A form nobody has typed in yet is not wrong; the footer still says what is missing.
  const untouched = sameForm(f, first);
  const errorOf = (field: string): string | undefined => (problem?.field === field && !untouched ? problem.reason : undefined);
  const wrapped = f.wrap !== null;
  const canRepeat = !wrapped && job.type !== 'this-one' && job.type !== 'surprise';
  const isNew = opened.type === 'create';
  const showEnd = ending || f.kind === 'trip';

  const upTo = opened.type === 'create' ? routes.day((first.day || c.today) as LocalDay) : opened.type === 'series' ? routes.event(opened.ev.id, opened.occDay) : occRoute(opened.occ);
  const leave = (): void => {
    if (untouched) return go.back(upTo);
    void confirmDialog({ title: 'Leave without saving?', confirmLabel: 'Leave', cancelLabel: 'Keep editing' }).then((yes) => {
      if (yes) go.back(upTo);
    });
  };

  // One tap, one plan. The ref answers a second tap before React has drawn the first one.
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const submit = async (): Promise<void> => {
    if (problem || saving.current) return;
    saving.current = true;
    setBusy(true);
    let done: Saved | null = null;
    try {
      done = await write();
    } finally {
      // Once it is saved this screen is on its way out, and stays closed for further taps.
      if (!done) {
        saving.current = false;
        setBusy(false);
      }
    }
    if (!done) return;
    sfx.play('place');
    haptics.light();
    onSaved(done.day);
    if (done.open) go.backTo(done.open);
    else go.back(routes.day(done.day));
    if (done.line) toast(done.line, { icon: '🗓️', key: 'us-calendar.added', duration: 6000, ...(done.undo ? { action: { label: 'Undo', onClick: done.undo } } : {}) });
  };

  const write = async (): Promise<Saved | null> => {
    // A rhythm that does not include the chosen day starts on its first real day.
    const shaped = f.repeat && opened.type !== 'series' ? normalizeSeries(f.day as LocalDay, f.endDay, f.repeat) : null;
    const form: Form = shaped ? { ...f, day: shaped.day, endDay: shaped.endDay, repeat: shaped.repeat } : f;
    const before = toFields(first);
    const after = toFields(form);
    if (fate !== 'here' && opened.type !== 'create') {
      const back = bringBack(after, form);
      if (back) return back;
    }
    switch (opened.type) {
      case 'create': {
        const when = shortWhen({ allDay: after.allDay, day: after.day, endDay: after.endDay ?? after.day, start: after.start ?? undefined }, c.today);
        if (form.wrap) {
          const id = await createSurprise(toPlan(form, opened.from), toFace(form), c);
          return { day: after.day, line: `All wrapped up · ${when}`, undo: () => {
            const made = c.events.find((e) => e.id === id);
            removeSurprise(buildOcc(made ?? { id, data: { v: 1, ...after, title: '' } }, null), c);
          } };
        }
        const id = createEvent(toEvent(form, { repeat: form.repeat, from: opened.from }), opened.ideaId);
        return { day: after.day, line: fill(pick(ADDED.one, id), { when }), undo: () => void removeEvent(id, c) };
      }
      case 'one-off':
        saveOneOff(opened.occ, before, after, form.repeat, c);
        return { day: after.day, ...(form.repeat ? { open: routes.event(opened.occ.eventId, after.day) } : {}) };
      case 'this-one':
        saveThisOne(opened.occ, opened.series, before, after, c);
        return { day: after.day };
      case 'surprise':
        saveSurprise(opened.occ, toPlan(form, opened.plan.from), toFace(form), c);
        return { day: after.day };
      case 'series': {
        const { occDay } = opened;
        // My partner may have changed the series since: what I did not touch stays theirs.
        const ev = c.events.find((e) => e.id === opened.ev.id) ?? opened.ev;
        const { plan, drops } = previewSeries(ev, occDay, after, form.repeat, c.exceptions, c.today);
        if (plan.mode === 'empty') {
          toast(ENDS_TOO_SOON, { tone: 'warn' });
          return null;
        }
        if (drops > 0 && !(await confirmDialog({
          title: 'Change every one from now on?', body: `This resets ${drops} one-day ${drops === 1 ? 'change that is' : 'changes that are'} still to come.`, confirmLabel: 'Change them',
        }))) return null;
        const id = saveSeries(ev, occDay, before, after, plan, c);
        if (plan.mode === 'finished') return { day: occDay, line: 'This one has finished. Duplicate it to start again.' };
        const moved = plan.mode === 'split' || plan.day !== ev.data.day || !plan.repeat;
        return { day: after.day, ...(moved ? { open: routes.event(id, plan.repeat ? (after.day >= plan.day ? after.day : plan.day) : null) } : {}) };
      }
    }
  };

  /** Saving a plan that went away under the form. Null when it is simply back and the save can go on as usual. */
  const bringBack = (after: EventFields, form: Form): Saved | null => {
    const asNew = (): Saved => {
      const id = createEvent(toEvent(form, { repeat: form.repeat }));
      return { day: after.day, open: routes.event(id, form.repeat ? after.day : null) };
    };
    if (opened.type === 'create') return null;
    if (opened.type === 'surprise') {
      // Its secret half went with it, so it is wrapped up again from what is on screen.
      background('wrapping it up again', createSurprise({ ...opened.plan, ...toPlan(form, opened.plan.from) }, toFace(form), c));
      return { day: after.day };
    }
    const id = opened.type === 'series' ? opened.ev.id : opened.occ.eventId;
    const ev = c.events.find((e) => e.id === id);
    if (fate === 'moved' || !ev) return asNew();
    if (ev.data.deletedAt != null) restoreEvent(id);
    if (opened.type !== 'one-off') restoreOcc(id, opened.type === 'series' ? opened.occDay : opened.occ.occDay);
    return null;
  };

  const keepAsIdea = (): void => {
    if (!f.title.trim() || saving.current) return;
    saving.current = true;
    if (opened.type === 'create' && !opened.ideaId) {
      addIdea({ title: f.title.trim(), emoji: f.emoji, note: f.notes.trim().slice(0, 280), who: f.who === 'both' ? null : f.who, from: opened.from }, c);
    }
    sfx.play('pop');
    go.back(routes.someday);
    toast(ADDED.idea, { icon: '🫙', key: 'us-calendar.idea' });
  };

  const goneId = opened.type === 'create' ? '' : opened.type === 'series' ? opened.ev.id : opened.occ.eventId;
  const goneBy = nameOf(c.events.find((e) => e.id === goneId)?.data.deletedBy ?? c.partner?.id ?? '', c.me, c.partner);
  const apart = f.day && !f.allDay ? apartLine({ allDay: false, day: f.day, start: f.start, tz: f.tz }, c.apart) : null;
  const placeOf = (id: string, tz: string): string => c.profile.places[id]?.label || tz.split('/').pop()!.replaceAll('_', ' ');

  return (
    <Screen
      title={title} back={leave}
      footer={(
        <div>
          {problem && <p className="pb-1.5 text-center text-sm text-ink-2">{problem.reason}</p>}
          <Button block loading={busy} disabled={problem !== null} onClick={() => background('saving a plan', submit())}>
            {isNew ? (wrapped ? 'Wrap it up' : 'Add to calendar') : fate === 'removed' ? EDITOR.putBack : fate === 'moved' ? EDITOR.ownPlan : 'Save'}
          </Button>
        </div>
      )}
    >
      <div className="space-y-5">
        {!busy && fate !== 'here' && (
          <Card className="bg-accent-soft" role="status">
            <p className="font-bold">{fate === 'moved' ? EDITOR.moved : fill(EDITOR.gone, { name: goneBy })}</p>
            <p className="text-sm">{fate === 'moved' ? EDITOR.movedBody : EDITOR.goneBody}</p>
          </Card>
        )}
        {isNew && first.day === '' && !f.day && (
          <Card className="bg-accent-soft">
            <p className="mb-2 font-bold">No day yet. That's fine.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => {
                const el = document.getElementById(dayId) as HTMLInputElement | null;
                el?.focus();
                el?.scrollIntoView({ block: 'center' });
              }}>Pick a day</Button>
              <Button size="sm" variant="secondary" disabled={!f.title.trim()} onClick={keepAsIdea}>Keep it in Someday</Button>
            </div>
          </Card>
        )}
        <TextField
          label="Title" value={f.title} onChange={(v) => set({ ...f, title: v })} maxLength={TITLE_MAX} error={errorOf('title')} autoFocus={isNew && !first.title}
          leading={f.emoji ?? undefined} placeholder={wrapped ? 'What it really is' : 'Dinner, dentist, dolphins…'}
        />
        {wrapped && <p className="-mt-3 text-sm text-ink-2"><span aria-hidden="true">🤫 </span>Only you can see this part. {c.partner?.name} gets the card further down.</p>}
        <Group label="Kind">
          {KINDS.map((k) => (
            <Chip key={k.value} selected={f.kind === k.value} icon={k.icon} onClick={() => set(withKind(f, k.value, ctx))}>{k.label}</Chip>
          ))}
        </Group>
        {f.kind !== 'date' && !wrapped && (
          <div><Label>Whose</Label><WhoChips label="Whose" value={f.who} onChange={(who) => set({ ...f, who })} /></div>
        )}
        <Switch label="All day" value={f.allDay} onChange={(on) => set(withAllDay(f, on, ctx))} />
        <div className="flex gap-3">
          <DayField label="Day" id={dayId} value={f.day} error={errorOf('day')} onChange={(day) => set(withDay(f, day))} />
          {!f.allDay && <ClockField label="Starts" value={f.start} onChange={(v) => set(withStart(f, v, ctx, partnerTz))} />}
        </div>
        {showEnd ? (
          <div>
            <div className="flex gap-3">
              <DayField label="Until" value={f.endDay ?? f.day} min={f.day || undefined} error={errorOf('endDay')} onChange={(day) => set(withEndDay(f, day || null))} />
              {!f.allDay && <ClockField label="Ends" value={f.end ?? ''} error={errorOf('end')} hint={f.overnight ? 'ends the next day' : undefined} onChange={(v) => set(withEnd(f, v, ctx, partnerTz))} />}
            </div>
            {(f.end || f.endDay) && f.kind !== 'trip' && (
              <Button size="sm" variant="ghost" onClick={() => {
                set(withEnd(withEndDay(f, null), null, ctx, partnerTz));
                setEnding(false);
              }}>No end</Button>
            )}
          </div>
        ) : <Button size="sm" variant="ghost" className="-mt-2" onClick={() => setEnding(true)}>Add an end</Button>}
        {partnerTz && !f.allDay && (
          <Group label="Whose clock">
            <Chip selected={f.tz !== partnerTz} onClick={() => set({ ...f, tz: c.tz })}>Mine ({placeOf(c.me.id, c.tz)})</Chip>
            <Chip selected={f.tz === partnerTz} onClick={() => set({ ...f, tz: partnerTz })}>{c.partner!.name}'s ({placeOf(c.partner!.id, partnerTz)})</Chip>
          </Group>
        )}
        {apart && <p className="-mt-2 text-sm text-ink-2">{apart}</p>}
        {canRepeat && (
          <div>
            <Label>Repeats</Label>
            <RepeatPicker
              value={f.repeat ?? undefined} onChange={(r) => set({ ...f, repeat: (r?.mode === 'schedule' ? r : null) as Rule | null })}
              anchor={f.day || c.today} weekStartsOn={c.profile.weekStartsOn}
            />
            {errorOf('repeat') && <p role="alert" className="mt-1 text-sm font-bold text-bad">{errorOf('repeat')}</p>}
          </div>
        )}
        <TextField label="Place" optional value={f.place} onChange={(place) => set({ ...f, place })} maxLength={PLACE_MAX} />
        <div>
          <Label>Reminders</Label>
          <div role="group" aria-label="Reminders" className="flex flex-wrap gap-2">
            {[...new Set([...offsets(f), ...f.remind])].sort((a, b) => a - b).map((m) => (
              <Chip key={m} selected={f.remind.includes(m)} disabled={!f.remind.includes(m) && f.remind.length >= REMIND_MAX} onClick={() => set(toggleRemind(f, m))}>{remindLabel(m, f.allDay)}</Chip>
            ))}
          </div>
          {f.remind.length > 0 && c.partner && !wrapped && (
            <div className="mt-3"><Label>Remind</Label><WhoChips label="Remind" value={f.remindWho ?? f.who} onChange={(who) => set({ ...f, remindWho: who === f.who ? null : who })} /></div>
          )}
        </div>
        <TextArea label="Notes" optional value={f.notes} onChange={(notes) => set({ ...f, notes })} maxLength={NOTES_MAX} minRows={3} />
        {'from' in opened && opened.from && <p className="flex flex-wrap items-center gap-2 text-sm text-ink-2">Started as <RefChip target={opened.from} size="sm" /></p>}
        {isNew && !f.repeat && (
          <PartnerGate compact title="A surprise needs someone to surprise">
            <Switch label="Make it a surprise" description={`${c.partner?.name ?? 'Your partner'} only sees that something is planned.`} value={wrapped} onChange={(on) => set(withWrap(f, on))} />
          </PartnerGate>
        )}
        {f.wrap && <WrapFields f={f} set={set} error={errorOf('wrap')} />}
        {opened.type === 'one-off' && opened.occ.state.outcome?.no && <p className="text-sm text-ink-2">{OUTCOME.newDay}: a new day starts this one fresh.</p>}
      </div>
    </Screen>
  );
}

/** What the other one gets to see, with the card itself as a live preview. */
function WrapFields({ f, set, error }: { f: Form; set(f: Form): void; error?: string }): ReactElement {
  const { partner, me } = useCalendar();
  const w = f.wrap!;
  const change = (patch: Partial<typeof w>): void => set({ ...f, wrap: { ...w, ...patch } });
  const hint = pick(HINT_EXAMPLES, f.day);
  const day = f.day || '2000-01-01';
  return (
    <Card variant="outline" className="space-y-4">
      <h2 className="font-display text-xl">What {partner?.name ?? 'your partner'} sees</h2>
      <SegmentedControl<'hours' | 'day'>
        label="Keep free" block size="sm" value={w.keep} onChange={(keep) => change({ keep, chosen: true })} options={[{ value: 'hours', label: 'These hours' }, { value: 'day', label: f.endDay && !f.overnight ? 'These days' : 'The whole day' }]}
      />
      {w.keep === 'hours' && (
        <div className="flex gap-3">
          <ClockField label="Free from" value={w.start} onChange={(start) => change({ start })} />
          <ClockField label="Free until" value={w.end} error={error} onChange={(end) => change({ end })} />
        </div>
      )}
      <div>
        <TextField label="Dress" optional value={w.dress} onChange={(dress) => change({ dress })} maxLength={DRESS_MAX} />
        <div className="scrollbar-none -mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {DRESS_CHIPS.map((d) => <Chip key={d} selected={w.dress === d} onClick={() => change({ dress: w.dress === d ? '' : d })}>{d}</Chip>)}
        </div>
      </div>
      <TextField label="Hint" optional value={w.hint} onChange={(v) => change({ hint: v })} maxLength={HINT_MAX} placeholder={hint} />
      <div className="rounded-control bg-surface-2 p-3" aria-label="Preview">
        <PlaceholderFace compact occ={{
          allDay: w.keep === 'day', start: w.start, end: w.end, day, endDay: f.endDay ?? day, surprise: { by: me.id, keep: w.keep, dress: w.dress.trim() || undefined, hint: w.hint.trim() || undefined },
        }} />
      </div>
    </Card>
  );
}

const Label = ({ children }: { children: ReactNode }): ReactElement => <p className="mb-1.5 px-1 text-sm font-extrabold">{children}</p>;
const Group = ({ label, children }: { label: string; children: ReactNode }): ReactElement => (
  <div><Label>{label}</Label><div role="group" aria-label={label} className="flex flex-wrap gap-2">{children}</div></div>
);
