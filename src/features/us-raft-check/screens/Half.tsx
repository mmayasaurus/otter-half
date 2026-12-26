// My half, one step per screen (spec 3.3). What I write is a private draft until I tuck it in.
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { X } from 'lucide-react';
import { newId } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { rng } from '@/core/gamekit';
import { useNav } from '@/core/nav';
import { Button, Card, Chip, IconButton, Row, Screen, Stack, TextArea, TextField, confirmDialog, toast } from '@/core/ui';
import { canHandoff, useThanks } from '@/kits/us-common-kit';
import { saveForLater, sealErrorMessage } from '@/kits/us-seal-kit';
import { SMALL_PLANS, STEP_HELP, stepTitle } from '../content';
import { useHalf } from '../data';
import type { PrepNote } from '../data';
import { MAX, canTuckIn, emptyDraft, insertAt, isTopic, stepFilled, thanksGiven } from '../logic/half';
import { targetOwnId } from '../logic/ids';
import { stepsOf } from '../logic/room';
import { checkPath, parkedRef, report } from '../model';
import { useRaft } from '../raft';
import type { Draft, Step } from '../types';
import { CurrentPicker } from '../ui/CurrentPicker';
import { NoteChips } from '../ui/NoteChips';
import { NudgeLine, useNudge } from '../ui/Nudge';
import type { NudgeView } from '../ui/Nudge';
import { GivenThanks, ThanksFields, ThanksTray, useThanksDrop } from '../ui/Thanks';
import { Drifted, Loading, RangeLine, StepDots, StepTitle, caretIn, warn } from '../ui/bits';
import { PartnerGateScreen } from './Start';
import { TopicStep, choiceOf } from './TopicStep';
import type { TopicChoice } from './TopicStep';

let toldSaved = false;

export function Half({ step }: { step: string }): ReactElement {
  const nav = useNav();
  const raft = useRaft();
  const { me, partner, checks, pairs, week, now, loaded, draft } = raft;
  const wanted = nav.query.get('for');
  const editing = nav.query.get('edit') ?? draft?.editing;
  // The draft belongs to no check yet: if the other half lands while I write, mine simply joins it.
  const id = editing ?? targetOwnId(checks, me.id, partner?.id, week, now, wanted);
  if (!loaded) return <Loading title="My half" />;
  if (editing && !pairs.get(editing)?.mine) return <Drifted />;
  return <PartnerGateScreen>{(p) => <HalfSteps key={editing ? `edit-${editing}` : 'new'} target={id} editing={!!editing} partner={p} wantedStep={step} />}</PartnerGateScreen>;
}

function HalfSteps({ target, editing, partner, wantedStep }: { target: string; editing: boolean; partner: Member; wantedStep: string }): ReactElement {
  const nav = useNav();
  const { me, profile, draft: saved, editDraft, setDraft, prefs, now } = useRaft();
  const [tucking, setTucking] = useState<string | null>(null); // from the tap on, the target no longer moves
  const checkId = tucking ?? target;
  const busy = tucking !== null;
  const half = useHalf(checkId);
  const { state } = half.pair;
  const [justGiven, setJustGiven] = useState(false);
  const [choice, setChoice] = useState<TopicChoice | null>(null);
  const [aloud, setAloud] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);

  // Edit: bring the sealed words back into the draft, once.
  const loading = editing && saved?.editing !== checkId;
  const asked = useRef(false);
  const { startEdit } = half;
  useEffect(() => {
    if (!loading || asked.current || !state.ready || leaving.current) return;
    asked.current = true;
    const begin = async (): Promise<void> => {
      if (saved && !saved.editing && canTuckIn(saved) && !(await confirmDialog({ title: 'Edit this one instead?', body: "The half you've started will be replaced.", confirmLabel: 'Edit this one', cancelLabel: 'Go back' }))) return nav.back();
      if (!startEdit()) nav.go(checkPath(checkId), { replace: true });
    };
    begin().catch(report('opening an edit'));
  }, [loading, state.ready, saved, startEdit, nav, checkId]);

  const draft: Draft = saved ?? emptyDraft(prefs.length, now);
  const edit = (change: (d: Draft) => Draft): void => editDraft((d) => change(saved ? d : { ...d, length: prefs.length }));
  const steps = stepsOf(draft.length);
  const step: Step = steps.includes(wantedStep as Step) ? (wantedStep as Step) : 'thanks';
  const at = steps.indexOf(step);
  const last = at === steps.length - 1;
  const nudge = useNudge(checkId, step, { me: me.name, partner: partner.name }, profile.apartMode);
  const query = editing ? `?edit=${checkId}` : nav.query.get('for') ? `?for=${nav.query.get('for')}` : '';

  const wrong = step !== wantedStep;
  useEffect(() => {
    if (wrong) nav.go(`/half/thanks${query}`, { replace: true });
  }, [wrong, nav, query]);

  const thanks = draft.body.thanks;
  const drop = useThanksDrop(thanks?.text ?? '', thanks?.current, (given) => {
    edit((d) => ({ ...d, body: { ...d.body, thanks: given } }));
    setJustGiven(true);
  });
  // The draft is saved a moment after a change. If the app was closed inside that moment, right after a thank-you
  // left, the note itself says so: it is mine, in the same words, and newer than the draft.
  const sent = useThanks({ from: me.id, kind: 'note' });
  const left = saved && thanks && !thanks.id && thanks.text.trim() ? sent.find((n) => n.at >= saved.at && n.text === thanks.text.trim()) : undefined;
  useEffect(() => {
    if (left && !drop.busy) editDraft((d) => (d.body.thanks && !d.body.thanks.id ? { ...d, body: { ...d.body, thanks: { ...d.body.thanks, id: left.id } } } : d));
  }, [left, drop.busy, editDraft]);
  if (loading) return <Loading title="My half" />;

  /** Leaving the topic step any other way than "write it here" takes what was written there back out. */
  const settle = (d: Draft): Draft => {
    if (step !== 'topic' || !choice || choice === 'write' || !d.topic) return d;
    const { topic: _gone, ...rest } = d;
    return rest;
  };
  const goTo = (next: Step): void => {
    setJustGiven(false);
    if (saved) edit((d) => ({ ...settle(d), step: next }));
    nav.go(`/half/${next}${query}`, { replace: true });
  };
  const close = (): void => {
    if (canTuckIn(draft) && !toldSaved) {
      toldSaved = true;
      toast('Saved. Only you can see it.');
    }
    if (settle(draft) !== draft) edit(settle);
    nav.go('/', { replace: true });
  };
  const use = (note: PrepNote, max: number, text: string, put: (d: Draft, text: string) => Draft): void => {
    const next = insertAt(text, note.text, caretIn(box), max);
    edit((d) => ({ ...put(d, next), usedPrep: [...d.usedPrep, note.id] }));
  };

  const tuck = async (): Promise<void> => {
    let ready = draft;
    if (thanks?.text.trim() && !thanksGiven(draft)) {
      const send = await confirmDialog({ title: 'Drop your thank-you in the jar first?', body: `It's written, but ${partner.name} can't find it yet.`, confirmLabel: 'Go and drop it in', cancelLabel: 'Leave it out' });
      if (send) return goTo('thanks');
      ready = { ...draft, body: { ...draft.body, thanks: undefined } };
      if (!canTuckIn(ready)) return;
    }
    leaving.current = true;
    setTucking(checkId);
    try {
      if (editing) await half.saveEdit(ready);
      else await half.tuckIn(ready);
      nav.go(checkPath(checkId), { replace: true });
    } catch (e) {
      leaving.current = false;
      report('tucking in a half')(e);
      warn(sealErrorMessage(e));
      setTucking(null);
    }
  };

  // The topic step has three ways through, and only one of them writes anything into the half.
  const picked = choice ?? choiceOf(draft.topic);
  const next = async (): Promise<void> => {
    if (step === 'topic' && picked === 'aloud' && aloud.trim()) {
      await saveForLater(parkedRef(newId()), aloud.trim(), 'raft-check');
      toast('Parked. You can both see the title.');
      setAloud('');
    }
    if (last) return tuck();
    goTo(steps[at + 1]);
  };
  const filled = step === 'topic' ? (picked === 'nothing' || (picked === 'aloud' ? aloud.trim() !== '' : isTopic(draft.topic))) : stepFilled(draft, step);
  const unsent = step === 'thanks' && !thanksGiven(draft) && !editing;
  const locked = editing && state.mine?.locked;

  const footer = locked ? undefined : (
    <Row gap={2}>
      {!last && <Button variant="ghost" onClick={() => goTo(steps[at + 1])}>Skip</Button>}
      {unsent
        ? <Button className="flex-1" disabled={!thanks?.text.trim()} loading={drop.busy} onClick={drop.drop}>Drop it in the jar</Button>
        : last
          ? <Button className="flex-1" loading={busy} disabled={!canTuckIn(draft)} onClick={() => void tuck()}>{editing ? 'Save changes' : 'Tuck in my half'}</Button>
          : <Button className="flex-1" disabled={!filled && !(step === 'thanks' && editing)} onClick={() => void next().catch(report('moving on'))}>Next</Button>}
    </Row>
  );

  return (
    <Screen title="My half" back={() => (at > 0 ? goTo(steps[at - 1]) : close())} backLabel={at > 0 ? 'Previous step' : 'Back'} tone={step === 'topic' ? 'neutral' : undefined}
      actions={<IconButton label="Close, keep it for later" icon={X} onClick={close} />} footer={footer}>
      <div ref={box} key={step} className="rc-fade flex flex-col gap-4">
        <StepDots count={steps.length} at={at} label={stepTitle(step, draft.length)} />
        <div>
          <StepTitle id={step}>{stepTitle(step, draft.length)}</StepTitle>
          <p className="mt-1 text-ink-2">{STEP_HELP[step as keyof typeof STEP_HELP]}</p>
        </div>
        <RangeLine />
        {locked && (
          <Card tone="neutral">
            <p className="text-ink">This half has opened already, so it stays as it was. Your changes are still here if you want to copy them.</p>
            <Button variant="secondary" className="mt-3" onClick={() => { leaving.current = true; setDraft(null); nav.go(checkPath(checkId), { replace: true }); }}>Let the changes go</Button>
          </Card>
        )}
        {!(step === 'thanks' && (thanksGiven(draft) || editing)) && <NudgeLine nudge={nudge} />}
        <Fields step={step} draft={draft} edit={edit} use={use} nudge={nudge} checkId={checkId} editing={editing} fresh={justGiven} partner={partner}
          choice={picked} onChoice={setChoice} aloud={aloud} onAloud={setAloud} onSkip={() => goTo(steps[at + 1])} />
        {step === 'thanks' && !editing && !canTuckIn(draft) && (
          <Button variant="ghost" size="sm" className="self-center" onClick={() => edit((d) => ({ ...d, length: d.length === 'quick' ? 'standard' : 'quick' }))}>
            {draft.length === 'quick' ? 'This is Quick. Make it Standard' : 'This is Standard. Make it Quick'}
          </Button>
        )}
      </div>
    </Screen>
  );
}

interface FieldsProps {
  step: Step; draft: Draft; edit(change: (d: Draft) => Draft): void; nudge: NudgeView | null; checkId: string; editing: boolean; fresh: boolean; partner: Member;
  use(note: PrepNote, max: number, text: string, put: (d: Draft, text: string) => Draft): void;
  choice: TopicChoice; onChoice(c: TopicChoice): void; aloud: string; onAloud(t: string): void; onSkip(): void;
}

function Fields(p: FieldsProps): ReactElement {
  const nav = useNav();
  const { me, profile } = useRaft();
  const { step, draft, edit, nudge, checkId, use } = p;
  const { body } = draft;
  const q = nudge ? { q: nudge.text } : {};
  /** The nudge is stored as it read when I first answered; changing the words later keeps it. */
  const answered = (key: 'well' | 'week', text: string) => (d: Draft): Draft => ({ ...d, body: { ...d.body, [key]: { ...(d.body[key]?.text.trim() && d.body[key]?.q ? { q: d.body[key]?.q } : q), text } } });

  if (step === 'thanks') {
    if (body.thanks?.id) return <GivenThanks thanks={body.thanks} fresh={p.fresh} {...(p.editing ? { note: 'Already in the jar' } : {})} />;
    if (p.editing) return <p className="text-ink-2">Thank-yous go straight to the jar, any day you like.</p>;
    const change = (text: string, current: NonNullable<Draft['body']['thanks']>['current']): void => edit((d) => ({ ...d, body: { ...d.body, thanks: { id: '', text, ...(current ? { current } : {}) } } }));
    return (
      <Stack gap={4}>
        <ThanksTray title={`From ${p.partner.name}, since last time`} />
        <ThanksFields text={body.thanks?.text ?? ''} current={body.thanks?.current} onChange={change} />
        <NoteChips step={step} used={draft.usedPrep} onPick={(n) => use(n, MAX.thanks, body.thanks?.text ?? '', (d, text) => ({ ...d, body: { ...d.body, thanks: { ...d.body.thanks, id: '', text } } }))} />
        <Button variant="ghost" size="sm" className="self-center" onClick={p.onSkip}>Said one this week already? That counts.</Button>
      </Stack>
    );
  }
  if (step === 'well' || step === 'week') {
    const text = body[step]?.text ?? '';
    return (
      <Stack gap={4}>
        <TextArea label={stepTitle(step, draft.length)} hideLabel value={text} maxLength={MAX[step]} minRows={4} onChange={(t) => edit(answered(step, t))}
          placeholder={step === 'well' ? 'Big or tiny. Tiny is good.' : 'Late Tuesday, parcel on Thursday, someone needs to buy bin bags'} />
        <NoteChips step={step} used={draft.usedPrep} onPick={(n) => use(n, MAX[step], text, (d, t) => answered(step, t)(d))} />
        {step === 'week' && (canHandoff('us-calendar') || canHandoff('us-lists')) && (
          <Row gap={2} wrap>
            {canHandoff('us-calendar') && <Button variant="ghost" size="sm" icon="📅" onClick={() => nav.open('us-calendar', '/')}>Look at the Calendar</Button>}
            {canHandoff('us-lists') && <Button variant="ghost" size="sm" icon="🧺" onClick={() => nav.open('us-lists', '/')}>Look at Lists</Button>}
          </Row>
        )}
      </Stack>
    );
  }
  if (step === 'topic') return <TopicStep draft={draft} edit={edit} use={use} partnerName={p.partner.name} choice={p.choice} onChoice={p.onChoice} aloud={p.aloud} onAloud={p.onAloud} />;
  if (step === 'ask') {
    const ask = body.ask ?? { currents: [] };
    const put = (patch: Partial<typeof ask>) => (d: Draft): Draft => ({ ...d, body: { ...d.body, ask: { currents: [], ...(d.body.ask ?? q), ...patch } } });
    return (
      <Stack gap={3}>
        <CurrentPicker value={ask.currents} onChange={(currents) => edit(put({ currents }))} />
        <TextField label="In your own words" value={ask.line ?? ''} maxLength={MAX.ask} placeholder="I'd love it if…" onChange={(line) => edit(put({ line }))} />
        <NoteChips step={step} used={draft.usedPrep} onPick={(n) => use(n, MAX.ask, ask.line ?? '', (d, line) => put({ line })(d))} />
      </Stack>
    );
  }
  const ideas = rng(`${checkId}/plan/${me.id}`).sample(SMALL_PLANS.filter((s) => !profile.apartMode || s.apart === 'ok'), 3);
  return (
    <Stack gap={3}>
      <TextField label="Something to look forward to" hideLabel value={body.plan ?? ''} maxLength={MAX.plan} placeholder="Pancakes on Saturday" onChange={(plan) => edit((d) => ({ ...d, body: { ...d.body, plan } }))} />
      <div role="group" aria-label="Small ideas" className="flex flex-wrap gap-2">
        {ideas.map((s) => <Chip key={s.text} onClick={() => edit((d) => ({ ...d, body: { ...d.body, plan: s.text } }))}>{s.text}</Chip>)}
      </div>
      <NoteChips step={step} used={draft.usedPrep} onPick={(n) => use(n, MAX.plan, body.plan ?? '', (d, plan) => ({ ...d, body: { ...d.body, plan } }))} />
    </Stack>
  );
}
