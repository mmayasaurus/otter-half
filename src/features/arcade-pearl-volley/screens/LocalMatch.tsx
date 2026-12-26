// A match on this phone alone: two thumbs (sofa, rally) or me and Pebble. Needs no network and no partner.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { usePref } from '@/core/prefs';
import { newId } from '@/core/sdk';
import { ArcadeShell, newSeed, useComfort, usePartnerComfort, type ComfortLevel } from '@/kits/arcade-kit';
import { isCalmEffects } from '@/kits/arcade-board-kit';
import { GAME, copy } from '../content/copy';
import { LOOKS } from '../content/looks';
import { finish, type Ended, type Paid } from '../data/finish';
import { LocalGame, type CourtView } from '../logic/game';
import { PADDLE_WIDTH, PEBBLE_WIDTH } from '../logic/tuning';
import { other, type LocalMode, type Seat, type VolleyEvent } from '../logic/types';
import { isRecord, pebbleSays, rallyHeadline, versusHeadline } from '../ui/choose';
import { CourtCanvas } from '../ui/CourtCanvas';
import { useHowTo } from '../ui/HowTo';
import { useBestRallies, useLook } from '../ui/PearlLooks';
import { SeatCard, type Sitter } from '../ui/SeatCard';
import { GUEST_OTTER, useSeats } from '../ui/seats';
import { RallyHud, VersusHud } from '../ui/VolleyHud';
import { SkipLayer, VolleyResult, useDriftOut, type ResultButton } from '../ui/VolleyResult';

interface Round {
  no: number;
  key: string;
  seed: number;
  lead: boolean;
  mySeat: Seat;
  levels: readonly [ComfortLevel, ComfortLevel];
}

export function LocalMatch({ mode }: { mode: LocalMode }) {
  const nav = useNav();
  const [level] = useComfort(GAME);
  const partnerLevel = usePartnerComfort(GAME);
  const [endPref, setEndPref] = usePref<Seat>('arcade-pearl-volley.seat', 0);
  const mySeat: Seat = mode === 'pebble' ? 0 : endPref === 1 ? 1 : 0;
  const { looks, me, partner } = useSeats(mySeat, mode === 'pebble');
  // Chips change a level for this match only; a change of my saved level (in the pause sheet) is a new starting point.
  const [mine, setMine] = useState<ComfortLevel | null>(null);
  const [theirs, setTheirs] = useState<ComfortLevel | null>(null);
  useEffect(() => setMine(null), [level]);
  const myLevel = mine ?? level;
  const theirLevel = theirs ?? partnerLevel;
  const [round, setRound] = useState<Round | null>(null);

  const start = (lead: boolean, seat: Seat = mySeat): void => {
    setRound((was) => ({
      no: (was?.no ?? 0) + 1, key: newId(), seed: newSeed(), lead, mySeat: seat,
      levels: seat === 0 ? [myLevel, theirLevel] : [theirLevel, myLevel],
    }));
  };
  const swap = (): Seat => {
    const next = other(mySeat);
    setEndPref(next);
    return next;
  };
  const leave = (): void => nav.go('/', { replace: true });

  const needsStart = mode === 'pebble' && round === null;
  const begin = useRef(start);
  begin.current = start;
  useEffect(() => {
    if (needsStart) begin.current(true);
  }, [needsStart]);

  if (!round) {
    if (mode === 'pebble') return null;
    const sitters: Sitter[] = [
      { name: me?.name ?? '', otter: me?.otter ?? null, color: me?.color ?? looks[mySeat].color, level: myLevel },
      { name: partner?.name ?? copy.guest, otter: partner?.otter ?? GUEST_OTTER, color: partner?.color ?? looks[other(mySeat)].color, level: theirLevel },
    ];
    const near = mySeat === 0 ? 0 : 1;
    const set = [setMine, setTheirs];
    return (
      <SeatCard
        mode={mode} near={sitters[near]} far={sitters[1 - near]} onNear={set[near]} onFar={set[1 - near]}
        onSwap={swap} onPlay={() => start(true)} onBack={leave}
      />
    );
  }
  return <Stage key={round.no} mode={mode} round={round} onAgain={() => start(false)} onSwap={() => start(false, swap())} onLeave={leave} />;
}

interface StageProps { mode: LocalMode; round: Round; onAgain: () => void; onSwap: () => void; onLeave: () => void }

/** One match, from its first serve to its card. A new round is a new one of these. */
function Stage({ mode, round, onAgain, onSwap, onLeave }: StageProps) {
  const howTo = useHowTo();
  const [paused, setPaused] = useState(false);
  const together = mode === 'rally';
  const pebble = mode === 'pebble';
  const { looks, me, partner } = useSeats(round.mySeat, pebble);
  const look = useLook();
  const rallies = useBestRallies();
  const [bestBefore] = useState(rallies.sofa);
  const [game] = useState(() => new LocalGame({
    mode, seed: round.seed, lead: round.lead, calm: isCalmEffects(),
    widths: pebble ? [PADDLE_WIDTH[round.levels[0]], PEBBLE_WIDTH] : [PADDLE_WIDTH[round.levels[0]], PADDLE_WIDTH[round.levels[1]]],
    ...(pebble ? { pebble: round.levels[0] } : {}),
  }));
  const [hud, setHud] = useState<{ score: readonly [number, number]; n: number }>({ score: [0, 0], n: 0 });
  const [ended, setEnded] = useState<Ended | null>(null);
  const [paid, setPaid] = useState<Paid | null>(null);
  const over = ended !== null;
  const drift = useDriftOut(over);

  const onEvents = (events: readonly VolleyEvent[], view: CourtView): void => {
    setHud((was) => (was.n === view.n && was.score[0] === view.score[0] && was.score[1] === view.score[1] ? was : { score: [...view.score], n: view.n }));
    const end = events.find((e) => e.t === 'over');
    if (!end || !me) return;
    const report: Ended = {
      mode, key: round.key, score: [...view.score] as [number, number], winner: end.winner, longest: view.longest,
      players: { me: me.id, partner: partner?.id ?? null, mySeat: round.mySeat },
      ...(pebble ? { level: round.levels[0] } : {}), ...(bestBefore === undefined ? {} : { bestBefore }),
    };
    setEnded(report);
    void finish(report).then(setPaid);
  };
  const pause = useCallback(() => setPaused(true), []);

  const near = looks[0];
  const far = looks[1];
  const guest = !partner && !pebble;
  const record = together && !guest && over && isRecord(ended.longest, bestBefore);
  const opened = record ? LOOKS.filter((l) => l.opensAt > (rallies.phones ?? 0) && l.opensAt > (bestBefore ?? 0) && l.opensAt <= ended.longest) : [];
  const buttons = useMemo((): ResultButton[] => [
    { id: 'again', label: copy.result.again, onClick: onAgain },
    ...(pebble ? [] : [{ id: 'swap-ends', label: copy.result.swap, onClick: onSwap }]),
    { id: 'lobby', label: copy.result.lobby, onClick: onLeave },
  ], [pebble, onAgain, onSwap, onLeave]);

  return (
    <ArcadeShell
      gameId={GAME} howTo={howTo} paused={paused && !over} onPausedChange={setPaused} onQuit={onLeave} wakeLock resumeCountdown saved={over}
      hud={together ? <RallyHud n={hud.n} best={bestBefore} /> : <VersusHud near={near} far={far} score={hud.score} meNear={round.mySeat === 0} />}
    >
      <CourtCanvas
        game={game} shared={!pebble} paused={paused && !over} onEvents={onEvents} onPause={pause}
        seats={looks} reader={pebble ? 0 : 'both'} bottom={0} mine={round.mySeat} together={together} look={look}
      />
      {over && !drift.shown && <SkipLayer onSkip={drift.skip} />}
      {ended && drift.shown && (
        <VolleyResult
          look={look} otters={[me?.otter ?? null, pebble || !partner ? GUEST_OTTER : partner.otter]} record={record}
          headline={together ? rallyHeadline(ended.longest, record, round.seed)
            : versusHeadline({
              mine: ended.winner === round.mySeat, name: looks[other(round.mySeat)].name, score: ended.score, seed: round.seed,
            })}
          big={together ? String(ended.longest) : `${ended.score[round.mySeat]} – ${ended.score[other(round.mySeat)]}`}
          unit={together ? copy.result.returns(ended.longest) : undefined}
          lines={[
            ...(together ? (guest ? [] : [record || !bestBefore ? '' : copy.result.best(bestBefore)]) : [copy.result.longest(ended.longest)]),
            ...(pebble ? [`${copy.pebble}: “${pebbleSays(round.seed)}”`] : []),
            ...opened.map((l) => copy.result.looks(l.name)),
            ...(guest ? [copy.result.guest] : []),
          ].filter(Boolean)}
          grants={paid?.grants} note={paid?.trouble ? copy.result.unsaved : undefined} buttons={buttons}
        />
      )}
    </ArcadeShell>
  );
}
