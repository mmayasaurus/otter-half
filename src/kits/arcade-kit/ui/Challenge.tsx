// Everything a challenge shows (spec 3.14, 4.3, 8): the button and its sheet, the open list, the reveal, notices.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { RefreshCw, Swords } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { celebrate, haptics, semitones, sfx } from '@/core/fx';
import { go } from '@/core/nav';
import { OfflineError } from '@/core/sdk';
import { useToday } from '@/core/services';
import { Badge, Button, Card, Currency, EmptyState, ListRow, OtterAvatar, Screen, Sheet, Skeleton, TextField, confirmDialog, cx, toast } from '@/core/ui';
import { getGame, getVariant } from '../catalog';
import { copy, ordinalDay, pickLine, BAND_LINES } from '../copy';
import { ChallengeError } from '../errors';
import { useDaily, useKelpTug, useOpenChallenges } from '../hooks';
import { MAX_OPEN_PER_GAME, MAX_OPEN_TOTAL, NOTE_MAX } from '../logic/challenge';
import { pairBand } from '../logic/daily';
import { challengeLink, dailyLink } from '../logic/links';
import { formatScore } from '../logic/scores';
import { dayNumber } from '../logic/seeds';
import { callChallenge, claimReveal, createChallenge, markChallengeSeen, withdrawChallenge } from '../store/challenges';
import { markDailySeen } from '../store/daily';
import { background, whoOrNull } from '../store/io';
import { localRules } from '../store/signal';
import type {
  ArcadeLaunch, ChallengeButtonProps, ChallengeEntry, ChallengeRevealProps, ChallengeStyle, ChallengeView, DailyView,
  LaunchNoticeProps, OpenChallengesListProps,
} from '../types';
import type { Member } from '@/core/sdk';
import { Clam, PaperBoat } from './art';
import { ComfortMark, nameOf, useCalm, useCountUp, usePeople } from './common';
import { dailyLine, driftLine, openLine, revealLine } from './lines';
import { GameIcon, ResultCard, RopeLine } from './Small';

// ---------------------------------------------------------------- the button and its sheet

type Made = { view: ChallengeView; owesDip: boolean } | null;

function StyleCard({ on, title, body, testId, onPick }: { on: boolean; title: string; body: string; testId: string; onPick: () => void }) {
  return (
    <button
      type="button" role="radio" aria-checked={on} onClick={onPick} data-testid={testId}
      className={cx('rounded-card border-2 p-3.5 text-left transition-colors', on ? 'border-tone bg-tone-soft' : 'border-line bg-surface')}
    >
      <span className="block font-display text-lg">{title}</span>
      <span className="mt-0.5 block text-sm text-ink-2">{body}</span>
    </button>
  );
}

/** Button plus sheet: pick blind or chase, tuck in a note, send. With `fromRun` the finished run goes in with it. */
export function ChallengeButton({
  gameId, variantId, rulesVersion, seed, fromRun, onCreated, onPlayNow, label = copy.sheet.button,
}: ChallengeButtonProps & { label?: string }) {
  const { me, partner } = usePeople();
  const open = useOpenChallenges();
  const variant = getVariant(gameId, variantId);
  const [shown, setShown] = useState(false);
  const [style, setStyle] = useState<ChallengeStyle>('blind');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [made, setMade] = useState<Made>(null);

  const afloat = open.filter((v) => v.status === 'open' && v.createdBy === me?.id);
  const reason = !partner ? copy.sheet.noPartner
    : !variant.duel ? copy.sheet.notDuel
      : afloat.filter((v) => v.gameId === gameId).length >= MAX_OPEN_PER_GAME ? copy.sheet.tooMany
        : afloat.length >= MAX_OPEN_TOTAL ? copy.sheet.tooManyAll : undefined;

  const playNow = (view: ChallengeView): void => {
    setShown(false);
    if (onPlayNow) onPlayNow(view);
    else go(challengeLink(view));
  };
  const send = async (): Promise<void> => {
    setBusy(true);
    setProblem(undefined);
    try {
      const view = await createChallenge({
        gameId, variantId, rulesVersion, style, note, seed: fromRun?.seed ?? seed,
        ...(fromRun ? { first: { score: fromRun.score, durationMs: fromRun.durationMs, comfort: fromRun.comfort, ghost: fromRun.ghost } } : {}),
      });
      onCreated?.(view);
      sfx.play('whoosh');
      haptics.light();
      if (style === 'chase' && !fromRun) playNow(view); // the pace has to exist before anyone can chase it
      else setMade({ view, owesDip: !fromRun });
    } catch (error) {
      if (!(error instanceof ChallengeError)) throw error;
      setProblem(error.code === 'too-many' ? copy.sheet.tooMany : error.code === 'not-paired' ? copy.sheet.noPartner : copy.sheet.notDuel);
    } finally {
      setBusy(false);
    }
  };
  const name = nameOf(partner);

  return (
    <div>
      <Button
        block variant="secondary" icon={Swords} disabled={!!reason && !shown} data-testid="ak-challenge"
        onClick={() => {
          setMade(null);
          setProblem(undefined);
          setShown(true);
        }}
      >
        {label}
      </Button>
      {reason && !shown && <p className="mt-1.5 text-center text-sm text-ink-2">{reason}</p>}
      <Sheet
        open={shown} onClose={() => setShown(false)} tone="play" title={made ? undefined : copy.sheet.title} label={copy.sheet.title}
        footer={made ? (
          <div className="flex gap-2">
            <Button className="flex-1" variant={made.owesDip ? 'secondary' : 'primary'} onClick={() => setShown(false)}>
              {made.owesDip ? copy.sheet.later : copy.reveal.done}
            </Button>
            {made.owesDip && <Button className="flex-1" onClick={() => playNow(made.view)}>{copy.sheet.dipNow}</Button>}
          </div>
        ) : (
          <Button block size="lg" loading={busy} onClick={() => void send()} data-testid="ak-send">
            {style === 'chase' && !fromRun ? copy.sheet.setPace : copy.sheet.send}
          </Button>
        )}
      >
        {made ? (
          <div className="flex flex-col items-center gap-2 py-2 text-center" role="status">
            <PaperBoat icon={getGame(gameId).icon} />
            <p className="font-display text-xl">{copy.sheet.sentBlind(name)}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div role="radiogroup" aria-label={copy.sheet.title} className="flex flex-col gap-2.5">
              <StyleCard on={style === 'blind'} title={copy.sheet.blind} body={copy.sheet.blindBody} testId="ak-style-blind" onPick={() => setStyle('blind')} />
              <StyleCard
                on={style === 'chase'} title={fromRun ? copy.sheet.chase : copy.sheet.chaseFresh} body={copy.sheet.chaseBody(name)}
                testId="ak-style-chase" onPick={() => setStyle('chase')}
              />
            </div>
            <TextField label={copy.sheet.note} value={note} onChange={setNote} maxLength={NOTE_MAX} placeholder={copy.sheet.notePlaceholder} />
            {fromRun && <p className="text-sm text-ink-2">{copy.sheet.bringYours}</p>}
            {problem && <p className="text-sm font-bold text-bad" role="alert">{problem}</p>}
          </div>
        )}
      </Sheet>
    </div>
  );
}

// ---------------------------------------------------------------- open list

/** Unopened reveals first, then my move, then the ones out at sea. */
export function OpenChallengesList({ gameId }: OpenChallengesListProps) {
  const views = useOpenChallenges({ gameId });
  const { partner } = usePeople();
  if (views.length === 0) {
    return gameId ? null : <EmptyState compact icon="⛵" title={copy.list.empty} body={copy.list.emptyBody} />;
  }
  return (
    <Card padded={false} data-testid="ak-challenges">
      {views.map((view) => {
        const game = getGame(view.gameId);
        const variant = getVariant(view.gameId, view.variantId).title;
        const [tag, tone] = view.status === 'revealed' ? [copy.list.ready, 'accent' as const]
          : view.status === 'drifted' ? [copy.list.drifted, 'neutral' as const]
            : view.canPlay ? [copy.list.yours, 'play' as const] : [undefined, 'neutral' as const];
        return (
          <ListRow
            key={view.id} leading={game.icon} title={gameId ? variant : `${game.title}, ${variant}`} clamp={false}
            subtitle={view.status === 'open' ? openLine(view, nameOf(partner)) : view.note}
            trailing={tag && <Badge tone={tone} variant={tone === 'neutral' ? 'soft' : 'solid'}>{tag}</Badge>}
            onClick={() => go(challengeLink(view))}
          />
        );
      })}
    </Card>
  );
}

// ---------------------------------------------------------------- the reveal

/** Swim in, wobble, open and count, tie the knot, credits. */
const STEPS = { swim: 0, wobble: 1, open: 2, knot: 3, end: 4 } as const;
const STEP_MS = [300, 400, 1200, 500];
const COUNT_MS = 1200;

function Side({ person, entry, step, calm, spec, ahead, shells, pearls, from }: {
  person: Member | null; entry: ChallengeEntry | undefined; step: number; calm: boolean;
  spec: Parameters<typeof formatScore>[0]; ahead: boolean; shells: number; pearls: number; from: 'left' | 'right';
}) {
  const sign = from === 'left' ? -1 : 1;
  const count = useCountUp(entry?.score ?? 0, {
    ms: COUNT_MS, run: step >= STEPS.open, calm: calm || step === STEPS.end,
    onTick: from === 'left' ? (p) => sfx.play('tick', { pitch: semitones(p * 12), volume: 0.5 }) : undefined,
  });
  const high = step === STEPS.end;
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
      <motion.span
        initial={calm ? { opacity: 0 } : { x: sign * 120, opacity: 0 }}
        animate={{ x: high && !calm ? -sign * 14 : 0, rotate: high && !calm ? -sign * 7 : 0, opacity: 1 }}
        transition={calm ? { duration: 0.15 } : { type: 'spring', stiffness: 190, damping: 17 }}
      >
        <OtterAvatar look={person?.otter} size={76} mood={high ? 'excited' : step >= STEPS.wobble ? 'happy' : 'calm'} animated={!calm} />
      </motion.span>
      <p className="max-w-full truncate font-bold">{nameOf(person)}</p>
      <Clam open={step >= STEPS.open} wobble={step === STEPS.wobble} still={calm} size={132}>
        {step >= STEPS.open ? (
          <motion.span
            className="whitespace-nowrap font-display nums"
            style={{ fontSize: formatScore(spec, entry?.score ?? 0).length > 8 ? '1.0625rem' : '1.375rem' }}
            aria-hidden="true"
            animate={{ scale: ahead && step >= STEPS.knot && !calm ? [1, 1.16, 1.08] : 1 }}
          >
            {formatScore(spec, count.value)}
          </motion.span>
        ) : null}
      </Clam>
      <span className="h-5 text-sm text-ink-2">{high && entry && <ComfortMark level={entry.comfort} word />}</span>
      <span className="flex h-8 flex-wrap items-center justify-center gap-1.5">
        {high && (
          <motion.span
            className="flex gap-1.5" initial={calm ? { opacity: 0 } : { y: -18, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
            transition={{ duration: calm ? 0.15 : 0.3 }}
          >
            {shells > 0 && <Currency kind="shells" amount={shells} signed pill />}
            {pearls > 0 && <span className="contents" data-testid="ak-reveal-pearl"><Currency kind="pearls" amount={pearls} signed pill /></span>}
          </motion.span>
        )}
      </span>
    </div>
  );
}

/**
 * The ceremony for a finished challenge, or the kind notice for one that drifted. A plain block: put it inside a
 * Screen (LaunchNotice and ResultsScreen do). It waits to be opened, plays once per member and can always be skipped.
 */
export function ChallengeReveal({ view, onDone }: ChallengeRevealProps) {
  return view.status === 'drifted' ? <Drift view={view} onDone={onDone} /> : <Opening key={view.id} view={view} onDone={onDone} />;
}

function Heading({ view }: { view: ChallengeView }) {
  return (
    <div className="flex items-center gap-3">
      <GameIcon gameId={view.gameId} size={40} />
      <div className="min-w-0">
        <p className="truncate font-display text-lg leading-tight">{getGame(view.gameId).title}</p>
        <p className="truncate text-sm text-ink-2">{getVariant(view.gameId, view.variantId).title}</p>
      </div>
    </div>
  );
}

function Note({ view }: { view: ChallengeView }) {
  const { me, partner } = usePeople();
  if (!view.note) return null;
  const author = view.createdBy === me?.id ? me : partner;
  return (
    <p className="rounded-control bg-surface-2 px-3 py-2 text-sm">
      <span className="font-bold">{nameOf(author)}: </span>{view.note}
    </p>
  );
}

const freshButton = (view: ChallengeView, label: string): ReactNode => (
  <ChallengeButton
    gameId={view.gameId} variantId={view.variantId} label={label}
    rulesVersion={localRules(view.gameId) ?? view.rulesVersion}
  />
);

function Opening({ view, onDone }: ChallengeRevealProps) {
  const { me, partner } = usePeople();
  const calm = useCalm();
  const week = useKelpTug();
  // Watched before: straight to the still result.
  const [step, setStep] = useState<number>(view.seen ? STEPS.end : -1);
  const [live, setLive] = useState(false);
  const [capped, setCapped] = useState(false);
  const hands = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const spec = getVariant(view.gameId, view.variantId).score;
  const myId = me?.id ?? '';
  const tie = view.winner === 'tie';
  const mineAhead = view.winner === myId;
  const pearls = view.payout?.pearls ?? 0;
  const shells = view.payout?.shellsEach ?? 5;
  const line = revealLine(view, myId, nameOf(partner));

  const open = (): void => {
    setLive(true);
    setStep(calm ? STEPS.end : STEPS.swim);
    markChallengeSeen(view.id);
    if (whoOrNull()) background('open reveal', async () => setCapped((await claimReveal(view)).capped));
  };
  // The button and then the outcome have to be on the screen, whatever stands above the card on a short phone.
  // At the end the card has grown by its buttons, so it can come up further than when it was opened.
  const opened = step < 0 ? 0 : step < STEPS.end ? 1 : 2;
  useEffect(() => {
    if (view.seen && !live) return;
    card.current?.scrollIntoView?.({ block: opened > 0 ? 'start' : 'nearest', behavior: calm ? 'auto' : 'smooth' });
    // Once when it appears, when it is opened and when it is over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);
  const skip = useCallback(() => setStep((s) => (s >= 0 ? STEPS.end : s)), []);

  useEffect(() => {
    if (!live) return undefined;
    if (step === STEPS.wobble) {
      sfx.play('tick');
      sfx.play('tick', { delay: 0.2 });
    } else if (step === STEPS.open) sfx.play('pop');
    else if (step === STEPS.knot) sfx.play('place');
    else if (step === STEPS.end) {
      sfx.play('coin');
      haptics.success();
      if (!calm) celebrate(pearls > 0 ? 'pearls' : 'shells', { origin: hands.current, count: 26, power: 0.8 });
    }
    if (step < 0 || step >= STEPS.end) return undefined;
    const timer = setTimeout(() => setStep((s) => Math.max(s, step + 1)), STEP_MS[step]);
    return () => clearTimeout(timer);
    // The payout may arrive while the shells are opening; it must not restart anything.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, live, calm]);

  // The counters moved when the challenge settled, so the knot starts one mark back.
  const back = tie ? week.pull : mineAhead ? week.pull - 1 : week.pull + 1;
  const tied = step >= STEPS.knot;

  return (
    <Card ref={card} tone="play" className="flex scroll-mt-3 flex-col gap-3" data-testid="ak-reveal-card">
      <Heading view={view} />
      <Note view={view} />
      {step < 0 ? (
        <div className="flex flex-col items-center gap-3 py-2 text-center">
          <div className="flex items-end justify-center gap-4"><Clam open={false} still={calm} wobble size={104} /><Clam open={false} still={calm} wobble size={104} /></div>
          <p className="font-display text-xl">{copy.reveal.ready}</p>
          <Button block size="lg" onClick={open} data-testid="ak-reveal">{copy.reveal.open}</Button>
        </div>
      ) : (
        <>
          <div className="relative overflow-hidden" onClick={skip}>
            <div className="flex">
              <Side person={me} entry={view.mine} step={step} calm={calm || !live} spec={spec} ahead={mineAhead} shells={shells} pearls={pearls} from="left" />
              <Side person={partner} entry={view.theirs} step={step} calm={calm || !live} spec={spec} ahead={!tie && !mineAhead} shells={shells} pearls={pearls} from="right" />
            </div>
            <div ref={hands} className="pointer-events-none absolute left-1/2 top-10 size-px" />
          </div>
          <div className="px-4">
            <RopeLine key={tied ? 'tied' : 'still'} from={back} pull={tied ? week.pull : back} wobble={tie && tied} still={calm || !tied || !live} />
          </div>
          <div className="min-h-12 text-center">
            <AnimatePresence mode="wait">
              {step === STEPS.end ? (
                <motion.p key="line" className="text-balance font-display text-lg leading-snug" initial={{ opacity: 0 }} animate={{ opacity: 1 }} data-testid="ak-reveal-line">
                  {line}
                </motion.p>
              ) : (
                <button key="skip" type="button" className="min-h-11 px-4 text-sm text-ink-2 underline" onClick={skip}>{copy.reveal.skip}</button>
              )}
            </AnimatePresence>
            {capped && step === STEPS.end && <p className="mt-1 text-sm text-ink-2">{copy.reveal.capped}</p>}
          </div>
          <p className="sr-only" aria-live="polite">{step === STEPS.end ? line : ''}</p>
          {step === STEPS.end && (
            <div className="flex flex-col gap-2">
              <Button block onClick={onDone} data-testid="ak-reveal-done">{copy.reveal.done}</Button>
              {freshButton(view, copy.reveal.again)}
            </div>
          )}
        </>
      )}
    </Card>
  );
}

function Drift({ view, onDone }: ChallengeRevealProps) {
  const { partner } = usePeople();
  const calm = useCalm();
  useEffect(() => {
    if (!view.seen) {
      sfx.play('whoosh', { volume: 0.4 });
      markChallengeSeen(view.id);
    }
    // Once per notice, however often the document changes underneath.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.id]);
  return (
    <Card tone="play" className="flex flex-col gap-3" data-testid="ak-drift">
      <Heading view={view} />
      <PaperBoat icon={getGame(view.gameId).icon} still={calm} />
      <div className="text-center" role="status">
        <p className="font-display text-xl">{copy.drift.title}</p>
        <p className="mt-1 text-ink-2">{driftLine(view, nameOf(partner))}</p>
      </div>
      <Button block onClick={onDone}>{copy.reveal.done}</Button>
      {freshButton(view, copy.drift.fresh)}
    </Card>
  );
}

// ---------------------------------------------------------------- the open state of one challenge

/** "Call it" (chaser, after a first dip) and "Call it back" (setter, before the partner has dipped). */
export function ChallengeActions({ view, onGone }: { view: ChallengeView; onGone?: () => void }) {
  const [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<void>, after?: () => void): Promise<void> => {
    setBusy(true);
    try {
      await work();
      after?.();
    } catch (error) {
      if (error instanceof OfflineError) toast(copy.list.offline, { tone: 'warn' });
      else if (!(error instanceof ChallengeError)) throw error;
    } finally {
      setBusy(false);
    }
  };
  if (view.status !== 'open') return null;
  if (view.style === 'chase' && view.role === 'answerer' && view.mine && view.attemptsLeft > 0) {
    return (
      <div className="flex flex-col gap-1.5">
        <Button block variant="secondary" loading={busy} onClick={() => void run(() => callChallenge(view.id))} data-testid="ak-call">{copy.chase.call}</Button>
        <p className="text-center text-sm text-ink-2">{copy.chase.callHint}</p>
      </div>
    );
  }
  if (view.role === 'setter' && !view.theirsIn) {
    const withdraw = async (): Promise<void> => {
      if (!(await confirmDialog({ title: `${copy.list.withdraw}?`, confirmLabel: copy.list.withdraw, cancelLabel: copy.shell.stay }))) return;
      await run(() => withdrawChallenge(view.id), () => {
        toast(copy.list.withdrawn);
        onGone?.();
      });
    };
    return <Button block variant="ghost" loading={busy} onClick={() => void withdraw()} data-testid="ak-withdraw">{copy.list.withdraw}</Button>;
  }
  return null;
}

// ---------------------------------------------------------------- daily, side by side

/** A finished day: both results, the pair score and its band. Nobody is named as ahead. */
export function DailyResult({ view }: { view: DailyView }) {
  const { me, partner } = usePeople();
  const both = !!view.mine && !!view.theirs;
  useEffect(() => {
    if (view.revealed && whoOrNull()) markDailySeen(view.raftDay);
    // `unopened` too: a late dip can turn a day that already lies open here into one that both dipped.
  }, [view.revealed, view.raftDay, view.unopened]);
  const pair = view.pairScore;
  return (
    <div className="flex flex-col gap-3" data-testid="ak-daily-result">
      {view.mine && <ResultCard gameId={view.gameId} variantId={view.variantId} score={view.mine.score} who={me?.id ?? ''} />}
      {view.theirs && <ResultCard gameId={view.gameId} variantId={view.variantId} score={view.theirs.score} who={partner?.id ?? ''} />}
      <div className="text-center" role="status">
        <p className="font-display text-2xl nums">{dailyLine(view, partner?.name)}</p>
        {both && pair !== undefined && !view.split && (
          <p className="text-ink-2">{pickLine(BAND_LINES[pairBand(pair)], dayNumber(view.raftDay))}</p>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- launch notices

function Notice({ art, title, body, children }: { art: ReactNode; title?: ReactNode; body?: ReactNode; children?: ReactNode }) {
  return (
    <Card tone="play" className="flex flex-col items-center gap-3 text-center">
      {art}
      <div role="status">
        {title && <p className="font-display text-xl">{title}</p>}
        {body && <p className="mt-1 text-ink-2">{body}</p>}
      </div>
      {children && <div className="flex w-full flex-col gap-2">{children}</div>}
    </Card>
  );
}

/** The card for every launch state that does not start a run, so all games say the same thing. */
export function LaunchNotice({ launch, onBack, onFreeRun }: LaunchNoticeProps) {
  const { partner } = usePeople();
  const today = useToday();
  const todays = useDaily();
  const name = nameOf(partner);
  let title: string = copy.list.title;
  let subtitle: string | undefined;
  let body: ReactNode = null;

  if (launch.kind === 'challenge') {
    const view = launch.challenge;
    if (view) subtitle = getGame(view.gameId).title;
    body = <ChallengeNotice launch={launch} name={name} onBack={onBack} onFreeRun={onFreeRun} />;
  } else if (launch.kind === 'daily') {
    const { daily, state } = launch;
    title = copy.daily.title;
    subtitle = getGame(daily.gameId).title;
    if (state === 'other-game') {
      const game = getGame(daily.gameId);
      body = (
        <Notice art={<GameIcon gameId={daily.gameId} size={72} />} title={copy.daily.elsewhere(game.title)}>
          <Button block onClick={() => go(dailyLink(daily), { replace: true })}>{copy.daily.goThere(game.title)}</Button>
          <Button block variant="ghost" onClick={onBack}>{copy.launch.back}</Button>
        </Notice>
      );
    } else if (state === 'past') {
      body = (
        <Notice art={<PaperBoat icon={getGame(daily.gameId).icon} />} title={copy.daily.past(ordinalDay(daily.raftDay))}>
          <Button block onClick={() => go(dailyLink(todays ?? { raftDay: today, gameId: daily.gameId }), { replace: true })}>{copy.daily.toToday}</Button>
          <Button block variant="ghost" onClick={onBack}>{copy.launch.back}</Button>
        </Notice>
      );
    } else if (state === 'done') {
      body = (
        <div className="flex flex-col gap-4">
          {daily.revealed || daily.closed ? <DailyResult view={daily} />
            : <Notice art={<Clam open={false} size={128} />} body={dailyLine(daily, partner?.name)} />}
          {onFreeRun && <Button block variant="secondary" onClick={() => onFreeRun(daily.seed)}>{copy.results.againFun}</Button>}
          <Button block variant="ghost" onClick={onBack}>{copy.launch.back}</Button>
        </div>
      );
    }
  }
  if (!body) return null;
  return (
    <Screen title={title} subtitle={subtitle} back={onBack} tone="play">
      <div className="pt-4" data-testid="ak-notice">{body}</div>
    </Screen>
  );
}

function ChallengeNotice({ launch, name, onBack, onFreeRun }: {
  launch: Extract<ArcadeLaunch, { kind: 'challenge' }>; name: string; onBack: () => void; onFreeRun?: (seed?: number) => void;
}) {
  const view = launch.challenge;
  const fun = onFreeRun && <Button block variant="secondary" onClick={() => onFreeRun()}>{copy.results.againFun}</Button>;
  const back = <Button block variant="ghost" onClick={onBack}>{copy.launch.back}</Button>;
  switch (launch.state) {
    case 'play': return null;
    case 'loading': return <Skeleton variant="card" height={220} />;
    case 'closed': return view ? <ChallengeReveal view={view} onDone={onBack} /> : null;
    case 'update-needed': return (
      <Notice art={<span aria-hidden="true" className="text-6xl">🌊</span>} title={copy.launch.updateTitle} body={copy.launch.update}>
        <Button block icon={RefreshCw} onClick={() => window.location.reload()}>{copy.launch.refresh}</Button>
        {back}
      </Notice>
    );
    case 'waiting-for-pace': return (
      <Notice art={<Clam open={false} size={128} />} title={copy.chase.setting(name)} body={view?.note}>
        <Button block onClick={() => (onFreeRun ? onFreeRun() : onBack())}>{copy.launch.other}</Button>
        {back}
      </Notice>
    );
    case 'not-found': return (
      <Notice art={<PaperBoat icon="🐚" />} title={copy.launch.gone}>
        <Button block onClick={onBack}>{copy.launch.back}</Button>
      </Notice>
    );
    case 'done': return view ? (
      <div className="flex flex-col gap-3">
        <Card tone="play" className="flex flex-col items-center gap-3 text-center">
          <Clam open={view.style === 'chase'} size={140} />
          <p className="font-display text-xl" role="status">{openLine(view, name)}</p>
          {view.note && <p className="text-ink-2">{view.note}</p>}
        </Card>
        {fun}
        <ChallengeActions view={view} onGone={onBack} />
        {back}
      </div>
    ) : null;
  }
}
