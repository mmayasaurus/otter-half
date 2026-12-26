// Best of five against Pebble: the live flow without the link. Nothing is kept if it is left half-way.
import { useState } from 'react';
import { celebrate } from '@/core/fx';
import { useNav } from '@/core/nav';
import { newId, useMe } from '@/core/sdk';
import { stats } from '@/core/services';
import { Button, Screen, Skeleton } from '@/core/ui';
import { Hud, newSeed, rewardMoment } from '@/kits/arcade-kit';
import type { ComfortLevel } from '@/kits/arcade-kit';
import { BOT_SERIES_LINES, COPY, fill, pebbleLine, ribbonLine } from '../content/copy';
import { usePrefs } from '../data/useSeriesDocs';
import { useSplashRecords } from '../data/useSplashRecords';
import { botRoundSeed, pickSeries } from '../logic/lineup';
import { roundWinner, tally } from '../logic/series';
import { GAME_ID } from '../logic/types';
import type { SplashId, SplashScore } from '../logic/types';
import { BotFrame, BotRound } from '../ui/BotRound';
import { SeriesCard, SplitResult } from '../ui/SplitResult';
import { memberSide, pebbleSide } from '../ui/sides';

interface Round { splash: SplashId; mine: SplashScore; pebble: SplashScore; level: ComfortLevel }

export function BotSeries() {
  const { pool, loading } = usePrefs();
  const [series, setSeries] = useState(() => ({ id: newId(), seed: newSeed() }));
  if (loading) return <Screen title={COPY.practice.series} tone="play"><Skeleton className="mt-6 h-40" /></Screen>;
  return <Series key={series.id} id={series.id} seed={series.seed} pool={pool} onAgain={() => setSeries({ id: newId(), seed: newSeed() })} />;
}

function Series({ id, seed, pool, onAgain }: { id: string; seed: number; pool: readonly SplashId[]; onAgain: () => void }) {
  const nav = useNav();
  const me = useMe();
  const { record } = useSplashRecords();
  const [order] = useState(() => pickSeries(seed, pool));
  const [rounds, setRounds] = useState<Round[]>([]);
  const [phase, setPhase] = useState<'play' | 'split' | 'end'>('play');
  const outcomes = rounds.map((r) => roundWinner(r.mine.points, r.pebble.points));
  const t = tally(outcomes);
  const hud = <Hud objective={<Pips a={t.a} b={t.b} outcomes={outcomes} />} />;
  const quit = (): void => nav.go('/practice', { replace: true });

  if (phase === 'play') {
    const i = rounds.length;
    const splash = order[i]!;
    return (
      <BotRound
        key={i} id={splash} seedFor={(n) => botRoundSeed(seed, i, n)} hud={hud} onQuit={quit}
        introExtra={<p className="font-extrabold">{fill(COPY.live.of, { i: i + 1 })}</p>}
        onDone={(mine, pebble, level) => {
          record(splash, mine, level);
          setRounds((list) => [...list, { splash, mine, pebble, level }]);
          setPhase('split');
        }}
      />
    );
  }
  const last = rounds.at(-1)!;
  const mySide = memberSide(me, last.level);
  const pebble = pebbleSide(last.level);
  const finish = (): void => {
    setPhase('end');
    celebrate('shells');
    void rewardMoment('run.first-of-day', { gameId: GAME_ID });
    void stats.record(GAME_ID, { result: t.winner === 'a' ? 'win' : t.winner === 'b' ? 'loss' : 'draw', vs: 'ai', mode: 'bot-series', key: id });
  };
  return (
    <BotFrame hud={hud} onQuit={quit}>
      {phase === 'split' ? (
        <SplitResult
          splash={last.splash} me={mySide} them={pebble} mine={last.mine} theirs={last.pebble} outcome={outcomes.at(-1)!}
          ribbon={ribbonLine(last.mine.points, last.pebble.points, { a: me.name, b: COPY.pebble }, seed + rounds.length)}
        >
          <p className="text-center font-bold text-ink-2">{pebbleLine(last.mine.points, last.pebble.points, seed + rounds.length)}</p>
          <Button block size="lg" onClick={() => (t.over ? finish() : setPhase('play'))} data-testid="sd-next">{t.over ? COPY.practice.seeSeries : COPY.practice.next}</Button>
        </SplitResult>
      ) : (
        <SeriesCard
          me={mySide} them={pebble} a={t.a} b={t.b} rows={rounds.map((r, i) => ({ splash: r.splash, a: r.mine.points, b: r.pebble.points, outcome: outcomes[i] }))}
          line={fill(t.winner === 'a' ? BOT_SERIES_LINES.me : t.winner === 'b' ? BOT_SERIES_LINES.pebble : BOT_SERIES_LINES.even, { a: Math.max(t.a, t.b), b: Math.min(t.a, t.b) })}
        >
          <Button block size="lg" onClick={onAgain} data-testid="sd-series-again">{COPY.practice.again}</Button>
          <Button block variant="ghost" onClick={() => nav.go('/', { replace: true })}>{COPY.practice.done}</Button>
        </SeriesCard>
      )}
    </BotFrame>
  );
}

function Pips({ a, b, outcomes }: { a: number; b: number; outcomes: readonly string[] }) {
  return (
    <span className="flex items-center gap-2" role="img" aria-label={`You ${a}, Pebble ${b}`} data-testid="sd-bot-pips">
      <span className="font-display text-lg nums">{a}</span>
      {outcomes.map((o, i) => <span key={i} className={`size-3 rounded-pill border-2 border-line-strong ${o === 'a' ? 'bg-tone' : o === 'b' ? 'bg-ink-3' : 'bg-surface-2'}`} />)}
      <span className="font-display text-lg nums">{b}</span>
      <span className="truncate text-ink-2">{COPY.pebble}</span>
    </span>
  );
}
