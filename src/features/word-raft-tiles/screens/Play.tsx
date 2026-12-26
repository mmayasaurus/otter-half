// The board, the rack and everything one turn needs. The same screen for all three modes.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, RefObject } from 'react';
import { BookOpen, CircleHelp, Flag, Layers, ScrollText, Settings as Cog, SkipForward } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { setPresence, usePartner, usePresence } from '@/core/sdk';
import { Menu, Screen, confirmDialog, toast as shellToast } from '@/core/ui';
import { useBothPlayedTally } from '@/kits/word-duo-kit';
import { WordToastHost, useHowTo, useWordToast } from '@/kits/word-play-kit';
import { applyMove, checkStructure, encodeMove, searchMoves, visibleRacks } from '@/kits/word-tiles-kit';
import type { Move, ScoredMove } from '@/kits/word-tiles-kit';
import { ActionRow, WaitingPanel } from '../components/Actions';
import { BoardBase, BoardFrame, DraftLayer, PremiumFx } from '../components/Board';
import { HowTo } from '../components/HowTo';
import { PartnerRack, Rack } from '../components/Rack';
import { ResultCard } from '../components/ResultCard';
import { ScoreBar } from '../components/ScoreBar';
import { Strip } from '../components/Strip';
import { BlankPicker, LeftSheet, LogSheet, NoteSheet, PassSheet, SettingsSheet, SwapSheet } from '../components/sheets';
import { MIN_MOVES, MODULE, TIMING, cellSize } from '../config';
import { copy } from '../data/copy';
import { tileAt } from '../game/draft';
import { cellInfo, finalTurnText, other, playButton, stallText, stripModel, unknownText } from '../game/view';
import type { GameView } from '../game/view';
import { device } from '../hooks/device';
import { usePar } from '../hooks/useBackground';
import type { Par } from '../hooks/useBackground';
import { useDraft } from '../hooks/useDraft';
import type { GameHandle } from '../hooks/useGame';
import { useMoveShow } from '../hooks/useMoveShow';
import { useRaftSettings } from '../hooks/useRaftSettings';
import { useTileDrag } from '../hooks/useTileDrag';
import type { TileWords } from '../platform/lexicon';
import { reportDeepFinds, reportFinished, reportPartnerMove, reportTurn } from '../platform/report';

type SheetName = 'swap' | 'pass' | 'left' | 'log' | 'settings' | 'note';
/** Everything on the screen that is not the board: score bar, strip, rack, actions and the air between them. */
const AROUND = 44 + 32 + 52 + 48 + 14;
const PARTNER_RACK = 28;

function useCell(body: RefObject<HTMLElement | null>, around: number, columns: number): number {
  const fit = (w: number, h: number) => cellSize(w, h - around, columns);
  const [cell, setCell] = useState(() => fit(window.innerWidth, window.innerHeight - 56));
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    const watch = new ResizeObserver(([entry]) => {
      if (entry) setCell(cellSize(entry.contentRect.width, entry.contentRect.height - around, columns));
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [body, around, columns]);
  return cell;
}

export interface PlayProps {
  game: GameHandle;
  view: GameView;
  words: TileWords;
  recapPath: string;
  otherTurn: string | null;
  hasSolo: boolean;
}

export function Play({ game, view, words, recapPath, otherTurn, hasSolo }: PlayProps) {
  const { state, mySeat, myTurn, finished, kind, id } = view;
  const { players, message, clearMessage } = game;
  const nav = useNav();
  const partner = usePartner();
  const presence = usePresence();
  const settings = useRaftSettings();
  const howTo = useHowTo(MODULE);
  const still = useReducedMotion();
  const toast = useWordToast();
  const { markToday } = useBothPlayedTally(MODULE);
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const [info, setInfo] = useState<{ cell: number; text: string } | null>(null);
  const [pulsing, setPulsing] = useState<number | null>(null);
  const [wobble, setWobble] = useState(false);
  const [holding, setHolding] = useState(false);
  const [note, setNote] = useState('');

  const body = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const rackRef = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLSpanElement>(null);
  const bag = useRef<HTMLButtonElement>(null);
  const dragging = useRef(false);
  const showRefs = useMemo(() => ({ bag, root }), []);

  const opponent = players[other(mySeat)];
  const drafts = useDraft(view, words);
  const { draft, rack, verdict, act } = drafts;
  const show = useMoveShow(view, players, showRefs);
  const par = usePar({ on: kind === 'coop' && !finished && view.stored.par === undefined, id, seed: state.seed, lex: words.lex, dragging });
  const cell = useCell(body, AROUND + (kind === 'coop' ? PARTNER_RACK : 0), state.rules.size);
  const names = useMemo(() => [players[0].me ? 'you' : players[0].name, players[1].me ? 'you' : players[1].name] as const, [players]);
  const owners = useMemo(() => [players[0].memberId, players[1].memberId] as const, [players]);

  // ---- timed little things -------------------------------------------------------------------------------------
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const after = useCallback((key: string, ms: number, run: () => void) => {
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(run, ms);
  }, []);
  useEffect(() => {
    const all = timers.current;
    return () => Object.values(all).forEach(clearTimeout);
  }, []);

  // ---- the world around the board ------------------------------------------------------------------------------
  useEffect(() => {
    if (kind === 'solo') return;
    setPresence({ raftTiles: id });
    return () => setPresence({ raftTiles: null });
  }, [kind, id]);
  const hereNow = kind !== 'solo' && presence.online && (presence.state as { raftTiles?: unknown } | null)?.raftTiles === id;
  useEffect(() => {
    if (message === null) return;
    shellToast(message, { tone: 'warn' });
    clearMessage();
  }, [message, clearMessage]);
  useEffect(() => {
    if (finished) void reportFinished(view);
    // once per game that is seen finished
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, id]);
  useEffect(() => {
    if (kind === 'solo') return;
    void device.read<string>('note', id).then((saved) => typeof saved === 'string' && setNote((n) => n || saved));
  }, [kind, id]);
  const keepNote = (text: string) => {
    setNote(text);
    if (text) device.write('note', id, text);
    else device.clear('note', id);
  };

  // ---- playing -------------------------------------------------------------------------------------------------
  const { stored } = view;
  const sending = useRef(false);
  const send = async (move: Move, scored: ScoredMove): Promise<void> => {
    if (sending.current || game.busy) return;
    if (!game.online) {
      shellToast(copy.trouble.offline, { tone: 'neutral' });
      return;
    }
    sending.current = true;
    try {
      const before = { moveAt: view.lastMoveAt, index: state.history.length };
      const next = applyMove(state, scored);
      let mine: Par | null = null;
      if (kind === 'coop' && stored.par === undefined) {
        mine = par.peek();
        if (!mine && next.phase === 'over') {
          setHolding(true);
          mine = await par.finish();
          setHolding(false);
        }
      }
      const ok = await game.play({ code: encodeMove(move), ...(note ? { note } : {}), ...(mine ?? {}) });
      if (!ok) return;
      if (note) keepNote('');
      if (kind !== 'solo') {
        void reportPartnerMove({ kind, id, scored, before, after: next, par: stored.par ?? mine?.par, partnerName: opponent.name, markToday });
      }
      if (move.kind !== 'place') return;
      const [{ best }, found] = await Promise.all([reportTurn(scored), words.core ? reportDeepFinds(scored, words.core) : []]);
      if (found.length > 0) {
        toast.say('deep-find', found.length > 1 ? copy.deepMore(found[0]!.toUpperCase(), found.length - 1) : undefined, { word: found[0] });
      } else if (best) toast.say('nice', copy.newBest(scored.score));
    } finally {
      sending.current = false;
      setHolding(false);
    }
  };
  const sendPlain = (move: Move) => {
    const check = checkStructure(state, move);
    if (check.ok) void send(move, check.scored);
  };
  const play = async (): Promise<void> => {
    if (!verdict?.checked) return;
    const { result } = verdict;
    if (!result.ok) {
      if (result.reason !== 'unknown-word') return;
      setWobble(true);
      after('wobble', TIMING.wobble, () => setWobble(false));
      toast.say('unknown', unknownText(result, partner?.name ?? null), { word: result.word, moduleId: MODULE });
      return;
    }
    const { scored } = result;
    if (settings.confirmPlay && !(await confirmDialog({ title: copy.confirmPlay(scored.words[0]!.word.toUpperCase(), scored.score), confirmLabel: copy.actions.play }))) return;
    await send(scored.move, scored);
  };
  const resign = async () => {
    const { resign: ask } = copy;
    const text = state.history.length < MIN_MOVES ? ask.early() : kind === 'coop' ? ask.coop() : kind === 'solo' ? ask.solo(opponent.name) : ask.versus(opponent.name);
    if (await confirmDialog({ title: text.title, body: text.body, confirmLabel: text.yes, cancelLabel: ask.no, danger: true })) await game.resign();
  };

  // ---- hands on the board --------------------------------------------------------------------------------------
  const live = useRef({ state, draft, names, act, myTurn });
  useEffect(() => {
    live.current = { state, draft, names, act, myTurn };
  });
  const onCell = useCallback(
    (at: number) => {
      const now = live.current;
      const text = tileAt(now.draft, at) ? null : cellInfo(now.state, at, now.names);
      setInfo(text === null ? null : { cell: at, text });
      if (text !== null) after('info', now.state.board[at] ? TIMING.infoTile : TIMING.infoPremium, () => setInfo(null));
      if (!now.state.board[at]) now.act({ type: 'tapCell', cell: at });
    },
    [after],
  );
  const drag = useTileDrag({
    size: state.rules.size, root, board: grid, rack: rackRef, ghost, target, dragging,
    indexAt: (at) => tileAt(draft, at)?.rackIndex,
    isFree: (at) => myTurn && !finished && !state.board[at] && !tileAt(draft, at),
    onDrop: act,
  });
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const { lex } = words;
    const hook = {
      /** Lays out the n-th best play; false when there is none, null before the dictionary is here. */
      arrange: async (n = 0) => {
        if (!lex) return null;
        const move = searchMoves(live.current.state, lex, { limit: n + 1 }).moves[n]?.move;
        if (move) live.current.act({ type: 'load', move });
        return Boolean(move);
      },
    };
    Object.assign(window, { __raftTiles: hook });
    return () => void Object.assign(window, { __raftTiles: undefined });
  }, [words]);

  // ---- what the lines say --------------------------------------------------------------------------------------
  const last = state.history.at(-1) ?? null;
  const button = playButton(verdict, words.longPending);
  const model = stripModel({ finished, myTurn, last, verdict, liveCheck: settings.liveCheck, longLoading: words.longPending });
  const warning = stallText(state, mySeat, opponent.name);
  const finalText = finished ? null : finalTurnText(state, mySeat, opponent.name);
  const hints = copy.hints.idle;
  const hint = !myTurn ? copy.lobby.fresh(players[state.turn]) : kind !== 'coop' || mySeat === 0 ? copy.hints.first : hints[0]!;
  const notice = holding ? { text: copy.build.holding }
    : words.status === 'error' && !finished ? { text: copy.strip.dictFailed, action: { label: copy.strip.dictRetry, onClick: words.retry } }
      : finalText && draft.tiles.length === 0 ? { text: finalText } : null;
  const racks = visibleRacks(state, mySeat);
  const total = verdict && model.kind === 'words' ? `${model.chips.map((c) => `${c.word.toUpperCase()} ${c.score}${c.unknown ? ', unknown' : ''}`).join(', ')}, total ${model.total}` : '';
  const marked = last?.move.kind === 'place' && last.seat !== mySeat ? state.history.length - 1 : null;
  const fxEntry = show.fresh ? state.history[show.fresh.index] ?? null : null;
  const menu = copy.menu;

  return (
    <Screen
      title={view.seriesGame > 1 ? `${view.name} · ${copy.lobby.game(view.seriesGame)}` : view.name}
      back={() => nav.go('/')} padded={false} bodyRef={body} className={still ? 'rt-still' : ''}
      actions={
        <Menu
          label={menu.label}
          items={[
            { label: menu.left, icon: Layers, onSelect: () => setSheet('left') },
            { label: menu.log, icon: ScrollText, onSelect: () => setSheet('log') },
            finished && view.resignedBy === null && { label: copy.result.recap, icon: BookOpen, onSelect: () => nav.go(recapPath) },
            'divider',
            { label: menu.howTo, icon: CircleHelp, onSelect: howTo.show },
            { label: menu.settings, icon: Cog, onSelect: () => setSheet('settings') },
            !finished && 'divider',
            !finished && myTurn && { label: menu.pass, icon: SkipForward, onSelect: () => setSheet('pass') },
            !finished && { label: kind === 'coop' ? menu.putAway : kind === 'solo' ? menu.giveUp : menu.resign, icon: Flag, danger: true, onSelect: () => void resign() },
          ]}
        />
      }
    >
      <div ref={root} className="rt-play" style={{ '--cell': `${cell}px` } as CSSProperties} data-testid="play-area" data-game={id} data-moves={state.history.length} {...drag}>
        <ScoreBar view={view} players={players} thinking={game.thinking} hereNow={hereNow} onBag={() => setSheet('left')} bagRef={bag} />
        <div className="flex flex-1 items-center justify-center">
          <BoardFrame cell={cell}>
            <BoardBase
              state={state} names={names} owners={owners} marked={marked} fresh={show.fresh} pulsing={pulsing}
              showValues={settings.showValues(cell)} premiumLabels={settings.premiumLabels} onCell={onCell} gridRef={grid}
            />
            <PremiumFx key={show.fresh?.index ?? 'calm'} entry={fxEntry} />
            <DraftLayer state={state} draft={draft} names={names} showValues={settings.showValues(cell)} wobble={wobble} gridRef={grid} targetRef={target} />
            {info && <Info {...info} cellPx={cell} size={state.rules.size} />}
            {show.ribbon && <div className="rt-ribbon" aria-hidden="true">{show.ribbon}</div>}
            {show.bubble && <p className="rt-bubble" data-testid="bubble">{show.bubble}</p>}
          </BoardFrame>
        </div>
        <div className="sticky bottom-0 z-10 bg-bg pb-1">
          {kind === 'coop' && racks.theirs && <PartnerRack rack={racks.theirs} name={opponent.name} rules={state.rules} />}
          <WordToastHost />
          <Strip
            model={model} notice={notice} players={players} hint={hint} counting={fxEntry} onResult={() => show.setResult(true)}
            warning={button.score === 0 ? warning : null}
          />
          <div className="mx-auto max-w-[430px] px-2">
            <Rack rack={rack} draft={draft} rules={state.rules} bounce={show.ribbon !== null} onTile={(index) => act({ type: 'tapRack', index })} rackRef={rackRef} />
          </div>
          {!finished && (
            <div className="mx-auto max-w-[430px]">
              {myTurn ? (
                <ActionRow
                  arranged={draft.tiles.length > 0} play={button} busy={game.busy || holding} bagEmpty={state.bagCount === 0} leftHanded={settings.leftHanded}
                  note={kind === 'solo' ? null : { set: note !== '', open: () => setSheet('note') }}
                  onPlay={() => void play()} onShuffle={() => act({ type: 'shuffle', rnd: Math.random })} onRecall={() => act({ type: 'recall' })}
                  onSwap={() => { act({ type: 'recall' }); setSheet('swap'); }} onPass={() => setSheet('pass')}
                />
              ) : (
                <WaitingPanel
                  text={kind === 'solo' ? copy.turn.thinking(opponent.name) : copy.turn.noRush(opponent.name)} links={kind !== 'solo'}
                  otherTurn={otherTurn} hasSolo={hasSolo} onShuffle={() => act({ type: 'shuffle', rnd: Math.random })}
                />
              )}
            </div>
          )}
        </div>
        <div ref={ghost} className="rt-ghost" hidden aria-hidden="true" />
        {finished && show.result && <ResultCard game={game} view={view} onClose={() => show.setResult(false)} recapPath={recapPath} />}
      </div>
      <p className="sr-only" aria-live="polite" data-testid="said">{show.said}</p>
      <p className="sr-only" aria-live="polite">{total}</p>

      <BlankPicker open={drafts.asking} onPick={drafts.answer} />
      <SwapSheet
        open={sheet === 'swap'} onClose={() => setSheet(null)} view={view} rack={rack} warning={warning} busy={game.busy}
        onSwap={(letters) => sendPlain({ kind: 'swap', letters })} onPass={() => setSheet('pass')}
      />
      <PassSheet open={sheet === 'pass'} onClose={() => setSheet(null)} warning={warning} busy={game.busy} onPass={() => { setSheet(null); act({ type: 'recall' }); sendPlain({ kind: 'pass' }); }} />
      <LeftSheet open={sheet === 'left'} onClose={() => setSheet(null)} view={view} players={players} />
      <LogSheet
        open={sheet === 'log'} onClose={() => setSheet(null)} view={view} players={players}
        onPoint={(index) => { setSheet(null); setPulsing(index); after('pulse', TIMING.pulse, () => setPulsing(null)); }}
      />
      <SettingsSheet open={sheet === 'settings'} onClose={() => setSheet(null)} settings={settings} />
      <NoteSheet open={sheet === 'note'} onClose={() => setSheet(null)} note={note} partner={opponent.name} onChange={keepNote} />
      <HowTo open={howTo.open} onClose={howTo.hide} />
    </Screen>
  );
}

/** What a tapped tile or premium is, just above it (below it in the top row). */
function Info({ cell, text, cellPx, size }: { cell: number; text: string; cellPx: number; size: number }) {
  const [row, col] = [Math.floor(cell / size), cell % size];
  const pitch = cellPx + 1;
  const shift = col < 2 ? '-12%' : col > size - 3 ? '-88%' : '-50%';
  return (
    <div className="rt-info" role="status" data-testid="info" style={{ left: (col + 0.5) * pitch + 3, top: row === 0 ? 2 * pitch + 12 : row * pitch, transform: `translate(${shift}, -100%)` }}>
      {text}
    </div>
  );
}
