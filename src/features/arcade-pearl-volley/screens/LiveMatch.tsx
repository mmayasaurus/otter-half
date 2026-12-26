// Two phones (spec 5.4). The session keeps the score, the ready check and the pauses; `LiveGame` keeps the pearl; this
// file joins them to the lobby, the court and the result card.
import { useCallback, useEffect, useRef, useState } from 'react';
import { CountdownOverlay, LiveLobby, ReconnectOverlay, useLiveSession, type LiveSession } from '@/core/live';
import { useNav } from '@/core/nav';
import { useChannel } from '@/core/sdk';
import { Button, Card, OtterAvatar, Screen, confirmDialog } from '@/core/ui';
import { isCalmEffects } from '@/kits/arcade-board-kit';
import { ArcadeShell, useComfort, usePartnerComfort, type ComfortLevel } from '@/kits/arcade-kit';
import { GAME, MODES, TITLE, copy } from '../content/copy';
import { LOOKS } from '../content/looks';
import { finish, leaveUnfinished, type Ended, type Paid } from '../data/finish';
import { courtInit, courtReducer, courtResult, seatOf, type CourtInput, type CourtResult, type CourtState } from '../logic/court';
import type { CourtView } from '../logic/game';
import { isChannelMsg, type ChannelMsg } from '../logic/handoff';
import { LiveGame } from '../logic/liveGame';
import { LIVE, PADDLE_WIDTH } from '../logic/tuning';
import { other, type LiveMode, type Seat, type VolleyEvent } from '../logic/types';
import { isRecord, rallyHeadline, versusHeadline } from '../ui/choose';
import { CourtCanvas } from '../ui/CourtCanvas';
import { useHowTo } from '../ui/HowTo';
import { useBestRallies, useLook } from '../ui/PearlLooks';
import { FloatChip } from '../ui/SeatCard';
import { useSeats } from '../ui/seats';
import { RallyHud, VersusHud } from '../ui/VolleyHud';
import { VolleyResult, SkipLayer, useDriftOut, type ResultButton } from '../ui/VolleyResult';

type Session = LiveSession<CourtState, CourtInput, CourtResult>;

/** One match as this phone saw it begin. */
interface Match {
  round: number;
  seat: Seat;
  game: LiveGame;
  levels: readonly [ComfortLevel, ComfortLevel];
  bestBefore: number | undefined;
}

/** How it ended, copied out of the session: a rematch clears the session while the card is still up. */
type Outcome = { t: 'done'; ended: Ended; seed: number } | { t: 'drifted'; score: readonly [number, number] };

const scoreLine = (score: readonly [number, number], seat: Seat, gap = ''): string => `${score[seat]}${gap}–${gap}${score[other(seat)]}`;

function Floats({ mine, theirs }: { mine: ComfortLevel; theirs: ComfortLevel }) {
  const { me, partner } = useSeats(0);
  return (
    <Card padded="sm" data-testid="pv-floats">
      <p className="mb-1.5 text-center text-sm font-bold text-ink-2">{copy.live.floats}</p>
      <div className="flex flex-wrap justify-center gap-x-5 gap-y-1.5 font-bold">
        <span className="flex items-center gap-2">{me?.name}: <FloatChip level={mine} color={me?.color ?? ''} /></span>
        {partner && <span className="flex items-center gap-2">{partner.name}: <FloatChip level={theirs} color={partner.color} /></span>}
      </div>
    </Card>
  );
}

export function LiveMatch({ mode }: { mode: LiveMode }) {
  const nav = useNav();
  const live = useLiveSession<CourtState, CourtInput, CourtResult>({
    feature: GAME, sessionId: mode, init: courtInit(mode), reduce: courtReducer(mode), result: courtResult(mode),
    dropTimeoutMs: LIVE.dropMs, onDrop: 'end',
  });
  const latest = useRef(live);
  latest.current = live;
  const [level] = useComfort(GAME);
  const partnerLevel = usePartnerComfort(GAME);
  const rallies = useBestRallies();
  const [match, setMatch] = useState<Match | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [paid, setPaid] = useState<Paid | null>(null);
  const [again, setAgain] = useState(false);

  const post = useRef<(msg: ChannelMsg) => void>(() => undefined);
  const game = useRef<LiveGame | null>(null);
  post.current = useChannel<ChannelMsg>(`${GAME}.court-${mode}`, (msg, from) => {
    if (from === latest.current.partner?.id && isChannelMsg(msg)) game.current?.receive(msg);
  });

  // A round begins (or this phone has come back into one): take my seat.
  const active = live.phase === 'countdown' || live.phase === 'playing';
  const seat = seatOf(live.players, live.me.id);
  useEffect(() => {
    if (!active || seat === null || live.state === null || match?.round === live.round) return;
    const levels: [ComfortLevel, ComfortLevel] = seat === 0 ? [level, partnerLevel] : [partnerLevel, level];
    const next = new LiveGame({
      mode, seed: live.seed, seat, widths: [PADDLE_WIDTH[levels[0]], PADDLE_WIDTH[levels[1]]], calm: isCalmEffects(),
      io: {
        now: () => (latest.current.phase === 'playing' ? latest.current.elapsed() : 0),
        send: (input) => latest.current.send(input),
        post: (msg) => post.current(msg),
        latency: () => latest.current.latencyMs,
      },
    });
    game.current = next;
    setMatch({ round: live.round, seat, game: next, levels, bestBefore: rallies.phones });
    setOutcome(null);
    setPaid(null);
    setAgain(false);
  }, [active, seat, live.state, live.round, live.seed, match, level, partnerLevel, mode, rallies.phones]);

  const current = match && match.round === live.round ? match : null;
  // The shared state and the session's pauses reach the game; the pearl itself never touches React.
  useEffect(() => {
    if (current && live.state) current.game.court(live.state);
  }, [current, live.state]);
  const wasPaused = useRef(false);
  useEffect(() => {
    if (!current || live.phase !== 'playing') return;
    if (live.paused) current.game.pause();
    else if (wasPaused.current) current.game.resume();
    wasPaused.current = live.paused;
  }, [current, live.paused, live.phase]);

  // The end, whichever way it came.
  useEffect(() => {
    if (!current || live.phase !== 'ended' || outcome || !live.partner) return;
    const players = { me: live.me.id, partner: live.partner.id, mySeat: current.seat };
    const key = `live-${live.seed}-${live.startAt}`;
    if (live.result) {
      const { score, winner, longest } = live.result;
      const ended: Ended = { mode, key, players, score, winner, longest, ...(current.bestBefore === undefined ? {} : { bestBefore: current.bestBefore }) };
      setOutcome({ t: 'done', ended, seed: live.seed });
      void finish(ended).then(setPaid);
    } else {
      const score = live.state?.score ?? [0, 0];
      setOutcome({ t: 'drifted', score });
      if (mode === 'live') void leaveUnfinished({ key, players, score, longest: live.state?.longest ?? 0 }).catch(() => setPaid({ grants: [], trouble: true }));
    }
  }, [current, live, mode, outcome]);

  // Once more (spec 3.5): being ready only counts in the lobby phase, and on one of the two phones that phase arrives later.
  const { phase, reset, setReady } = live;
  useEffect(() => {
    if (again && phase === 'lobby') setReady(true);
  }, [again, phase, setReady]);
  const onAgain = useCallback(() => {
    setAgain(true);
    if (latest.current.phase === 'ended') reset();
  }, [reset]);
  // They have gone for good: the card gives way to the lobby, where they can be asked again.
  const alone = phase === 'lobby' && !live.partnerConnected;
  useEffect(() => {
    if (!alone || !match) return;
    setMatch(null);
    setOutcome(null);
    setAgain(false);
  }, [alone, match]);

  const toLobby = useCallback(() => nav.go('/', { replace: true }), [nav]);
  if (!match || (!active && !outcome && phase !== 'ended')) {
    return (
      <Screen title={MODES[mode].title} subtitle={MODES[mode].blurb} tone="play" back={toLobby}>
        <div className="flex min-h-full flex-col pt-3">
          <LiveLobby session={live} countdown={false} title={TITLE} onSolo={() => nav.go('/pebble', { replace: true })} soloLabel={copy.live.solo}>
            <Floats mine={level} theirs={partnerLevel} />
          </LiveLobby>
        </div>
      </Screen>
    );
  }
  return (
    <LiveCourt
      key={match.round} mode={mode} live={live} match={match} outcome={outcome} paid={paid} again={again} onAgain={onAgain} onLeave={toLobby}
    />
  );
}

interface LiveCourtProps {
  mode: LiveMode;
  live: Session;
  match: Match;
  outcome: Outcome | null;
  paid: Paid | null;
  again: boolean;
  onAgain: () => void;
  onLeave: () => void;
}

function LiveCourt({ mode, live, match, outcome, paid, again, onAgain, onLeave }: LiveCourtProps) {
  const { seat, game, levels, bestBefore } = match;
  const together = mode === 'rally-live';
  const howTo = useHowTo();
  const look = useLook();
  const rallies = useBestRallies();
  const { looks, me, partner } = useSeats(seat);
  const far = other(seat);
  const name = looks[far].name;
  const [sheet, setSheet] = useState(false);
  const [hud, setHud] = useState<{ score: readonly [number, number]; n: number }>({ score: live.state?.score ?? [0, 0], n: 0 });
  const over = outcome !== null;
  const drift = useDriftOut(over);

  const onEvents = useCallback((_: readonly VolleyEvent[], view: CourtView): void => {
    setHud((was) => (was.n === view.n && was.score[0] === view.score[0] && was.score[1] === view.score[1] ? was : { score: [...view.score], n: view.n }));
  }, []);

  // My pause sheet holds the match for both. Said again whenever the shared state disagrees, so nothing can get stuck.
  const { heldBy = null, serveNo = 0 } = live.state ?? {};
  const playing = live.phase === 'playing' && !live.paused;
  const { send } = live;
  useEffect(() => {
    if (!playing) return;
    if (sheet && heldBy === null) send({ k: 'hold', serveNo });
    else if (!sheet && heldBy === seat) send({ k: 'resume', serveNo });
  }, [playing, sheet, heldBy, serveNo, seat, send]);

  const onPaused = (paused: boolean): void => {
    // A hidden phone is the session's business: both stop, and the rally is served again when it is back.
    if (paused && (document.visibilityState === 'hidden' || live.paused)) return;
    setSheet(paused);
  };
  const pause = useCallback(() => setSheet(true), []);

  const keepAndLeave = useCallback(async (): Promise<void> => {
    if (mode === 'live' && me && partner && live.state) {
      await leaveUnfinished({
        key: `live-${live.seed}-${live.startAt}`, players: { me: me.id, partner: partner.id, mySeat: seat },
        score: live.state.score, longest: live.state.longest,
      }).catch((error: unknown) => console.warn(`${GAME}: could not keep the unfinished match`, error));
    }
    onLeave();
  }, [mode, me, partner, live.state, live.seed, live.startAt, seat, onLeave]);
  const askToLeave = async (): Promise<void> => {
    if (over) {
      onLeave();
      return;
    }
    const sure = await confirmDialog({
      title: together ? copy.live.leaveRally : copy.live.leaveTitle(scoreLine(live.state?.score ?? [0, 0], seat)),
      body: together ? copy.live.leaveRallyBody : copy.live.leaveBody, confirmLabel: copy.live.leave, cancelLabel: copy.live.stay,
    });
    if (sure) await keepAndLeave();
  };

  const waiting = again && !live.partnerReady;
  const wants = !again && live.phase === 'lobby' && live.partnerReady;
  const buttons: ResultButton[] = [
    { id: 'again', label: wants ? copy.result.imIn : waiting ? copy.result.waiting(name) : copy.result.again, onClick: again ? () => undefined : onAgain },
    { id: 'lobby', label: copy.result.lobby, onClick: onLeave },
  ];
  const ended = outcome?.t === 'done' ? outcome.ended : null;
  const record = together && ended !== null && isRecord(ended.longest, bestBefore);
  const opened = record ? LOOKS.filter((l) => l.opensAt > (rallies.sofa ?? 0) && l.opensAt > (bestBefore ?? 0) && l.opensAt <= ended.longest) : [];
  const score: [number, number] = seat === 0 ? [hud.score[0], hud.score[1]] : [hud.score[1], hud.score[0]];
  const held = heldBy === far && !over;

  return (
    <>
      <ArcadeShell
        gameId={GAME} howTo={howTo} paused={sheet && !over} onPausedChange={onPaused} onQuit={() => void askToLeave()} wakeLock saved
        settings={<p className="text-sm text-ink-2">{copy.live.comfortNote}</p>}
        hud={together ? <RallyHud n={hud.n} best={bestBefore} /> : <VersusHud near={looks[seat]} far={looks[far]} score={score} meNear />}
      >
        <CourtCanvas
          game={game} shared={false} paused={(sheet || live.paused) && !over} onEvents={onEvents} onPause={pause}
          seats={looks} reader={seat} bottom={seat} mine={seat} together={together} look={look}
        />
        {held && !live.paused && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-scrim p-5">
            <Card padded="lg" className="w-full max-w-sm" data-testid="pv-held">
              <div className="flex flex-col items-center gap-2 text-center">
                <OtterAvatar look={partner?.otter} size={84} mood="sleepy" />
                <h2 className="font-display text-2xl leading-tight" role="status">{copy.live.held(name)}</h2>
                <p className="text-ink-2">{copy.live.heldBody}</p>
                <Button block variant="secondary" className="mt-2" onClick={() => void askToLeave()}>{copy.live.leave}</Button>
              </div>
            </Card>
          </div>
        )}
        {over && !drift.shown && <SkipLayer onSkip={drift.skip} />}
        {over && drift.shown && (
          <VolleyResult
            look={look} otters={[me?.otter ?? null, partner?.otter ?? null]} record={record}
            headline={!ended ? copy.result.drifting : together ? rallyHeadline(ended.longest, record, outcome.t === 'done' ? outcome.seed : 0)
              : versusHeadline({ mine: ended.winner === seat, name, score: ended.score, seed: outcome.t === 'done' ? outcome.seed : 0 })}
            big={ended ? (together ? String(ended.longest) : scoreLine(ended.score, seat, ' ')) : together ? String(hud.n) : scoreLine(outcome.t === 'drifted' ? outcome.score : hud.score, seat, ' ')}
            unit={together ? copy.result.returns(ended ? ended.longest : hud.n) : undefined}
            lines={ended
              ? [
                ...(together ? (record || !bestBefore ? [] : [copy.result.best(bestBefore)]) : [copy.result.longest(ended.longest)]),
                ...opened.map((l) => copy.result.looks(l.name)),
                ...(wants ? [copy.result.wants(name)] : []),
              ]
              : [together ? copy.result.drifted : copy.result.unfinished(scoreLine(outcome.t === 'drifted' ? outcome.score : hud.score, seat))]}
            grants={paid?.grants} note={paid?.trouble ? copy.result.unsaved : undefined} buttons={buttons}
          >
            {ended && (
              <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm font-bold" data-testid="pv-levels">
                <span className="flex items-center gap-2">{looks[seat].name}: <FloatChip level={levels[seat]} color={looks[seat].color} /></span>
                <span className="flex items-center gap-2">{name}: <FloatChip level={levels[far]} color={looks[far].color} /></span>
              </div>
            )}
          </VolleyResult>
        )}
      </ArcadeShell>
      <CountdownOverlay session={live} />
      <ReconnectOverlay session={live} onLeave={() => void keepAndLeave()} />
    </>
  );
}
