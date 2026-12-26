// The reveal itself (spec 3.2, 4.6): two clams, two scores counting up, one tide for the pair, one kind line.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { now, useMe, usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { stats, useToday } from '@/core/services';
import { Button, OtterAvatar, Screen, cx } from '@/core/ui';
import type { OtterMood } from '@/core/ui';
import { markDailySeen } from '@/kits/arcade-kit';
import type { ChallengeEntry } from '@/kits/arcade-kit';
import { Clam, ComfortWaves, MemberGlyph } from '../art/Clam';
import { Shell, Starfish } from '../art/Shells';
import { TideGauge } from '../art/TideGauge';
import { SHELL_FOR_GAME } from '../content/shellMap';
import { useCeremony } from '../hooks/useCeremony';
import type { Dip } from '../hooks/useDip';
import { useOpenGame } from '../hooks/useDip';
import { useQuickReveal } from '../hooks/useDipSettings';
import { useProgress } from '../hooks/useProgress';
import { useShore } from '../hooks/useShore';
import { useWatchTogether } from '../hooks/useWatchTogether';
import { useWays } from '../hooks/useWays';
import { ceremonyKind, comfortKnown, phaseTimes, reached, rewardCaption } from '../logic/ceremony';
import type { Phase } from '../logic/ceremony';
import { comesFirst } from '../logic/couple';
import { weekday } from '../logic/dayWords';
import { TIDE_BAND_NAMES } from '../logic/pairScore';
import { shoreCountLabel } from '../logic/shoreline';

const FEATURE = 'arcade-daily-dip';
const POP_MS = 500;
const COUNT_MS = 1800;
const GAUGE_MS = 1200;

function Diver({ who, side, mark, clam, mood, score, text, half, progress, starfish, entry, still, cheer, testId }: {
  who: Member; side: 'mine' | 'theirs'; mark: 'curl' | 'zigzag'; clam: 'closed' | 'open' | 'empty'; mood: OtterMood;
  /** Shown once the counting has begun. */
  score: boolean; text: string; half?: number; progress: number; starfish: boolean; entry?: ChallengeEntry;
  still: boolean; cheer: boolean; testId: string;
}) {
  const lean = side === 'mine' ? 1 : -1;
  return (
    <div className="flex min-w-0 flex-col items-center">
      <motion.div
        initial={false} animate={cheer && !still ? { x: 16 * lean, y: [0, -12, 0], rotate: 6 * lean } : { x: 0, y: 0, rotate: 0 }}
        transition={{ duration: still ? 0 : 0.45 }}
      >
        <OtterAvatar look={who.otter} size={64} mood={mood} />
      </motion.div>
      <p className="mt-0.5 max-w-full truncate font-bold text-ink">{who.name}</p>
      <div className="mt-1 flex h-[90px] items-end"><Clam color={who.color} look={clam} wiggle={clam === 'closed' && !score} still={still} size={98} /></div>
      {score && (
        <div className={cx('flex w-full flex-col items-center', still ? 'dip-fade-quick' : 'dip-fade')}>
          <p className="flex min-h-8 max-w-full flex-wrap items-center justify-center gap-1 text-center font-display text-xl leading-tight tabular-nums text-ink" data-testid={testId}>
            {text}
          </p>
          {half !== undefined && (
            <div className="mt-1 flex w-full items-center gap-1.5 text-ink-2" aria-hidden="true">
              <span className="h-3 flex-1 overflow-hidden rounded-pill border border-line-strong bg-surface-2">
                <span className="block h-full origin-left rounded-pill" style={{ background: who.color, transform: `scaleX(${(half / 100) * progress})` }} />
              </span>
              <MemberGlyph mark={mark} />
            </div>
          )}
          <div className="mt-1.5 flex min-h-6 items-center gap-2 text-ink-2">
            {entry && comfortKnown(entry) && <ComfortWaves level={entry.comfort} />}
            {starfish && progress === 1 && <span className={still ? 'dip-fade-quick' : 'dip-fade'}><Starfish /></span>}
          </div>
        </div>
      )}
    </div>
  );
}

export function CeremonyScreen({ dip }: { dip: Dip }) {
  const { raftDay, view, state, log } = dip;
  const me = useMe();
  const partner = usePartner();
  const ways = useWays();
  const today = useToday();
  const open = useOpenGame();
  const quick = useQuickReveal();
  const meFirst = comesFirst(me, partner);
  const shells = useShore().length;

  const offered = (state && ceremonyKind(state)) ?? 'solo';
  const [phase, setPhase] = useState<Phase>(state === 'pair-seen' || state === 'solo-seen' ? 'done' : 'ready');
  // The ceremony on screen keeps its shape: a partner's late shell must not reshuffle a solo reveal under way.
  const [frozen, setFrozen] = useState(phase === 'done' ? offered : undefined);
  const [cued, setCued] = useState(false);
  const [played, setPlayed] = useState(false);
  const kind = frozen ?? offered;
  const show = useCeremony(dip, kind);

  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const later = (ms: number, job: () => void): void => { timers.current.push(setTimeout(job, ms)); };
  const stop = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);
  useEffect(() => stop, [stop]);

  const begin = (): void => {
    if (!show) return;
    stop();
    setCued(false);
    setFrozen(kind);
    setPlayed(true);
    setPhase('counting');
    if (log.markSeen(raftDay, kind) && kind === 'pair') {
      stats.record(FEATURE, { result: 'done', score: show.pair, vs: 'partner', mode: 'pair', key: `dip:${raftDay}` })
        .catch((error: unknown) => console.warn('[daily-dip] could not record the reveal', error));
    }
    markDailySeen(raftDay);
    sfx.play('pop');
    haptics.medium();
    const gauge = kind === 'pair' ? show.pair !== undefined : show.halves !== undefined;
    for (const [next, at] of phaseTimes(quick, gauge)) {
      later(at, () => {
        setPhase(next);
        if (quick) return;
        if (next === 'pair') {
          later(GAUGE_MS, () => {
            sfx.play('success');
            haptics.success();
            if (kind === 'pair' && show.band === 'spring-tide') celebrate('stars', { count: 26 });
          });
        }
        if (next === 'rewards' && kind === 'pair') {
          sfx.play('pearl');
          celebrate('pearls', { count: 12, power: 0.7 });
          later(1550, () => sfx.play('place'));
        }
      });
    }
  };
  const startAt = (at: number): void => {
    if (phase !== 'ready' || cued) return;
    setCued(true);
    sfx.play('whoosh', { volume: 0.4 });
    later(Math.max(0, at - now()), begin);
  };
  const { here, announce } = useWatchTogether(raftDay, phase === 'ready', startAt);

  const running = phase !== 'ready' && phase !== 'done';
  const skip = (): void => {
    if (!running) return;
    stop();
    setPhase('done');
  };
  const replay = (): void => {
    stop();
    setFrozen(undefined);
    setPlayed(false);
    setPhase('ready');
  };

  const skipRef = useRef<HTMLButtonElement>(null);
  const doneRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!played) return;
    if (running) skipRef.current?.focus({ preventScroll: true });
    else if (phase === 'done') doneRef.current?.focus({ preventScroll: true });
  }, [played, running, phase]);

  // On a small phone the sand strip can start below the fold; bring it up while the shell is on its way.
  const rewardsRef = useRef<HTMLDivElement>(null);
  const landing = played && reached(phase, 'rewards');
  useEffect(() => {
    if (landing) rewardsRef.current?.scrollIntoView({ block: 'nearest', behavior: quick ? 'auto' : 'smooth' });
  }, [landing, phase, quick]); // the footer grows at the end, so look once more then

  const shown = phase !== 'ready';
  const settled = quick || phase === 'done';
  const progress = useProgress(phase === 'counting', settled || reached(phase, 'pair'), {
    delay: POP_MS, ms: COUNT_MS, steps: 12,
    onStep: (step) => sfx.play('tick', { volume: 0.3, pitch: 1 + step * 0.06 }),
  });

  if (!view?.mine || !show) return null;
  const pairKind = show.kind === 'pair';
  const mineText = show.format(Math.round(view.mine.score * progress));
  const theirsText = view.theirs ? show.format(Math.round(view.theirs.score * progress)) : 'Out at sea';
  const level = pairKind ? show.pair : show.halves?.mine;
  const gaugeOn = shown && level !== undefined && reached(phase, 'pair');
  const lineOn = shown && reached(phase, 'line');
  const rewardsOn = pairKind && shown && reached(phase, 'rewards');
  const band = pairKind && show.band ? TIDE_BAND_NAMES[show.band] : undefined;

  const spoken = [
    `You ${show.format(view.mine.score)}.`,
    pairKind ? `${partner?.name ?? 'Your partner'} ${view.theirs ? show.format(view.theirs.score) : 'dipped too'}.` : '',
    show.split ? 'You dipped in different pools.' : '',
    pairKind && band ? `Pair score ${show.pair}, ${band.toLowerCase()}.` : '',
    !pairKind && level !== undefined ? `Your tide mark ${level}.` : '',
    show.line,
  ].filter(Boolean).join(' ');

  return (
    <Screen
      title={`${weekday(raftDay)}’s dip`} tone="play"
      subtitle={[dip.gameTitle, dip.variant?.title].filter(Boolean).join(' · ')}
      footer={(
        <div className="flex flex-col gap-1.5">
          {phase === 'ready' && (
            <Button block size="lg" variant="accent" data-testid="reveal-open" disabled={cued} onClick={() => startAt(pairKind ? announce() : now())}>
              {kind === 'pair' ? 'Open the shells' : 'Open your shell'}
            </Button>
          )}
          {running && <Button ref={skipRef} block variant="secondary" onClick={skip}>Skip</Button>}
          {phase === 'done' && (
            <>
              <Button ref={doneRef} block onClick={ways.leave}>{ways.from === 'shore' ? 'Back to the shoreline' : 'Back to the Dip'}</Button>
              <div className="flex flex-wrap justify-center gap-x-2">
                <Button variant="ghost" size="sm" onClick={replay}>Replay</Button>
                {dip.game && <Button variant="ghost" size="sm" onClick={() => open.lobby(view.gameId)}>Practise {dip.gameTitle}</Button>}
              </div>
            </>
          )}
        </div>
      )}
    >
      {/* Tapping anywhere skips; the Skip button is the same thing for keyboards and screen readers. */}
      <div onClick={skip} className="flex min-h-full flex-col items-center gap-2 pb-2 [@media(min-height:800px)]:gap-4 [@media(min-height:800px)]:pb-4 [@media(min-height:880px)]:gap-7 [@media(min-height:880px)]:pt-4" data-testid="dip-ceremony" data-phase={phase} data-kind={kind}>
        {/* The closed shells sit mid-screen and float up to make room once they open. */}
        <motion.div
          className="grid w-full grid-cols-[minmax(0,1fr)_60px_minmax(0,1fr)] items-start gap-2"
          initial={false} animate={{ y: shown ? 0 : '14vh' }} transition={quick ? { duration: 0 } : { duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <Diver
            who={me} side="mine" mark={meFirst ? 'curl' : 'zigzag'} testId="reveal-mine" clam={shown ? 'open' : 'closed'} still={quick} cheer={cued && pairKind}
            mood={cued || shown ? 'happy' : 'excited'} score={shown} text={mineText} half={show.halves?.mine}
            progress={progress} starfish={show.starfish.mine} entry={view.mine}
          />
          <div className="flex min-h-44 flex-col items-center justify-start">
            {gaugeOn && level !== undefined && (
              <TideGauge value={level} filled={gaugeOn} still={settled} ms={GAUGE_MS} pearl={rewardsOn} />
            )}
          </div>
          {pairKind && partner ? (
            <Diver
              who={partner} side="theirs" mark={meFirst ? 'zigzag' : 'curl'} testId="reveal-theirs" clam={shown ? 'open' : 'closed'} still={quick} cheer={cued}
              mood={cued || shown ? 'happy' : 'excited'} score={shown} text={theirsText} half={show.halves?.theirs}
              progress={progress} starfish={show.starfish.theirs} entry={view.theirs}
            />
          ) : partner ? (
            <Diver who={partner} side="theirs" mark={meFirst ? 'zigzag' : 'curl'} testId="reveal-theirs" clam="empty" still={quick} cheer={false} mood="sleepy" score={false} text="" progress={0} starfish={false} />
          ) : <span />}
        </motion.div>

        <p className={cx('text-center text-lg text-ink-2 empty:hidden', !shown && 'translate-y-[14vh]')} role="status">
          {phase === 'ready' && here && partner ? `${partner.name} is here too.` : ''}
        </p>
        {gaugeOn && level !== undefined && (
          <div className="text-center">
            {pairKind ? (
              <>
                <p className="text-ink-2">Pair score</p>
                <p className="font-display text-4xl leading-none text-ink" data-testid="reveal-pair">{level}</p>
                {band && (
                  <motion.p
                    className="mt-1 font-display text-2xl text-tone" data-testid="reveal-band"
                    initial={settled ? false : { scale: 1.8, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: 0 }}
                    transition={settled ? { duration: 0 } : { delay: GAUGE_MS / 1000, type: 'spring', visualDuration: 0.3, bounce: 0.4 }}
                  >
                    {band}
                  </motion.p>
                )}
              </>
            ) : (
              <>
                <p className="text-ink-2">Your tide mark</p>
                <p className="font-display text-4xl leading-none text-ink" data-testid="reveal-mark">{level}</p>
              </>
            )}
          </div>
        )}
        {lineOn && (
          <p className={cx('max-w-[34ch] text-center text-lg leading-snug text-ink', quick ? 'dip-fade-quick' : 'dip-fade')} data-testid="reveal-line">{show.line}</p>
        )}
        {rewardsOn && (
          <div ref={rewardsRef} className={cx('mt-auto w-full scroll-mb-4', quick ? 'dip-fade-quick' : 'dip-fade')}>
            <p className="mb-1.5 text-center leading-snug text-ink-2" data-testid="reveal-caption">{rewardCaption(show, raftDay === today)}</p>
            {/* Until the ceremony is over a tap here means what it means everywhere else: skip. */}
            <button
              type="button" onClick={() => { if (phase === 'done') ways.toShore(); }} data-testid="reveal-shore"
              className="dip-sand flex min-h-14 w-full items-center gap-3 rounded-card border border-line px-4 py-2 text-left"
            >
              <motion.span
                className="flex-none"
                initial={settled ? false : { x: -90, y: -190, rotate: -220, scale: 1.5 }} animate={{ x: 0, y: 0, rotate: 0, scale: 1 }}
                transition={settled ? { duration: 0 } : { delay: 0.85, duration: 0.7, ease: 'easeIn', x: { delay: 0.85, duration: 0.7, ease: 'linear' } }}
              >
                <Shell shape={SHELL_FOR_GAME[view.gameId] ?? 'cockle'} size={34} />
              </motion.span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block font-bold text-ink">{shoreCountLabel(Math.max(shells, 1))}</span>
                <span className="block text-sm text-ink-2">Walk the shoreline</span>
              </span>
              <ChevronRight className="size-5 flex-none text-ink-2" aria-hidden="true" />
            </button>
          </div>
        )}
        <p className="sr-only" aria-live="polite" data-testid="reveal-spoken">{played && phase === 'done' ? spoken : ''}</p>
      </div>
    </Screen>
  );
}
