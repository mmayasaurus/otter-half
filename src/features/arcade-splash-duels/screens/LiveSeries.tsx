// Best of five, two phones (spec 3.3). The kit owns the ready check, the shared count, holding and the referee.
import { useEffect, useState } from 'react';
import { celebrate } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useMe, usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { Button, OtterAvatar } from '@/core/ui';
import { ArcadeShell, Hud, LiveLobby, SeriesScore } from '@/kits/arcade-kit';
import { COPY, fill, ribbonLine, seriesLine } from '../content/copy';
import { useLiveSeries } from '../data/useLiveSeries';
import type { LiveSeriesModel } from '../data/useLiveSeries';
import { EASE } from '../logic/ease';
import type { RoundOutcome } from '../logic/series';
import { GAME_ID } from '../logic/types';
import { PartnerStrip } from '../ui/PartnerStrip';
import { ComfortChip } from '../ui/SplashIntro';
import { SeriesCard, SplitResult } from '../ui/SplitResult';
import { SplashRunner } from '../ui/SplashRunner';
import { BeatToneRow, HOW_TO } from '../ui/frame';
import { memberSide } from '../ui/sides';

/** The next intro takes over from the split card when the shared 3-2-1 begins. */
const COUNT_MS = 3000;
const LAST_SPLIT_MS = 2500;

export function LiveSeries() {
  const nav = useNav();
  const partner = usePartner();
  const model = useLiveSeries();
  const { link } = model;
  const lobby = link.status === 'idle' || link.status === 'waiting' || (link.status === 'ended' && !link.series.winner);
  if (lobby || !partner) return <LiveLobby link={link} onSolo={() => nav.go('/practice')} />;
  return <Board model={model} partner={partner} />;
}

/** True until `at` on the shared clock. */
function useBefore(at: number | undefined, sharedNow: () => number): boolean {
  const [, turn] = useState(0);
  const left = at === undefined ? 0 : at - sharedNow();
  useEffect(() => {
    if (left <= 0) return undefined;
    const timer = setTimeout(() => turn((n) => n + 1), left + 5);
    return () => clearTimeout(timer);
  }, [at, left]);
  return left > 0;
}

function Board({ model, partner }: { model: LiveSeriesModel; partner: Member }) {
  const nav = useNav();
  const me = useMe();
  const { link, round, splash, attempt, results, view } = model;
  const mySide = memberSide(me, model.level);
  const theirSide = memberSide(partner, model.partnerLevel);
  const quit = (): void => nav.go('/', { replace: true });

  // The split card belongs to the round that has just closed, if I finished it on this visit.
  const lastIndex = round - 1;
  const last = link.rounds[lastIndex];
  const lastMine = last && !last.void ? results[lastIndex] : undefined;
  const beforeCount = useBefore(link.status === 'countdown' && link.startAt !== undefined ? link.startAt - COUNT_MS : undefined, link.sharedNow);
  const ended = link.status === 'ended';
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    if (!ended) {
      setClosing(false);
      return undefined;
    }
    const timer = setTimeout(() => {
      setClosing(true);
      celebrate('shells');
    }, LAST_SPLIT_MS);
    return () => clearTimeout(timer);
  }, [ended]);
  const showSplit = !!lastMine && (ended ? !closing : beforeCount);

  const played = link.rounds.filter((r) => !r.void).length;
  const pips = <SeriesScore rounds={link.rounds} me={me} partner={partner} />;
  const theirs = link.partnerView?.round === round ? link.partnerView : undefined;
  const theyAreIn = !!link.partnerResult;
  const strip = <PartnerStrip side={theirSide} p={theirs?.p ?? 0} done={theyAreIn} />;
  const mine = results[round];

  let body;
  if (showSplit && last) {
    const outcome: RoundOutcome = last.winner === me.id ? 'a' : last.winner === partner.id ? 'b' : 'tie';
    const other = view?.rounds.find((r) => r.index === lastIndex)?.theirs;
    // Until their half has arrived the ribbon still knows who took it.
    const gap = outcome === 'a' ? [1000, 0] : outcome === 'b' ? [0, 1000] : [0, 0];
    const [a, b] = other && (outcome === 'tie') === (other.points === lastMine.points) ? [lastMine.points, other.points] : gap;
    body = (
      <SplitResult
        key={lastIndex} splash={lastMine.splash} me={mySide} them={theirSide} mine={lastMine} theirs={other} outcome={outcome}
        ribbon={ribbonLine(a!, b!, { a: me.name, b: partner.name }, last.void ? 0 : lastIndex)}
      >
        {pips}
        {!ended && <p className="text-center font-bold text-ink-2">{COPY.live.next}</p>}
      </SplitResult>
    );
  } else if (ended) {
    const a = link.series.myWins;
    const b = link.series.partnerWins;
    const rows = (view?.rounds ?? []).filter((r) => r.outcome || r.mine).filter((r) => !link.rounds[r.index]?.void)
      .map((r) => ({ splash: r.splash, a: r.mine?.points, b: r.theirs?.points, outcome: r.outcome }));
    body = (
      <SeriesCard me={mySide} them={theirSide} a={a} b={b} rows={rows} pips={pips} line={seriesLine(a, b, { a: me.name, b: partner.name }, link.seed)}>
        <Button block size="lg" onClick={() => link.rematch()} data-testid="sd-rematch">{COPY.live.rematch}</Button>
        <Button block variant="ghost" onClick={quit} data-testid="sd-done">{COPY.live.done}</Button>
      </SeriesCard>
    );
  } else if (mine) {
    body = (
      <div className="flex h-full flex-col gap-1 pt-1">
        {strip}
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-5 text-center" data-testid="sd-waiting">
          <OtterAvatar look={me.otter} size={140} mood="sleepy" title={me.name} />
          <p className="font-display text-3xl nums">{fill(COPY.live.waitingLine, { n: mine.points })}</p>
          <p className="font-bold text-ink-2">{mine.line}</p>
          <p className="text-ink-2" role="status">{fill(COPY.live.waiting, { name: partner.name })}</p>
        </div>
      </div>
    );
  } else if (splash && attempt) {
    body = (
      <SplashRunner
        key={`${attempt.base}:${attempt.n}`} id={splash} seed={model.seed} ease={EASE[model.level]} zero={attempt.zero} strip={strip}
        partner={theirs ? { p: theirs.p, x: theirs.x } : { p: 0, x: 0 }}
        introExtra={(
          <>
            <p className="font-extrabold">{fill(played < 5 ? COPY.live.of : COPY.live.extra, { i: played + 1 })}</p>
            {pips}
            <span className="flex w-full flex-wrap justify-center gap-2"><ComfortChip level={model.level} name={me.name} /><ComfortChip level={model.partnerLevel} name={partner.name} /></span>
          </>
        )}
        onStage={(stage) => {
          if (stage === 'play') model.onStarted();
        }}
        onProgress={model.onProgress} onDone={(score) => model.onDone(score)}
      />
    );
  } else {
    body = <p className="flex h-full items-center justify-center p-6 text-center font-bold text-ink-2" role="status">{model.paused && link.status === 'playing' ? COPY.washed : COPY.live.lineup}</p>;
  }

  return (
    <ArcadeShell
      gameId={GAME_ID} link={link} paused={model.paused && !ended} onPausedChange={model.onPausedChange} onQuit={quit}
      howTo={HOW_TO} settings={<BeatToneRow />} wakeLock resumeCountdown
      onContinueSolo={() => {
        link.leave();
        nav.go('/practice/series', { replace: true });
      }}
      onSaveForLater={quit}
      hud={<Hud objective={ended && !showSplit ? COPY.modes.live.title : pips} />}
    >
      {showSplit || ended ? <div className="absolute inset-0 z-[32] bg-bg">{body}</div> : body}
    </ArcadeShell>
  );
}
