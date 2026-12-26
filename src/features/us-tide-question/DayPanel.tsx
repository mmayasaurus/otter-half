// Tide Question — one day's question, whatever phase it is in. The same panel is Home's today card and the day
// screen; it hands back its content and its thumb-zone footer so either screen can put them where they belong.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, Card, EmptyState, Row, Skeleton, Stack, confirmDialog, formatDay, toast } from '@/core/ui';
import { SyncWave } from '@/kits/us-common-kit';
import { PromptCard, allowedForMe } from '@/kits/us-prompt-kit';
import type { AnswerValue, Prompt } from '@/kits/us-prompt-kit';
import { SealError, sealErrorMessage, useTalkLater } from '@/kits/us-seal-kit';
import { LINES, SWAP_LIMIT_CAPTION, TOASTS } from './copy';
import { nextSwap } from './deal';
import { effectiveMark, marksFor, phaseOf, shelfOf, swapState } from './logic';
import { FEATURE, attemptPairId, newDay } from './model';
import type { LocalDay, Phase, TideDay } from './model';
import { sidesOf } from './pairs';
import { TheirsAhead, TheirsSealed } from './phases/Theirs';
import { Composer, canSeal } from './phases/Composer';
import { AdriftNote, DisplacedNote } from './phases/Notes';
import { Opened } from './phases/Opened';
import { Ready } from './phases/Ready';
import { SealSheet } from './phases/SealSheet';
import { Waiting } from './phases/Waiting';
import {
  editAnswer, ensureDay, markOpened, removeAnswer, sealAnswer, sendNow, setStar, swapDay, takeBack, wave, writeDraft,
} from './store';
import type { AnswerCtx } from './store';
import { useAnswerPair, usePrompt, useTide } from './tide';
import { useDraft } from './useDraft';

export interface PanelParts { content: ReactNode; footer?: ReactNode }
type Render = (parts: PanelParts) => ReactElement;

export function DayPanel({ dayId, children }: { dayId: LocalDay; children: Render }): ReactElement {
  const tide = useTide();
  const { net, deck, loaded, today, pick } = tide;
  const nav = useNav();
  const stored = tide.byId.get(dayId);
  const day = stored?.promptId ? stored : undefined;
  const isToday = dayId === today;
  const [trouble, setTrouble] = useState<'empty' | 'error' | null>(null);
  const [adHoc, setAdHoc] = useState<TideDay | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Deal today's question if neither phone has yet.
  useEffect(() => {
    if (!isToday || day || !loaded || deck !== 'ready') return undefined;
    if (net === 'connecting') return undefined;
    if (net === 'offline') {
      const p = pick(dayId);
      setAdHoc((cur) => (cur?.day === dayId ? cur : p && newDay(dayId, p)));
      setTrouble(p ? null : 'empty');
      return undefined;
    }
    let live = true;
    ensureDay(dayId, () => pick(dayId)).then((out) => {
      if (!live) return;
      setTrouble(out === 'empty' ? 'empty' : null);
      if (out === 'offline') {
        const p = pick(dayId);
        setAdHoc(p && newDay(dayId, p));
      }
    }, (e: unknown) => {
      console.error(`[${FEATURE}] dealing the day failed`, e);
      if (live) setTrouble('error');
    });
    return () => {
      live = false;
    };
  }, [isToday, day, loaded, deck, net, dayId, pick, attempt]);

  const provisional = !day && adHoc?.day === dayId ? adHoc : null;
  const shown = day ?? (isToday ? provisional : null);
  if (shown) return <LiveDay key={dayId} day={shown} provisional={!day}>{children}</LiveDay>;

  if (!loaded || (isToday && deck !== 'failed' && !trouble)) return children({ content: <Loading /> });
  if (!isToday) {
    if (tide.syncing && net !== 'offline') return children({ content: <Loading /> });
    return children({
      content: <EmptyState icon="🐚" title="Nothing washed up that day" action={<Button onClick={() => nav.go('/')}>Today's question</Button>} />,
    });
  }
  if (trouble === 'empty') {
    return children({
      content: <EmptyState icon="🌊" title="The tide's taking its time" body={LINES.topicsLink} action={<Button variant="secondary" onClick={() => nav.go('/settings')}>Choose topics</Button>} />,
    });
  }
  return children({
    content: (
      <EmptyState
        icon="🌊" title="The tide's taking its time" body="We couldn't fetch today's question just now."
        action={<Button variant="secondary" onClick={() => { setTrouble(null); tide.retryDeck(); setAttempt((n) => n + 1); }}>Try again</Button>}
      />
    ),
  });
}

function Loading(): ReactElement {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
      <Skeleton height={150} /><Skeleton height={24} width="60%" /><Skeleton height={110} />
    </div>
  );
}

const canAnswer = (phase: Phase): boolean => phase === 'fresh' || phase === 'theirs-only' || phase === 'theirs-sent';

function LiveDay({ day, provisional, children }: { day: TideDay; provisional: boolean; children: Render }): ReactElement {
  const tide = useTide();
  const { me, partner, partnerName, net, deck, today, pairs, drafts } = tide;
  const { prompt, known } = usePrompt(day);
  const sides = useMemo(() => sidesOf(pairs, day.day, day.promptId), [pairs, day.day, day.promptId]);
  const { state, pair } = useAnswerPair(attemptPairId(day.day, day.promptId, sides.nextGen));
  const draft = useDraft(day.day, day.promptId);
  const talkLater = useTalkLater('in-person');
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<AnswerValue | null>(null);
  const [again, setAgain] = useState(false);
  const [autoOpen, setAutoOpen] = useState(false);
  const [justSealed, setJustSealed] = useState(false);
  const [justOpened, setJustOpened] = useState(false);

  const paired = !!day.pairedAt || marksFor(day).length >= 2;
  const phase: Phase = paired && day.seen[me.id] ? 'open' : phaseOf(day, me.id, partner?.id ?? null);
  const saved = drafts.get(day.day);
  const drifted = saved?.drifted === true;
  const myMark = effectiveMark(day, me.id);
  const ctx: AnswerCtx = { day, me, partner, prompt, pair };
  const swap = provisional ? 'no' : swapState(day, { online: net === 'online', shelf: shelfOf(day, me.id, partner?.id ?? null, today, false) });

  const mySwap = useSwapWatch(day);
  useArrivalSound(phase, justSealed);
  const doSwap = (silent = false): void => {
    if (swap === 'offline') {
      toast(TOASTS.swapOffline);
      return;
    }
    const next = nextSwap(tide.dealCtx(day.day), day);
    if (!next) {
      if (!silent) toast(TOASTS.swapNone);
      return;
    }
    void run(async () => {
      mySwap.current = next.id;
      const out = await swapDay(day.day, day.promptId, next);
      if (out !== 'done') mySwap.current = null;
      if (out === 'done' && !silent) sfx.play('splash', { volume: 0.5 });
      if (out === 'offline' && !silent) toast(TOASTS.swapOffline);
    });
  };
  // A question this member has switched off is passed over without a word (spec 4.2 step 5).
  const vetoed = useRef<string | null>(null);
  const veto = known && deck === 'ready' && phase === 'fresh' && swap === 'ok' && day.day === today && !allowedForMe(prompt);
  useEffect(() => {
    if (!veto || vetoed.current === day.promptId) return;
    vetoed.current = day.promptId;
    doSwap(true);
  });

  const run = async (work: () => Promise<void>): Promise<void> => {
    setBusy(true);
    try {
      await work();
    } catch (e) {
      if (!(e instanceof SealError)) console.error(`[${FEATURE}] action failed`, e);
      toast(e instanceof SealError ? sealErrorMessage(e) : "That didn't go through. Give it another go.", { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };
  const tellOutcome = (out: 'done' | 'offline' | 'open', offline: string, done?: string): boolean => {
    if (out === 'offline') toast(offline);
    else if (out === 'open') toast(TOASTS.alreadyOpen);
    else if (done) toast(done);
    return out === 'done';
  };

  const redo = sides.nextGen > 0 || phase === 'open';
  /** An answer that replaces one which was already open is readable straight away: the screen says so before it goes. */
  const atOnce = redo && phase !== 'theirs-only';
  const seal = (value: AnswerValue | null, teaser?: string): void => void run(async () => {
    const second = phase === 'theirs-only' || phase === 'theirs-sent';
    setAutoOpen(second && net === 'online');
    setJustSealed(true);
    try {
      await sealAnswer(ctx, value, { teaser, again: redo });
    } catch (e) {
      setJustSealed(false);                 // nothing was tucked in: the words stay where they are
      throw e;
    }
    draft.settle();
    sfx.play('place');
    haptics.light();
    setSheet(false);
    setAgain(false);
    if (!value) toast(TOASTS.inPerson);
  });
  const drift = (on: boolean): void => void run(async () => {
    await writeDraft(day.day, me.id, { promptId: saved?.promptId ?? day.promptId, drifted: on ? true : null });
    toast(on ? TOASTS.drifted : TOASTS.broughtBack);
  });
  const back = (): void => void run(async () => {
    const mine = sides.mine.body;
    const reminders = myMark?.inPerson ? talkLater.filter((i) => i.by === me.id && i.target.module === FEATURE && i.target.id === day.day).map((i) => i.id) : [];
    const out = await takeBack(ctx, mine, myMark?.early === true || state.mine?.locked === true, reminders);
    if (tellOutcome(out, TOASTS.takeBackOffline, mine?.value ? TOASTS.takenBack : TOASTS.takenBackEmpty)) setJustSealed(false);
  });
  const ahead = async (): Promise<void> => {
    if (net !== 'online') {
      toast(TOASTS.sendOffline);
      return;
    }
    const sure = await confirmDialog({
      title: 'Send yours ahead?', body: `${partnerName} can read it straight away, before adding theirs. It can't be re-sealed afterwards.`,
      confirmLabel: 'Send it', cancelLabel: 'Keep it sealed',
    });
    if (sure) await run(async () => void tellOutcome(await sendNow(ctx), TOASTS.sendOffline, TOASTS.sent));
  };
  const doWave = (): void => void run(async () => {
    const out = await wave(ctx);
    const line = { sent: TOASTS.waved, 'cap-reached': TOASTS.waveCap, 'held-for-quiet-hours': TOASTS.waveHeld, 'too-soon': TOASTS.waveSoon, 'no-partner': '' }[out];
    if (line) toast(line);
  });
  const takeBackOpened = async (): Promise<void> => {
    const sure = await confirmDialog({
      title: 'Take your answer back?', body: `It disappears from both phones. ${partnerName}'s answer stays.`, confirmLabel: 'Take it back', danger: true,
    });
    if (sure) await run(async () => void tellOutcome(await removeAnswer(ctx), TOASTS.takeBackOffline, TOASTS.removed));
  };
  const saveEdit = (): void => void run(async () => {
    if (!editing) return;
    if (tellOutcome(await editAnswer(ctx, editing), TOASTS.editOffline, TOASTS.saved)) sfx.play('place');
    setEditing(null);
  });

  const writing = canAnswer(phase) || (phase === 'open' && again && !sides.mine.live);
  const needsDeck = !known && prompt.form !== 'text' && prompt.form !== 'finish';
  const editDraft = editing && {
    value: editing, teaser: '', stale: null, setTeaser: () => undefined, dropStale: () => undefined, settle: () => undefined,
    setValue: (v: AnswerValue | undefined) => setEditing(v ?? blank(prompt)),
  };
  const isEditing = phase === 'mine-only' && editDraft;
  // My partner can swap the question while the sheet is up. What it was reading back is gone, so it closes.
  const sealable = writing && !needsDeck && canSeal(prompt, draft);
  useEffect(() => {
    if (!sealable) setSheet(false);
  }, [sealable]);
  const composer = needsDeck ? <DeckWait />
    : <Composer prompt={prompt} draft={draft} atOnce={atOnce} arrive={again} heading={phase === 'theirs-sent' ? LINES.addYours : undefined} />;

  const content = (
    <Stack gap={4}>
      {saved?.setAside && !saved.setAsideSeen && (
        <DisplacedNote kept={saved.setAside} onDismiss={() => void run(() => writeDraft(day.day, me.id, { setAsideSeen: true }))} />
      )}
      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold text-ink-2">{formatDay(day.day)}</p>
        <PromptCard
          prompt={prompt} size={phase === 'fresh' ? 'full' : 'compact'} showWhy="toggle"
          onSwap={phase === 'fresh' && (swap === 'ok' || swap === 'offline') && !busy ? () => doSwap() : undefined}
          extraActions={canAnswer(phase) ? [
            { label: 'Save for in person', onSelect: () => seal(null) },
            ...(drifted || provisional ? [] : [{ label: 'Let it drift', onSelect: () => drift(true) }]),
          ] : undefined}
        />
        {phase === 'fresh' && swap === 'limit' && <p className="text-center text-sm text-balance text-ink-2">{SWAP_LIMIT_CAPTION}</p>}
        {provisional && <p className="flex items-center justify-center gap-2 text-sm text-ink-2"><SyncWave pending />{TOASTS.dealOffline}</p>}
        {drifted && canAnswer(phase) && <AdriftNote onBack={() => drift(false)} />}
      </div>

      {phase === 'theirs-only' && <TheirsSealed day={day} theirs={sides.theirs} />}
      {phase === 'theirs-sent' && <TheirsAhead day={day} prompt={prompt} theirs={sides.theirs} />}
      {(phase === 'mine-only' || phase === 'mine-sent') && !isEditing && (
        <Waiting
          day={day} prompt={prompt} mine={sides.mine} justSealed={justSealed} pending={state.mine?.pending === true && net !== 'online'} busy={busy}
          sentAhead={phase === 'mine-sent'} waved={myMark?.waved === true} onTakeBack={back} onWave={doWave}
          onEdit={phase === 'mine-only' && !myMark?.inPerson && !state.mine?.locked && !needsDeck && sides.mine.body?.value ? () => setEditing(sides.mine.body?.value ?? null) : undefined}
        />
      )}
      {phase === 'ready' && (
        <Ready
          day={day} prompt={prompt} state={state} pair={pair} sides={sides} autoOpen={autoOpen}
          onOpened={() => { setJustOpened(true); setAutoOpen(false); void run(() => markOpened(day.day, me, partner)); }}
        />
      )}
      {phase === 'open' && (
        <Opened
          day={day} prompt={prompt} sides={sides} justOpened={justOpened} busy={busy} composer={writing ? composer : undefined}
          onStar={(on) => { sfx.play('pop'); haptics.light(); void run(() => setStar(day, me, partner, { mine: sides.mine.body, theirs: sides.theirs.body }, on)); }}
          onTakeBack={() => void takeBackOpened()} onAgain={() => setAgain(true)}
          onTalked={(work) => void run(async () => { await work(); toast(TOASTS.talked); })}
        />
      )}
      {writing && phase !== 'open' && composer}
      {isEditing && <Composer prompt={prompt} draft={editDraft} heading="Change your answer" />}
      {!needsDeck && (
        <SealSheet open={sheet && sealable} onClose={() => setSheet(false)} busy={busy} dayId={day.day} prompt={prompt} draft={draft} askTeaser={!redo} onSeal={(t) => seal(draft.value ?? null, t)} />
      )}
    </Stack>
  );

  let footer: ReactNode;
  if (writing && !needsDeck) {
    const first = phase === 'fresh' && !redo;
    const send = (
      <Button block className="flex-1" size="lg" loading={busy && !sheet} disabled={!canSeal(prompt, draft)} onClick={() => (first ? setSheet(true) : seal(draft.value ?? null))}>
        {phase === 'theirs-only' ? 'Tuck it in and open' : atOnce ? 'Send it' : 'Tuck it in'}
      </Button>
    );
    footer = phase === 'open' ? <Row gap={2}><Button variant="ghost" onClick={() => setAgain(false)}>Not now</Button>{send}</Row> : send;
  } else if (isEditing) {
    footer = (
      <Row gap={2}>
        <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
        <Button className="flex-1" loading={busy} disabled={!canSeal(prompt, editDraft)} onClick={saveEdit}>Save</Button>
      </Row>
    );
  } else if (phase === 'mine-only' && partner) {
    footer = <Button block variant="secondary" loading={busy} onClick={() => void ahead()}>Send mine now</Button>;
  }
  return children({ content, footer });
}

/** Clearing a choice while editing leaves an answer that cannot be saved, not the old one. */
function blank(prompt: Prompt): AnswerValue {
  return prompt.form === 'emoji' ? { form: 'emoji', emoji: [] } : { form: 'text', text: '' };
}

function DeckWait(): ReactElement {
  const { deck, retryDeck } = useTide();
  if (deck === 'loading') return <Skeleton height={120} />;
  return (
    <Card>
      <EmptyState compact icon="🌊" title="The tide's taking its time" body="The choices for this question haven't arrived yet." action={<Button variant="secondary" size="sm" onClick={retryDeck}>Try again</Button>} />
    </Card>
  );
}

/** "The tide swapped in a different question", when it was not me. Returns the slot my own swaps are noted in. */
function useSwapWatch(day: TideDay): { current: string | null } {
  const mine = useRef<string | null>(null);
  const last = useRef(day.promptId);
  useEffect(() => {
    const before = last.current;
    last.current = day.promptId;
    if (before === day.promptId || !day.passed.includes(before)) return;
    if (mine.current !== day.promptId) toast(TOASTS.swappedUnderYou, { key: `${FEATURE}:swap` });
  }, [day.promptId, day.passed]);
  return mine;
}

/** A soft chime when my partner's clamshell shuts while I am looking. */
function useArrivalSound(phase: Phase, justSealed: boolean): void {
  const last = useRef({ phase, at: now() });
  useEffect(() => {
    const before = last.current.phase;
    last.current = { phase, at: now() };
    const arrived = (before === 'fresh' && (phase === 'theirs-only' || phase === 'theirs-sent')) || ((before === 'mine-only' || before === 'mine-sent') && phase === 'ready');
    if (arrived && !(before === 'fresh' && justSealed)) sfx.play('notify');
  }, [phase, justSealed]);
}
