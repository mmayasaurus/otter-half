// The reveal: four short acts on one card (spec 3.7). The kit's card brings the curtain; the acts are played here.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { go, link } from '@/core/nav';
import { useMe, usePartner } from '@/core/sdk';
import { Button, Chip, Currency, cx, OtterAvatar, Screen, Skeleton } from '@/core/ui';
import { hashSeed } from '@/kits/word-kit';
import { raftDayKey, SealedRevealCard, useBothPlayedTally } from '@/kits/word-duo-kit';
import { TideGauge } from './art';
import { BITE_NAME, fill, GAP_PHRASES, NUMBER_WORDS, SYNC_LINES, tideOf } from './content';
import { toHub } from './hub';
import { markRevealSeen, useDayOutcome, type DayOutcome } from './outcome';
import { CodePath, DropGlyphs, StonesPath, TanglePath, useSteps, WaitingCheck } from './Paths';
import { BITES, MODULE, TANGLE_CAP_MS, weekdayName } from './rules';
import { useRevealLetters, useTable } from './store';
import type { Bite, DayResult, OpenTable, SyncMoment } from './types';

const ROW_MS = 350;
const STONE_MS = 250;
const CLOCK_MS = 2400;
const DROPS_MS = 850;
const PAUSE_MS = 1200;
const LAST_ACT = 3;

/** How long an act needs before its drops may land: both columns wait for the longer one. */
function playTime(act: number, a: DayResult, b: DayResult): number {
  if (act === 0) return ROW_MS * Math.max(a.code!.guesses.length, b.code!.guesses.length);
  if (act === 1) return Math.max(...[a, b].map((r) => (r.tangle!.calm ? 0 : (r.tangle!.ms / TANGLE_CAP_MS) * CLOCK_MS)));
  if (act === 2) return STONE_MS * Math.max(1, a.stones!.path.length, b.stones!.path.length);
  return 0;
}

/** Counts a Tangle clock up so that 3:00 takes 2.4 seconds. */
function useClockUp(ms: number, still: boolean): number {
  const [at, setAt] = useState(still ? ms : 0);
  useEffect(() => {
    if (still) return;
    const from = performance.now();
    let frame = requestAnimationFrame(function tick(t) {
      const reached = Math.max(0, ((t - from) / CLOCK_MS) * TANGLE_CAP_MS);
      setAt(Math.min(ms, reached));
      if (reached < ms) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [ms, still]);
  return at;
}

interface ColumnProps {
  result: DayResult;
  table: OpenTable;
  letters: boolean;
  still: boolean;
  /** Both columns have finished playing: time for the drops. */
  landed: boolean;
}
const DropsSlot = ({ landed, still, drops }: { landed: boolean; still: boolean; drops: 0 | 1 | 2 | 3 }): ReactElement => (
  <div className="mt-3 h-8">{landed && <DropGlyphs drops={drops} size={26} pour={!still} />}</div>
);

function CodeColumn({ result, table, letters, still, landed }: ColumnProps): ReactElement {
  const code = result.code!;
  const rows = useSteps(code.guesses.length, ROW_MS, still, () => sfx.play('flip', { volume: 0.4 }));
  return (
    <>
      <CodePath result={code} answer={table.code.answer} letters={letters} rows={rows} />
      {rows >= code.guesses.length && !landed && code.solved && <div className="mt-2"><WaitingCheck /></div>}
      <DropsSlot landed={landed} still={still} drops={code.drops} />
    </>
  );
}
function TangleColumn({ result, table, letters, still, landed }: ColumnProps): ReactElement {
  const tangle = result.tangle!;
  const at = useClockUp(tangle.ms, still);
  return (
    <>
      <TanglePath result={tangle} answer={table.tangle.answer} at={tangle.calm ? undefined : at} letters={letters} />
      <DropsSlot landed={landed} still={still} drops={tangle.drops} />
    </>
  );
}
function StonesColumn({ result, table, letters, still, landed }: ColumnProps): ReactElement {
  const stones = result.stones!;
  const n = useSteps(stones.path.length, STONE_MS, still, () => sfx.play('splash', { volume: 0.3 }));
  return (
    <>
      <StonesPath result={stones} table={table.stones} letters={letters} stones={still ? Infinity : n} />
      <DropsSlot landed={landed} still={still} drops={stones.drops} />
    </>
  );
}
const COLUMN: Record<Bite, (props: ColumnProps) => ReactElement> = { code: CodeColumn, tangle: TangleColumn, stones: StonesColumn };

function TotalColumn({ result }: { result: DayResult }): ReactElement {
  return (
    <div className="flex flex-col items-center gap-2">
      <DropGlyphs drops={result.code!.drops} size={20} />
      <DropGlyphs drops={result.tangle!.drops} size={20} />
      <DropGlyphs drops={result.stones!.drops} size={20} />
      <p className="mt-1 font-display text-lg font-bold"><span className="nums text-3xl">{result.total}</span> of 9</p>
    </div>
  );
}

/** The card keeps its slots inert behind the curtain. This tells when they are really on show. */
function CurtainWatch({ onChange }: { onChange: (covered: boolean) => void }): ReactElement {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const slots = ref.current?.closest('[data-slot-body]')?.closest('section')?.parentElement;
    if (!slots) return onChange(false);
    const read = () => onChange(slots.hasAttribute('inert'));
    read();
    const watcher = new MutationObserver(read);
    watcher.observe(slots, { attributes: true, attributeFilter: ['inert'] });
    return () => watcher.disconnect();
  }, [onChange]);
  return <span ref={ref} hidden />;
}

export function syncLine({ kind, n }: SyncMoment, dayKey: string): string {
  const line = SYNC_LINES[kind][hashSeed(dayKey, kind) % 2]!;
  const word = NUMBER_WORDS[n ?? 0] ?? String(n);
  const filled = fill(line, { gap: GAP_PHRASES[n ?? 0] ?? '', n: line.startsWith('{n}') ? word.charAt(0).toUpperCase() + word.slice(1) : word });
  return filled;
}

function Tally(): ReactElement | null {
  const { days, today } = useBothPlayedTally(MODULE);
  const [ticked, setTicked] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setTicked(true), 1100);
    return () => clearTimeout(timer);
  }, []);
  const shown = today && !ticked ? days - 1 : days;
  if (days < 1) return null;
  return (
    <p className="text-base font-bold">
      Days we've both played:{' '}
      <motion.span key={shown} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="nums inline-block">{shown}</motion.span>
    </p>
  );
}

function Verdict({ outcome, dayKey, still }: { outcome: DayOutcome; dayKey: string; still: boolean }): ReactElement {
  const me = useMe();
  const partner = usePartner();
  const { combined, moments, pearls } = outcome;
  const tide = tideOf(outcome.tide);
  const king = outcome.tide === 'king';
  const inSync = moments.length > 0;
  useEffect(() => {
    const timers = [
      setTimeout(() => {
        sfx.play(king ? 'win' : 'place');
        haptics.medium();
        if (king) celebrate('stars');
      }, still ? 0 : 1000),
      setTimeout(() => inSync && celebrate('hearts'), still ? 0 : 1700),
    ];
    return () => timers.forEach(clearTimeout);
  }, [king, inSync, still]);
  useEffect(() => {
    if (pearls < 1) return;
    const timer = setTimeout(() => {
      celebrate('pearls');
      sfx.play('pearl');
    }, still ? 0 : 2400);
    return () => clearTimeout(timer);
  }, [pearls, still]);

  return (
    <div className="flex w-60 max-w-full flex-col items-center gap-2">
      <TideGauge drops={combined}>
        <OtterAvatar look={me.otter} size={54} mood={king ? 'love' : 'happy'} />
        <OtterAvatar look={partner?.otter} size={54} mood={king ? 'love' : 'happy'} className={cx(king && '-ml-3')} />
      </TideGauge>
      <motion.p
        className="font-display text-3xl leading-none font-black"
        initial={still ? false : { scale: 1.4, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ delay: 0.9, type: 'spring', stiffness: 420, damping: 18 }}
      >
        {tide.name}
      </motion.p>
      <p className="nums text-base">Together {combined} of 18</p>
      <p className="text-base font-semibold text-ink-2">{tide.blurbs[hashSeed(dayKey, 'blurb') % 3]}</p>
      {moments.map((m, i) => (
        <motion.p
          key={m.kind} className="rounded-pill bg-accent-soft px-3 py-1 text-base text-ink"
          initial={still ? false : { scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 1.5 + i * 0.25, type: 'spring', stiffness: 380, damping: 16 }}
        >
          {syncLine(m, dayKey)}
        </motion.p>
      ))}
      <Tally />
      {pearls > 0 && <Currency kind="pearls" amount={pearls} signed pill />}
    </div>
  );
}

function RevealShow({ dayKey, table, outcome, tease }: { dayKey: string; table: OpenTable; outcome: DayOutcome; tease?: { by: string; text: string } }): ReactElement {
  const me = useMe();
  const partner = usePartner();
  const still = useReducedMotion();
  const [startWithLetters] = useRevealLetters();
  const [asked, setAsked] = useState<boolean | null>(null);
  const letters = asked ?? startWithLetters;
  const [act, setAct] = useState(still ? LAST_ACT : 0);
  const [covered, setCovered] = useState(true);
  const [landed, setLanded] = useState(still);
  const mine = outcome.mine!;
  const theirs = outcome.theirs!;
  const { markSeen } = outcome.handle;
  useEffect(() => markSeen(), [markSeen]);

  const onCurtain = useCallback((now: boolean) => {
    setCovered(now);
    if (now && !still) {
      setAct(0);
      setLanded(false);
    }
  }, [still]);
  const move = (to: number): void => {
    setLanded(false);
    setAct(to);
  };

  useEffect(() => {
    if (covered || still || act === LAST_ACT) return;
    const play = playTime(act, mine, theirs);
    const timers = [
      setTimeout(() => setLanded(true), play + 200),
      setTimeout(() => {
        setLanded(false);
        setAct(act + 1);
      }, play + 200 + DROPS_MS + PAUSE_MS),
    ];
    return () => timers.forEach(clearTimeout);
  }, [covered, still, act, mine, theirs]);

  const column = (result: DayResult): ReactNode => {
    if (still) {
      return (
        <div className="flex grow flex-col items-center gap-6">
          {BITES.map((bite) => {
            const Column = COLUMN[bite];
            return (
              <div key={bite} className="flex flex-col items-center">
                <h3 className="mb-2 font-bold text-ink-2">{BITE_NAME[bite]}</h3>
                <Column result={result} table={table} letters={letters} still landed />
              </div>
            );
          })}
          <TotalColumn result={result} />
        </div>
      );
    }
    if (covered) return <div className="h-64" />;
    if (act === LAST_ACT) return <TotalColumn result={result} />;
    const Column = COLUMN[BITES[act]!];
    // A tap on either column skips the act, as "Next" does for everybody.
    return <div className="flex min-h-64 w-full flex-col items-center justify-center" onClick={() => move(act + 1)}><Column key={act} result={result} table={table} letters={letters} still={false} landed={landed} /></div>;
  };

  const done = (): void => {
    if (act < LAST_ACT) return move(LAST_ACT);
    markRevealSeen(dayKey, me.id);
    go(link(MODULE, `/shore/${dayKey}`), { replace: true });
  };
  const last = act === LAST_ACT;
  const teaser = tease && (tease.by === me.id ? 'Your' : `${partner?.name ?? 'Your partner'}'s`);
  return (
    <div className="flex flex-col gap-3">
      {tease && <p className="px-1 text-center text-ink-2 text-balance">{teaser} tease: <q className="font-bold text-ink">{tease.text}</q></p>}
      <SealedRevealCard
        title={`${weekdayName(dayKey)}'s tide`}
        left={<><CurtainWatch onChange={onCurtain} />{column(mine)}</>}
        right={column(theirs)}
        verdict={last && !covered ? <Verdict outcome={outcome} dayKey={dayKey} still={still} /> : undefined}
        verdictTone="neutral"
        onDone={done}
        footer={
          <div className="flex flex-col gap-2">
            {!still && (
              <span role="img" aria-label={last ? 'The tide' : `${BITE_NAME[BITES[act]!]}, part ${act + 1} of 4`} className="flex items-center gap-1.5">
                {[0, 1, 2, 3].map((i) => <span key={i} className={cx('size-2.5 rounded-pill', i === act ? 'bg-tone' : 'bg-line-strong')} />)}
                <span className="ml-1 font-bold text-ink-2" aria-hidden="true">{last ? 'Tide' : BITE_NAME[BITES[act]!]}</span>
              </span>
            )}
            {(!last || still) && (
              <div className="flex min-h-11 items-center justify-between gap-2">
                <Chip selected={letters} onClick={() => setAsked(!letters)}>Show letters</Chip>
                {!last && <Button size="sm" variant="secondary" onClick={() => move(act + 1)}>Next</Button>}
              </div>
            )}
          </div>
        }
      />
    </div>
  );
}

/** Data can still be on its way in when a notification opens the app cold: wait a little before giving up. */
export function usePatience(ms = 5000): boolean {
  const [spent, setSpent] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSpent(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return spent;
}

export function Redirect({ to }: { to: string }): null {
  useEffect(() => go(link(MODULE, to), { replace: true }), [to]);
  return null;
}

export function Reveal({ dayKey }: { dayKey: string }): ReactElement {
  const handle = useTable(dayKey, { create: false, dayReady: true });
  const outcome = useDayOutcome(dayKey, handle.table);
  const spent = usePatience();
  const ready = handle.table !== null && outcome.both;
  if (!ready && spent) return <Redirect to={dayKey < raftDayKey() ? `/shore/${dayKey}` : '/'} />;
  return (
    <Screen title="The reveal" back={() => toHub('/')}>
      {ready ? <RevealShow dayKey={dayKey} table={handle.table!} outcome={outcome} tease={handle.tease} /> : <Skeleton variant="card" height={380} />}
    </Screen>
  );
}
