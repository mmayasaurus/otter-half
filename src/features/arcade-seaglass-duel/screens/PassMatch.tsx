// One passed board, or a practice match: play, watch and finish it (spec 3.3).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useShareLevel } from '@/core/consent';
import { celebrate, haptics, semitones, sfx } from '@/core/fx';
import { MatchShell, useMatch, type MatchDoc, type UseMatch } from '@/core/match';
import { useNav } from '@/core/nav';
import { setPresence, usePresence } from '@/core/sdk';
import { Button, EmptyState, MEMBER_COLORS, Screen } from '@/core/ui';
import { useComfort } from '@/kits/arcade-kit';
import { useCalmEffects } from '@/kits/arcade-board-kit';
import { SgSettingsRows, SwapBoard, deserializeState, serializeState, type Move } from '@/kits/arcade-seaglass-kit';
import {
  GIFTS_MINE, GIFTS_THEIRS, giftLine, lobby, milestoneLine, notice, resign, spoken, strip, suggest,
} from '../content';
import { markDealt, markSeen, seenTurn, tieKnot, useReplays, wasDealt } from '../data';
import { useDevHook } from '../devHook';
import { GAME_ID, GIFT_FROM, HINT_MS, RULES_VERSION } from '../rules/constants';
import { duelHint, otherSeat, ownerOf, type DuelState, type SeatNo } from '../rules/duel';
import { passGame } from '../rules/game';
import { recapComplete } from '../rules/recap';
import { DealCard } from '../ui/DealCard';
import { ResultCard } from '../ui/ResultCard';
import type { StageEvents } from '../ui/stage';
import { TideMeters, type Bump } from '../ui/TideMeters';
import { TurnStrip } from '../ui/TurnStrip';
import { BoardBox } from '../ui/parts';
import { useSharedBoard } from '../ui/useSharedBoard';
import { RulesText } from './Lobby';
import { StartSheet, useBoards } from './StartSheet';
import { statusOf } from './status';
import { ReplaySwitch } from './TideRun';

type PassMatchState = UseMatch<DuelState, Move, Record<string, never>>;
type PassDoc = MatchDoc<DuelState, Move, Record<string, never>>;

const LINE_MS = 4000;
/** Header, otters, banner, meters and strip: what the board shares the screen with. */
const CHROME_PX = 374;
/** The practice otter has no colour of its own; two members may have picked the same one. */
const SPARE_COLORS = ['#9b7be0', '#1e9e94'] as const;

function colorsFor(match: PassMatchState, first: SeatNo): [string, string] {
  const of = (seat: SeatNo): string | undefined => match.players?.[seat].member?.color;
  const mine = of(first) ?? MEMBER_COLORS[0].color;
  const spare = SPARE_COLORS.find((color) => color !== mine) ?? SPARE_COLORS[0];
  const theirs = of(otherSeat(first));
  const other = theirs && theirs !== mine ? theirs : spare;
  return first === 0 ? [mine, other] : [other, mine];
}

// ---------------------------------------------------------------- boards that cannot be shown

type Fit = 'fits' | 'newer' | 'older';
function fitOf(doc: PassDoc | undefined): Fit {
  if (!doc) return 'fits';
  if (doc.state.rules !== RULES_VERSION) return doc.state.rules > RULES_VERSION ? 'newer' : 'older';
  try {
    deserializeState(doc.state.packed);
    return 'fits';
  } catch {
    return 'older';
  }
}

function OldBoard({ fit }: { fit: 'newer' | 'older' }) {
  const nav = useNav();
  const boards = useBoards();
  const [sheet, setSheet] = useState(false);
  const fresh = (): void => {
    if (boards.running) boards.open(boards.running.id);
    else setSheet(true);
  };
  return (
    <Screen title={passGame.name} tone="play">
      <EmptyState
        icon="🌊" title={fit === 'newer' ? notice.newer : notice.older}
        action={(
          <div className="flex flex-col gap-2">
            {fit === 'newer' ? <Button onClick={() => window.location.reload()}>{notice.refresh}</Button> : <Button onClick={fresh}>{notice.fresh}</Button>}
            <Button variant="ghost" onClick={() => nav.go('/', { replace: true })}>{notice.back}</Button>
          </div>
        )}
      />
      <StartSheet open={sheet} onClose={() => setSheet(false)} boards={boards} />
    </Screen>
  );
}

export function PassMatch({ id }: { id: string }) {
  const nav = useNav();
  const match = useMatch(passGame, id);
  const doc = match.match;
  const fit = useMemo(() => fitOf(doc), [doc]);
  if (match.missing) {
    return (
      <Screen title={passGame.name} tone="play">
        <EmptyState
          icon="🌊" title={notice.missing} body={match.online ? notice.missingHint : notice.missingOffline}
          action={<Button onClick={() => nav.go('/', { replace: true })}>{notice.back}</Button>}
        />
      </Screen>
    );
  }
  if (fit !== 'fits') return <OldBoard fit={fit} />;
  if (!doc || !match.players) return <MatchShell game={passGame} match={match}>{null}</MatchShell>;
  return <Table match={match} doc={doc} />;
}

// ---------------------------------------------------------------- the board

function Table({ match, doc }: { match: PassMatchState; doc: PassDoc }) {
  const nav = useNav();
  const calm = useCalmEffects();
  const [comfort] = useComfort(GAME_ID);
  const [replays] = useReplays();
  const boards = useBoards();
  const presence = usePresence();
  const { id, online, players } = match;
  const mySeat = match.mySeat;
  const { state } = doc;
  const viewSeat: SeatNo = mySeat ?? 0;
  const theirSeat = otherSeat(viewSeat);
  const practice = doc.aiLevel !== null;
  const nameOf = useCallback((seat: SeatNo): string => {
    const player = players?.[seat];
    return player?.kind === 'ai' ? 'the otter' : (player?.name ?? 'Your partner');
  }, [players]);
  const opponent = nameOf(theirSeat);
  const colors = useMemo(() => colorsFor(match, viewSeat), [match, viewSeat]);

  // ---- what is said for a moment after a swap
  const [line, setLine] = useState<string | null>(null);
  const [summary, setSummary] = useState('');
  useEffect(() => {
    if (!line) return undefined;
    const timer = setTimeout(() => setLine(null), LINE_MS);
    return () => clearTimeout(timer);
  }, [line]);
  const [bump, setBump] = useState<Bump | null>(null);
  const [cheer, setCheer] = useState(0);
  const [finished, setFinished] = useState(false);
  const board = useRef<HTMLDivElement>(null);

  const events: StageEvents = {
    onGain: ({ seat, gain, before, after }) => {
      setBump((old) => ({ id: (old?.id ?? 0) + 1, gain }));
      const passed = (mark: number): boolean => ([0, 1] as const).some((s) => before[s] < mark && after[s] >= mark);
      if (passed(20) || passed(40)) {
        sfx.tone(523, 0.16, { type: 'sine', volume: 0.25 });
        sfx.tone(523 * semitones(7), 0.24, { type: 'sine', volume: 0.25, delay: 0.14 });
      }
      if (mySeat === null) return;
      if (before[mySeat] < 40 && after[mySeat] >= 40) haptics.medium();
      const gift = gain[seat === mySeat ? theirSeat : mySeat];
      if (gift >= GIFT_FROM) {
        setLine(giftLine(seat === mySeat ? GIFTS_MINE : GIFTS_THEIRS, gift, opponent, Math.random()));
        if (seat !== mySeat) setCheer((n) => n + 1);
        return;
      }
      const mark = milestoneLine(before[mySeat], after[mySeat], true, opponent) ?? milestoneLine(before[theirSeat], after[theirSeat], false, opponent);
      if (mark) setLine(mark);
    },
    onTurnShown: ({ seat, turn, gain, played }) => {
      if (mySeat === null || seat === mySeat) return;
      markSeen(id, turn);
      const words = spoken.turn(opponent, gain[seat], gain[mySeat]);
      setSummary(words);
      if (doc.status !== 'active') return;
      if (!played) setLine(words);
      else {
        sfx.play('notify', { volume: 0.35 });
        haptics.light();
      }
    },
    onFinish: () => {
      setFinished(true);
      const winner = state.over?.winner;
      sfx.play(winner === 'draw' ? 'success' : winner === mySeat ? 'win' : 'splash');
      haptics.success();
      if (!calm) celebrate('shells', { origin: board.current });
    },
    onMismatch: () => console.warn('[tug of tides] the replay ended on another board; showing the stored one'),
  };

  // ---- the first visit
  const [dealing, setDealing] = useState(() => mySeat !== null && doc.status === 'active' && !wasDealt(id));
  const [startSeen] = useState(() => seenTurn(id));
  const { stage, view } = useSharedBoard({
    state, moveCount: doc.moveCount, mySeat, replays, seenTurn: startSeen, held: dealing, events,
  });
  const rested = stage.rested && !dealing;
  const over = doc.status !== 'active';

  // ---- the rope, and where I am
  useEffect(() => { tieKnot(id, doc); }, [id, doc]);
  // Which board I have open is a place, so it follows my "Being here" level like every other place does.
  const [level] = useShareLevel('presence');
  const tellsPlace = level === 'full';
  useEffect(() => {
    if (!tellsPlace) return undefined;
    setPresence({ totMatch: id });
    return () => setPresence({ totMatch: null });
  }, [id, tellsPlace]);
  const here = presence.online && presence.state?.totMatch === id;

  // ---- my swaps
  const mine = mySeat !== null && !over && state.turnSeat === mySeat;
  const canSwap = mine && rested && online && view.phase === 'idle';
  const { play } = match;
  const onMove = useCallback((move: Move) => stage.swap(move, play), [stage, play]);
  const hint = useMemo(
    () => (mine && mySeat !== null && view.phase === 'idle' ? duelHint(view.board, state.colours, mySeat) : null),
    [mine, mySeat, view.phase, view.board, state.colours],
  );
  const { colours } = state;
  const tintFor = useCallback((glass: number) => (ownerOf(colours, glass) === viewSeat ? 'mine' as const : 'theirs' as const), [colours, viewSeat]);
  const tintColors = useMemo(() => ({ mine: colors[viewSeat], theirs: colors[theirSeat] }), [colors, viewSeat, theirSeat]);

  useDevHook({
    hint: () => (mySeat === null || !stage.rested ? null : duelHint(view.board, colours, state.turnSeat)),
    play: (move) => new Promise((resolve) => {
      onMove(move);
      const off = stage.subscribe(() => { if (stage.rested) { off(); resolve(); } });
      if (stage.rested) { off(); resolve(); }
    }),
    packed: () => serializeState(view.board),
    meters: () => [...view.meters],
    rested: () => rested,
  });

  // ---- the frame: while the last swaps still play it must not give the ending away
  const frame = useMemo<PassMatchState>(() => {
    const turn = view.phase === 'watch' && view.watch ? view.watch.seat : match.turn;
    if (over && !rested) {
      return {
        ...match, match: { ...doc, status: 'active' }, status: 'active', turn, myTurn: false, result: null, outcome: null, granted: null,
        // Nobody to wave at: the partner's move is already in.
        opponentSealed: true,
      };
    }
    // A wave is for somebody who is away, and its button would cover the board they are playing on.
    const quiet = here && !practice;
    return turn === match.turn && !quiet ? match : { ...match, turn, opponentSealed: match.opponentSealed || quiet };
  }, [match, doc, over, rested, view.phase, view.watch, here, practice]);

  const loser = doc.result?.reason === 'resign' && (doc.result.winner === 0 || doc.result.winner === 1) ? otherSeat(doc.result.winner) : null;
  const banner = statusOf({
    state, view, rested, mySeat, names: [nameOf(0), nameOf(1)], practice, online, here, over, resignedBy: loser, line,
  });
  const winner = finished && rested ? (state.over?.winner ?? null) : null;
  const played = over && state.over !== null;
  const canReplay = rested && replays && mySeat !== null && recapComplete(state.recap) && state.recap.seat !== mySeat;
  const { current } = view.board.level;
  const waiting = !over && rested && !mine;

  return (
    <MatchShell
      game={passGame} match={frame} padded={false} effects={false} rules={<RulesText />}
      title={practice ? lobby.practice : undefined}
      subtitle={doc.seriesGame > 1 ? `Game ${doc.seriesGame}` : strip.subtitle}
      banner={() => banner}
      resign={doc.moveCount < passGame.minMoves ? undefined : { label: resign.label, title: resign.title, body: resign.body(opponent, practice) }}
      menu={() => (
        <div className="flex flex-col gap-1 px-1 pb-2">
          <SgSettingsRows />
          <ReplaySwitch />
        </div>
      )}
      onLobby={() => nav.go('/', { replace: true })}
      result={rested && over ? (
        <ResultCard
          state={state} mySeat={viewSeat} practice={practice} moved={played}
          knot={finished && state.over && state.over.winner !== 'draw' ? (state.over.winner === mySeat ? 'mine' : 'theirs') : undefined}
        />
      ) : undefined}
    >
      <div className="flex w-full flex-col" data-testid="tot-match" data-phase={view.phase} data-rested={rested}>
        <div className="flex flex-col gap-1 px-4 pb-1">
          <TideMeters
            players={players!} mySeat={viewSeat} nameOf={nameOf} colours={colours} colors={colors} meters={view.meters} bump={bump} calm={calm}
            ended={over && rested} winner={winner} cheer={cheer}
          />
          <TurnStrip
            round={view.round} current={current} currentIn={view.board.currentIn} calm={calm}
            action={view.phase === 'watch' && view.watch?.film ? { kind: 'skip', label: strip.skip, run: () => stage.skip() }
              : canReplay ? { kind: 'replay', label: strip.replay(opponent), run: () => stage.replay() } : null}
          />
        </div>
        <div className="px-1">
          <BoardBox chrome={CHROME_PX}>
            <div ref={board} onPointerDownCapture={() => { if (view.watch?.film) stage.skip(); }}>
              <SwapBoard
                state={view.board} steps={view.steps} stepsKey={view.key} onMove={onMove} onStepsDone={() => stage.stepsDone()} disabled={!canSwap}
                tintFor={tintFor} tintColors={tintColors} hintMove={hint} hintAfterMs={HINT_MS[comfort]}
              />
            </div>
            {dealing && mySeat !== null && (
              <DealCard
                colours={colours} mySeat={mySeat} opponent={opponent} colors={colors} calm={calm}
                onDone={() => { markDealt(id); setDealing(false); }}
              />
            )}
          </BoardBox>
        </div>
        {(waiting || (mine && !online)) && (
          <div className="flex flex-wrap justify-center gap-2 px-4 pb-4 pt-3" data-testid="tot-meanwhile">
            <Button size="sm" variant="secondary" onClick={() => nav.go('/?mode=tide')}>{suggest.tide}</Button>
            {!practice && !mine && online && <Button size="sm" variant="secondary" loading={boards.creating} onClick={() => void boards.practise()}>{suggest.practice}</Button>}
          </div>
        )}
      </div>
      <p className="sr-only" aria-live="polite" data-testid="tot-summary">{summary}</p>
    </MatchShell>
  );
}
