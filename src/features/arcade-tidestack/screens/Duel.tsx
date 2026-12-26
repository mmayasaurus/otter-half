// Swell Duel: two private wells on one seed. The kit keeps the link, the rounds and the series; this screen turns
// clears into swells and swells into water.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from '@/core/fx';
import { GameCanvas, useThemeColors, type Surface } from '@/core/gamekit';
import { useNav } from '@/core/nav';
import { useMe, usePartner, usePresence, type Member } from '@/core/sdk';
import { Button, EmptyState, OtterAvatar, PartnerGate, Screen } from '@/core/ui';
import { drawArcadeOtter, otterColors, otterFrame } from '@/kits/arcade-board-kit';
import {
  ArcadeShell, ChallengeButton, HoldingYourSpot, Hud, LiveLobby, PartnerPane, SeriesScore, formatScore, getVariant, useComfort,
  usePartnerComfort, useVersusLink, type VersusLink,
} from '@/kits/arcade-kit';
import { COPY, DUEL_LINES, SAY, pick } from '../content';
import { simDriver } from '../driver';
import { decidedBy, pictureOf, viewOf, type DuelEvent, type DuelView } from '../duelView';
import { MINI_ROWS, drawMini } from '../render/mini';
import { COLOR_NAMES } from '../render/well';
import { COLS, COMFORT, GAME_ID, RULES_VERSION } from '../rules';
import { ControlRows } from '../settings';
import { createSim, dropSwells, receiveSwell, type SimEvent } from '../sim';
import { HOW_TO_STEPS } from '../sketch';
import { PlaySurface } from '../surface';
import { useExit } from '../useExit';

type Link = VersusLink<DuelEvent, DuelView>;

/** How a finished round looked from here. */
interface RoundScore { seed: number; mine: number; theirs?: number; iSurvived: boolean; solo: boolean }

const VIEW_EVERY_STEPS = 20;
const LINGER_MS = 2600;
const PRESENCE_GRACE_MS = 1500;
const LONG_PAUSE_MS = 60_000;
const PANE_HEIGHT = 156;

export function Duel() {
  const partner = usePartner();
  if (!partner) return <Screen title={COPY.duel.title} tone="play"><PartnerGate partner={null}>{null}</PartnerGate></Screen>;
  return <DuelRoom partner={partner} />;
}

function DuelRoom({ partner }: { partner: Member }) {
  const exit = useExit();
  const link = useVersusLink<DuelEvent, DuelView>({ gameId: GAME_ID, variantId: 'endless', bestOf: 3, rulesVersion: RULES_VERSION });
  const { online } = usePresence();
  const [last, setLast] = useState<RoundScore | null>(null);

  // Their score reaches the side that washed over a moment after its own card is up.
  const stood = useCallback((seed: number, theirs: number) => {
    setLast((now) => (now?.seed === seed ? { ...now, theirs } : now));
  }, []);

  // Being "away" only counts once presence has had a moment to arrive.
  const [alone, setAlone] = useState(false);
  useEffect(() => {
    if (online) {
      setAlone(false);
      return undefined;
    }
    const timer = setTimeout(() => setAlone(true), PRESENCE_GRACE_MS);
    return () => clearTimeout(timer);
  }, [online]);

  // The last round's card stays up for a moment before the series result.
  const [settled, setSettled] = useState(false);
  const ended = link.status === 'ended';
  const soloDone = ended && last?.solo === true;
  useEffect(() => {
    if (!ended || !last) {
      setSettled(false);
      return undefined;
    }
    const timer = setTimeout(() => (soloDone ? exit() : setSettled(true)), LINGER_MS);
    return () => clearTimeout(timer);
  }, [ended, last, soloDone, exit]);

  if (link.status === 'idle' && alone && link.rounds.length === 0) return <Away name={partner.name} />;
  if (link.status === 'idle' || link.status === 'waiting' || (ended && (settled || !last))) return <LiveLobby link={link} onSolo={exit} subtitle={COPY.duel.title} />;
  return <DuelRound link={link} partner={partner} last={last} onRound={setLast} onStood={stood} onQuit={exit} />;
}

function Away({ name }: { name: string }) {
  const nav = useNav();
  const partner = usePartner();
  return (
    <Screen title={COPY.duel.title} tone="play">
      <EmptyState
        icon={<OtterAvatar look={partner?.otter} size={96} mood="sleepy" />} title={COPY.duel.away} body={COPY.duel.awayBody(name)}
        action={(
          <div className="flex w-full flex-col gap-3">
            <Button block onClick={() => nav.go('/play/sprint/echo/partner', { replace: true })}>{COPY.duel.race}</Button>
            <ChallengeButton gameId={GAME_ID} variantId="sprint" rulesVersion={RULES_VERSION} label={COPY.duel.challenge} />
            <Button block variant="ghost" onClick={() => nav.go('/play/endless', { replace: true })}>{COPY.duel.solo}</Button>
          </div>
        )}
      />
    </Screen>
  );
}

// ---------------------------------------------------------------- the partner's mini well

function MiniWell({ view, partner }: { view: DuelView | undefined; partner: Member }) {
  const c = useThemeColors(COLOR_NAMES);
  const pic = useMemo(() => pictureOf(view), [view]);
  const otter = useMemo(() => otterColors(partner), [partner]);
  const render = (ctx: CanvasRenderingContext2D, s: Surface): void => {
    const cell = Math.max(3, Math.min(Math.floor((s.cssWidth - 6) / COLS), Math.floor((s.cssHeight - 6) / MINI_ROWS)));
    const x = Math.floor((s.cssWidth - cell * COLS) / 2);
    const y = Math.floor((s.cssHeight - cell * MINI_ROWS) / 2);
    const now = performance.now();
    drawMini(ctx, x, y, cell, pic, c, partner.color, now);
    drawArcadeOtter(ctx, x + cell * 4, y + cell * (MINI_ROWS - 0.6), Math.max(16, cell * 3), 'float', otter, { frame: otterFrame(now) });
  };
  return <GameCanvas fit="none" render={render} label={`${partner.name}: ${formatScore(getVariant(GAME_ID, 'endless').score, pic.score)}. ${COPY.tide(pic.tide)}.`} />;
}

// ---------------------------------------------------------------- one round after another

function DuelRound({ link, partner, last, onRound, onStood, onQuit }: {
  link: Link; partner: Member; last: RoundScore | null; onRound: (r: RoundScore) => void;
  onStood: (seed: number, score: number) => void; onQuit: () => void;
}) {
  const nav = useNav();
  const me = useMe();
  const [level] = useComfort(GAME_ID);
  const theirLevel = usePartnerComfort(GAME_ID);
  const { seed, status, startAt } = link;
  const solo = link.solo === true;
  const linkRef = useRef(link);
  linkRef.current = link;

  // A new seed is a new round. The comfort level is the one the round starts with.
  const levelNow = useRef(level);
  levelNow.current = level;
  const sim = useMemo(() => createSim({ mode: 'duel', seed, comfort: levelNow.current }), [seed]);
  const driver = useMemo(() => simDriver(sim, { rail: true }), [sim]);
  const otters = useMemo(() => [otterColors(me)], [me]);

  const [paused, setPaused] = useState(false);
  const [theyPaused, setTheyPaused] = useState(false);
  const [overSeed, setOverSeed] = useState<number | null>(null);
  const over = overSeed === seed;
  const [score, setScore] = useState(0);
  const [say, setSay] = useState('');
  const shownScore = useRef(0);
  useEffect(() => {
    shownScore.current = 0;
    setScore(0);
  }, [seed]);
  // Every shared start wipes their pause, so a phone that vanished while paused cannot hold the round.
  useEffect(() => setTheyPaused(false), [seed, startAt]);
  // Carrying on alone: nothing more rolls in, and nothing goes out.
  useEffect(() => {
    if (solo) dropSwells(sim);
  }, [solo, sim]);

  // ---- ending
  const ending = useRef<number | null>(null);
  const finish = useCallback((survived: boolean, theirs?: number) => {
    if (ending.current === seed) return;
    ending.current = seed;
    const now = linkRef.current;
    now.send({ k: survived ? 'stood' : 'washed', score: sim.score });
    now.finishRound({ score: sim.score, survived });
    setOverSeed(seed);
    onRound({ seed, mine: sim.score, theirs, iSurvived: survived, solo: now.solo === true });
  }, [seed, sim, onRound]);

  const { onEvent } = link;
  useEffect(() => onEvent((e) => {
    if (e.k === 'swell') {
      if (ending.current === seed || linkRef.current.solo) return;
      receiveSwell(sim, e.rows);
      sfx.tone(130, 0.3, { type: 'sine', volume: 0.5 });
      setSay(SAY.incoming(e.rows));
    } else if (e.k === 'washed') {
      if (ending.current === seed) {
        onStood(seed, e.score); // the two splashes crossed: the kit compares scores
        return;
      }
      sfx.play('success', { volume: 0.7 });
      finish(true, e.score);
    } else if (e.k === 'stood') onStood(seed, e.score);
    else if (e.k === 'pause') setTheyPaused(e.on);
  }), [onEvent, sim, seed, finish, onStood]);
  // The durable result says the same as the message, should the message never arrive.
  const washedFirst = link.partnerResult?.survived === false;
  useEffect(() => {
    if (washedFirst && status === 'playing') finish(true, linkRef.current.partnerResult?.score);
  }, [washedFirst, status, finish]);

  // ---- stepping
  const sinceView = useRef(0);
  const onEvents = useCallback((events: readonly SimEvent[]) => {
    for (const e of events) {
      if (e.t === 'over') finish(false);
      if (e.t === 'lock' || e.t === 'tide' || e.t === 'spawn') sinceView.current = VIEW_EVERY_STEPS;
    }
  }, [finish]);
  const onStep = useCallback(() => {
    if (linkRef.current.solo) sim.outbox = 0;
    else if (sim.outbox > 0) {
      linkRef.current.send({ k: 'swell', rows: Math.min(8, sim.outbox) });
      sim.outbox = 0;
    }
    sinceView.current += 1;
    if (sinceView.current >= VIEW_EVERY_STEPS) {
      sinceView.current = 0;
      linkRef.current.publishView(viewOf(sim));
    }
    if (shownScore.current !== sim.score) {
      shownScore.current = sim.score;
      setScore(sim.score);
    }
  }, [sim]);

  const pausedNow = useRef(false);
  const pause = (on: boolean): void => {
    pausedNow.current = on;
    setPaused(on);
    if (status === 'playing' && !solo) link.send({ k: 'pause', on });
  };
  // The new start wiped my pause over there. If my sheet is still open, say so again.
  useEffect(() => {
    if (status === 'playing' && pausedNow.current && !linkRef.current.solo) linkRef.current.send({ k: 'pause', on: true });
  }, [status, startAt]);

  // ---- a long pause on the other side
  const [patience, setPatience] = useState(0);
  const [longPause, setLongPause] = useState(false);
  useEffect(() => {
    setLongPause(false);
    if (!theyPaused) return undefined;
    const timer = setTimeout(() => setLongPause(true), LONG_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [theyPaused, patience]);

  const spec = getVariant(GAME_ID, 'endless').score;
  const theirs = link.partnerView;
  const held = theyPaused && !link.solo && status === 'playing' && !over;
  const between = status === 'countdown' && !!last && last.seed !== seed && link.rounds.length > 0;
  const card = (over || between) && last ? (
    <RoundCard link={link} last={last} me={me} partner={partner} waiting={!between && status === 'playing' && !link.solo} next={between} />
  ) : undefined;

  return (
    <ArcadeShell
      gameId={GAME_ID} paused={paused} onPausedChange={pause} onQuit={onQuit} howTo={HOW_TO_STEPS} settings={<ControlRows />}
      wakeLock link={link}
      hud={(
        <Hud
          score={score} spec={spec}
          objective={link.solo ? undefined : <SeriesScore rounds={link.rounds} me={me} partner={partner} />}
        />
      )}
    >
      <PlaySurface
        driver={driver} running={status === 'playing' && !paused && !held && !over} covered={(paused && status === 'playing' && !over) || held}
        cover={held ? <><p className="font-display text-2xl">{COPY.duel.theyPaused(partner.name)}</p><p>{COPY.duel.waitPaused}</p></> : undefined}
        previews={COMFORT[sim.comfort].previews} gauge rail otters={otters} dimmed={over} say={say}
        paneHeight={link.solo ? 0 : PANE_HEIGHT}
        pane={link.solo ? undefined : (
          <div className="h-full [&>div]:h-full">
            <PartnerPane status={status}>
              {/* On its own line: beside the kit's dot and icon a narrow column has no room for a number. */}
              <div className="flex h-full flex-col">
                <p className="nums text-center text-sm font-extrabold leading-tight" aria-hidden="true" data-testid="ts-their-score">
                  {formatScore(spec, pictureOf(theirs).score, { compact: true })}
                </p>
                <div className="min-h-0 flex-1"><MiniWell view={theirs} partner={partner} /></div>
              </div>
            </PartnerPane>
          </div>
        )}
        onEvents={onEvents} onStep={onStep}
        overlay={!card && status === 'countdown' ? (
          <p className="rounded-card bg-surface p-3 text-sm font-bold shadow-card">
            {me.name}: {COPY.comfort[level]}<br />{partner.name}: {COPY.comfort[theirLevel]}
          </p>
        ) : undefined}
      />
      {/* Above the shell's count, which runs in the middle while this is being read. */}
      {card && <div className="pointer-events-none absolute inset-x-0 top-[9%] z-40 mx-auto w-full max-w-xs px-4 text-center">{card}</div>}
      {held && longPause && (
        <HoldingYourSpot
          status="partner-away" graceMs={0} onKeepWaiting={() => setPatience((n) => n + 1)}
          onContinueSolo={() => {
            link.leave();
            nav.go('/play/endless', { replace: true });
          }}
          onSaveForLater={() => {
            link.leave();
            onQuit();
          }}
        />
      )}
    </ArcadeShell>
  );
}

function RoundCard({ link, last, me, partner, waiting, next }: {
  link: Link; last: RoundScore; me: Member; partner: Member; waiting: boolean; next: boolean;
}) {
  const spec = getVariant(GAME_ID, 'endless').score;
  const winner = [...link.rounds].reverse().find((r) => !r.void)?.winner;
  const theirs = last.theirs ?? link.partnerResult?.score;
  let line: string;
  if (last.solo) line = formatScore(spec, last.mine);
  else if (waiting || !winner) line = COPY.duel.waiting(partner.name);
  else {
    const names = winner === me.id ? [me.name, partner.name] : [partner.name, me.name];
    line = pick(DUEL_LINES[decidedBy(winner, !last.iSurvived && winner === me.id)], last.seed, 'duel')(names[0], names[1]);
  }
  return (
    <div className="flex w-full flex-col gap-2 rounded-card bg-surface p-4 shadow-pop" data-testid="ts-round" role="status">
      <p className="text-balance font-display text-lg">{line}</p>
      {!last.solo && (
        <p className="flex justify-center gap-4 text-sm font-bold nums">
          <span>{me.name} {formatScore(spec, last.mine)}</span>
          {theirs !== undefined && <span>{partner.name} {formatScore(spec, theirs)}</span>}
        </p>
      )}
      {next && <p className="text-sm text-ink-2">{COPY.duel.nextSoon}</p>}
      {link.status === 'ended' && !last.solo && <p className="text-sm text-ink-2">{COPY.duel.same}</p>}
    </div>
  );
}
