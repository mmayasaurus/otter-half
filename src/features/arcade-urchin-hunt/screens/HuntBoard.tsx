// /hunt/m/:matchId — the match kit's frame around our board: buckets, sonar, private notes, the recap.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { floatText, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { getPref, setPref } from '@/core/prefs';
import { useMe } from '@/core/sdk';
import { MatchShell, aiLook, useMatch, type MatchPlayer, type TurnBanner } from '@/core/match';
import { Button, Card, ListRow, Sheet, Stack, cx, toast } from '@/core/ui';
import { ComfortPicker, useShellOtter } from '@/kits/arcade-kit';
import { HUNT_CLOSE_LINES, HUNT_FOUND_LINES, HUNT_RESULT_LINES, HUNT_SAFE_LINES, HUNT_SAFE_ZERO_LINES, TEXT } from '../content/copy';
import { HUNT_HOW_TO, describeComfort } from '../content/howto';
import { GAME } from '../data/docs';
import { noteChain, settleHunt, useHunts, useNotes, useSonar } from '../data/useHunts';
import { rowCol } from '../logic/grid';
import { HUNT_SPEC, HuntGame, hiddenLeft, huntBoard, huntCells, pingBlock, pingValue, readRecap, recapPhrase, type HuntState } from '../logic/hunt';
import { fillLine, pickLine } from '../logic/names';
import { HUNT_TARGET, RULES_VERSION } from '../logic/spec';
import { UrchinIcon } from '../ui/Bits';
import { HowTo } from '../ui/HowTo';
import { PoolBoard, type BoardDiff, type BoardHandle, type BoardView } from '../ui/PoolBoard';
import { BoardSettings } from '../ui/Settings';
import { CarefulTools, QuickTools, SonarButton, ToolbarFrame, type TapMode } from '../ui/Toolbar';
import { useBoardPeople, useTouch } from '../ui/people';

/** Device memory: the last recap this phone has played, so a reload does not repeat it. */
const RECAP_PREF = 'arcade-urchin-hunt.recap';
/** The recap's sentence stays at least this long before the second splash takes its place. */
const READ_MS = 1500;
const FOUND = 'Found one! Dip again.';
/**
 * The board takes every touch, so nobody can scroll by dragging on it: all twelve rows must fit between the banner and
 * the toolbar. 19.5rem is what those need; a short phone gets smaller cells instead of hidden rows.
 */
const BOARD_W = 'min(100vw, 28rem, max(15rem, (100dvh - 19.5rem) / 1.2))';
const EMPTY = new Uint8Array(HUNT_SPEC.cols * HUNT_SPEC.rows);

function Bucket({ count, color, mirrored }: { count: number; color: string; mirrored: boolean }) {
  return (
    <span className={cx('flex items-center gap-1.5', mirrored && 'flex-row-reverse')} data-testid="uh-bucket" data-count={count}>
      <UrchinIcon size={16} />
      <span className="font-display text-base leading-none text-ink nums">{count}</span>
      <span className="h-1.5 w-14 overflow-hidden rounded-pill bg-surface-2 ring-1 ring-line" aria-hidden="true">
        <span className={cx('block h-full rounded-pill transition-[width] duration-300', mirrored && 'ml-auto')} style={{ width: `${(count / HUNT_TARGET) * 100}%`, background: color }} />
      </span>
      <span className="sr-only">of {HUNT_TARGET} urchins</span>
    </span>
  );
}

export function HuntBoard({ matchId }: { matchId: string }) {
  const nav = useNav();
  const me = useMe();
  const match = useMatch(HuntGame, matchId);
  const { state, mySeat, myTurn, opponent, status, outcome, busy, players, message, clearMessage } = match;
  const bot = opponent.kind === 'ai';
  const people = useBoardPeople(bot);
  const touch = useTouch();
  const still = useReducedMotion();
  const otter = useShellOtter();
  const hunts = useHunts();
  const sonar = useSonar(matchId);
  const notes = useNotes(matchId);
  const board = useRef<BoardHandle>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<TapMode>('dip');
  const [selected, setSelected] = useState<number | null>(null);
  const [placing, setPlacing] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [live, setLive] = useState('');
  const [settings, setSettings] = useState(false);

  const seat = mySeat ?? 0;
  const active = status === 'active';
  const current = state?.rulesVersion === RULES_VERSION;
  const lobby = useCallback(() => nav.go('/hunt', { replace: true }), [nav]);

  // The kit's own words for a lost race or a lost connection become ours, as a toast; nothing was consumed.
  useEffect(() => {
    if (!message || !state) return;
    toast(match.online ? (/older tide/.test(message) ? TEXT.olderHunt : TEXT.moved) : TEXT.noConnection, { tone: 'warn', key: 'uh-hunt-move' });
    clearMessage();
  }, [message, clearMessage, match.online, state]);

  // ---- the second splash and the recap, once each ----
  const token = state ? `${matchId}:${state.passes}` : '';
  const fresh = !!state && active && myTurn && state.passes > 0 && state.recap.seat !== seat;
  const splashed = !!state && state.passes === 1 && state.starter !== seat && state.splash.length > 0;
  const [dry, setDry] = useState(true);
  // Before the recap below: both run when a hunt opens, and the recap has the last word.
  useEffect(() => setSaid(null), [matchId]);
  useEffect(() => {
    if (!state || !fresh) return undefined;
    if (getPref<string>(RECAP_PREF, '') === token) {
      setDry(false);
      return undefined;
    }
    setDry(true);
    const cells = state.recap.dips.map((d) => d.c);
    const phrase = `${opponent.name} ${recapPhrase(state)}.`;
    setSaid(phrase);
    setLive(phrase);
    const timers = [setTimeout(() => {
      setPref(RECAP_PREF, token);
      const ms = board.current?.recap(cells) ?? 0;
      if (!splashed) return;
      timers.push(setTimeout(() => {
        const at = state.splash[0]!;
        board.current?.droplet(at);
        timers.push(setTimeout(() => {
          setDry(false);
          setSaid(TEXT.secondSplash);
          setLive(TEXT.secondSplash);
          sfx.play('splash');
        }, still ? 0 : 420));
      }, Math.max(ms, READ_MS)));
    }, 350)];
    return () => {
      timers.forEach(clearTimeout);
      setDry(false);
    };
    // Once per turn that comes back to me.
  }, [token, fresh]); // eslint-disable-line react-hooks/exhaustive-deps -- the rest is read as it stands when the turn arrives

  const holdBack = splashed && fresh && dry;
  const view = useMemo<BoardView | null>(() => {
    if (!state) return null;
    const cells = huntCells(state);
    const open = cells.map((c) => (c === 1 ? 1 : 0));
    if (holdBack) for (const c of state.splash) open[c] = 0;
    const found = cells.map((c) => (c < 2 ? 0 : c - 2 === seat ? 1 : 2));
    const last = state.recap.dips[state.recap.dips.length - 1];
    return {
      spec: HUNT_SPEC, counts: huntBoard(state).counts, open, found, ouch: EMPTY,
      kelp: notes.marks.map((k, c) => (k && cells[c] === 0 ? 1 : 0)),
      last: last ? { cell: last.c, who: state.recap.seat === seat ? 1 : 2 } : undefined,
    };
  }, [state, seat, notes.marks, holdBack]);

  // ---- turns ----
  const canAct = active && myTurn && !busy && current && mySeat !== null && !holdBack;
  const covered = selected !== null && !!view && !view.open[selected] && !view.found?.[selected];
  useEffect(() => {
    if (!myTurn) {
      setPlacing(false);
      setSelected(null);
    }
  }, [myTurn]);

  const dipAt = async (cell: number): Promise<void> => {
    if (!canAct || !view || view.open[cell] || view.found?.[cell]) return;
    if (view.kelp[cell]) {
      board.current?.wiggle(cell);
      setSaid('Your note is on that one. Lift it to dip.');
      return;
    }
    setSelected(null);
    await match.play({ k: 'dip', c: cell });
  };
  const note = (cell: number): void => {
    // Notes are stored as one map: a mark made before the old ones are here would wipe them.
    if (!active || !view || notes.loading || mySeat === null || view.open[cell] || view.found?.[cell]) return;
    const on = notes.toggle(cell);
    const { row, col } = rowCol(HUNT_SPEC, cell);
    setLive(on ? `Note planted, row ${row + 1}, column ${col + 1}.` : 'Note lifted.');
  };

  const charged = !!state && mySeat !== null && state.pingUsed[seat] && !sonar.loading && sonar.cell === null;
  const spent = !!state && state.pingUsed[seat] && !charged;
  const listen = async (): Promise<void> => {
    if (selected === null || !state) return;
    const cell = selected;
    if (!charged) {
      const ok = await match.play({ k: 'ping' });
      if (!ok) {
        setPlacing(false);
        return;
      }
    }
    sonar.listen(cell);
    setPlacing(false);
    setSelected(null);
    board.current?.sonar(cell);
  };

  const tap = (cell: number): void => {
    if (placing) {
      setSelected(cell);
      haptics.tap();
      return;
    }
    if (!touch.carefulHunt) {
      if (mode === 'kelp') note(cell);
      else void dipAt(cell);
      return;
    }
    if (view?.open[cell] || view?.found?.[cell]) setSelected(null);
    else if (selected === cell) void dipAt(cell);
    else setSelected(cell);
  };
  const hold = (cell: number): void => {
    if (placing) return;
    if (!touch.carefulHunt && mode === 'kelp') void dipAt(cell);
    else note(cell);
  };

  const onDiff = (d: BoardDiff): void => {
    if (!state) return;
    const [a, b] = [state.scores[seat], state.scores[seat === 0 ? 1 : 0]];
    if (d.found.length > 0 && d.who === 1) {
      const run = readRecap(state).found;
      sfx.play('coin', { pitch: 1 + Math.min(run - 1, 8) * 0.09 });
      haptics.success();
      otter.cheer();
      if (frame.current) {
        const box = frame.current.getBoundingClientRect();
        floatText('+1', { x: box.left + box.width * 0.2, y: box.top + 8 });
      }
      setSaid(run >= 3 && run % 3 === 0 ? TEXT.onARoll : pickLine(HUNT_FOUND_LINES, state.seed, `f${state.passes}:${run}`));
      setLive(`Found one. ${a} to ${b}.${state.phase === 'over' ? '' : ' Dip again.'}`);
      void noteChain(me.id, run).catch(() => undefined);
    } else if (d.found.length > 0) setLive(`${opponent.name} found one. ${a} to ${b}.`);
    else if (d.mine.length > 0 && d.who === 1) {
      const n = readRecap(state).opened ?? 0;
      const line = fillLine(pickLine(n === 0 ? HUNT_SAFE_ZERO_LINES : HUNT_SAFE_LINES, state.seed, `s${state.passes}`), { n, partner: opponent.name });
      setSaid(line);
      setLive(line);
    }
  };

  // ---- the end ----
  const winner = match.result?.winner;
  const over = status === 'finished';
  useEffect(() => {
    if (!over || bot || !players || (winner !== 0 && winner !== 1)) return;
    settleHunt(matchId, players[winner].id).catch((error: unknown) => console.warn('urchin hunt: counting a hunt failed', error));
  }, [over, bot, players, winner, matchId]);

  const again = async (): Promise<void> => {
    haptics.tap();
    const id = await hunts.startHunt(bot ? 'bot' : 'partner', opponent.level ?? 'medium');
    if (id) nav.go(`/hunt/m/${id}`, { replace: true });
  };

  const banner = (standard: TurnBanner): TurnBanner | null => {
    if (!state) return null;
    if (active && !current) return { ...standard, tone: 'neutral', title: TEXT.olderHunt, detail: 'It can be read, but not dipped in.' };
    if (active && placing) return { ...standard, tone: 'you', title: 'Where shall we listen?', detail: 'Tap a cell; the ring counts every urchin inside it.' };
    if (active && myTurn) {
      const run = state.recap.seat === seat ? readRecap(state) : { found: 0, opened: null };
      const rolling = run.found > 0 && run.opened === null;
      return { ...standard, tone: 'you', title: rolling ? FOUND : 'Your dip.', detail: said && said !== FOUND ? said : undefined };
    }
    if (active) {
      const mine = state.recap.seat === seat;
      return { ...standard, tone: 'them', title: bot ? `${opponent.name} is hunting.` : mine ? `${opponent.name}’s turn. They’ll get a nudge.` : `${opponent.name} is hunting.`, detail: said ?? undefined };
    }
    if (over && state.phase === 'over' && (winner === 0 || winner === 1) && players) {
      const w = players[winner];
      const l = players[winner === 0 ? 1 : 0];
      const [most, least] = [Math.max(...state.scores), Math.min(...state.scores)];
      // The otter earns no Shells, so the line about them stays out of its hunts.
      const lines = [...HUNT_RESULT_LINES.slice(bot ? 1 : 0), ...(most - least <= 4 ? HUNT_CLOSE_LINES : [])];
      const nameOf = (p: MatchPlayer): string => (p.kind === 'me' ? me.name : p.name);
      return {
        ...standard, tone: outcome === 'win' ? 'good' : 'neutral', title: outcome === 'win' ? 'Your bucket is full!' : 'That was a good hunt.',
        detail: fillLine(pickLine(lines, state.seed, 'end'), { winner: nameOf(w), other: nameOf(l), a: most, b: least }),
      };
    }
    return null;
  };

  const ping = useMemo(() => pingCaption(state, sonar.cell), [state, sonar.cell]);
  const theirsSpent = !!state && !bot && state.pingUsed[seat === 0 ? 1 : 0];
  const percent = view ? Math.round((view.open.reduce((n, o, c) => n + (o || view.found![c] ? 1 : 0), 0) / view.open.length) * 100) : 0;
  const label = state ? `The Hunt, ${percent} percent open, ${state.scores[seat]} to ${state.scores[seat === 0 ? 1 : 0]}, ${hiddenLeft(state)} urchins still hidden` : 'The Hunt';

  const sonarButton = (
    <SonarButton
      label={charged ? 'Sonar charged' : spent ? 'Sonar used' : 'Sonar'} disabled={!active || mySeat === null || !current || spent || (!charged && !canAct)}
      onClick={() => {
        setSelected(null);
        setPlacing(true);
      }}
    />
  );

  return (
    <>
      <MatchShell
        game={HuntGame} match={match} padded={false} onBack={lobby} onLobby={lobby} showRematch={false} banner={banner}
        rules={<HowTo steps={HUNT_HOW_TO} />}
        subtitle={state ? (over ? 'All done' : `${hiddenLeft(state)} urchins still hidden`) : undefined}
        playerDetail={(p) => state && (
          <Bucket count={state.scores[p.seat]} mirrored={p.seat !== seat} color={p.kind === 'ai' ? aiLook(p.level).fur : (p.member?.color ?? 'var(--oh-ink-3)')} />
        )}
        menu={(close) => <ListRow leading="🐾" title="Touch and comfort" onClick={() => { close(); setSettings(true); }} />}
        result={mySeat !== null && <Button block size="lg" loading={hunts.creating} onClick={() => void again()} data-testid="uh-hunt-again">Hunt again</Button>}
      >
        {view && state && (
          <div className="flex w-full flex-1 flex-col" data-testid="uh-hunt" data-starter={state.starter === seat ? 'me' : 'them'} data-passes={state.passes} data-phase={state.phase}>
            <div ref={frame} className="relative mx-auto flex-none" style={{ width: BOARD_W, height: `calc(${BOARD_W} * 1.2 + 8px)` }}>
              <PoolBoard
                ref={board} view={view} boardKey={matchId} people={people} label={label} enabled={active && mySeat !== null && !busy} sounds="hunt"
                holdMs={touch.holdMs} slopPx={touch.slopPx} guides={touch.guides} mode={touch.carefulHunt || placing ? undefined : mode}
                onTap={tap} onHold={hold} onDiff={onDiff} selected={touch.carefulHunt || placing ? selected : null}
                ping={sonar.cell === null ? null : { cell: sonar.cell, value: ping?.total ?? 0 }} footprint={placing ? selected : null}
              />
            </div>
            <p className="sr-only" aria-live="polite" data-testid="uh-live">{live}</p>
            {(ping || theirsSpent) && (
              <p className="px-4 text-center text-sm text-ink-2" data-testid="uh-ping">
                {ping && <span className="font-semibold text-ink">{ping.total} here · {ping.found} found · {ping.total - ping.found} hidden</span>}
                {ping && theirsSpent && <br />}
                {theirsSpent && `${opponent.name}’s sonar is spent.`}
              </p>
            )}
            {active && mySeat !== null && (
              <div className="sticky bottom-0 z-10 mt-auto bg-bg/95 pt-1">
                {placing ? (
                  <ToolbarFrame>
                    <Button variant="secondary" onClick={() => { setPlacing(false); setSelected(null); }}>Cancel</Button>
                    <Button className="flex-1" disabled={selected === null || busy} onClick={() => void listen()} data-testid="uh-listen">Listen here</Button>
                  </ToolbarFrame>
                ) : touch.carefulHunt ? (
                  <CarefulTools
                    second="Note" left={sonarButton} canDip={canAct && covered && !view.kelp[selected!]} canMark={covered}
                    onDip={() => selected !== null && void dipAt(selected)} onMark={() => selected !== null && note(selected)}
                  />
                ) : <QuickTools mode={mode} onMode={setMode} kelpReady left={sonarButton} />}
              </div>
            )}
          </div>
        )}
      </MatchShell>
      <Sheet open={settings} onClose={() => setSettings(false)} title="Touch and comfort" tone="play">
        <Stack gap={3}>
          <ComfortPicker gameId={GAME} describe={describeComfort} />
          <Card variant="flat"><BoardSettings /></Card>
        </Stack>
      </Sheet>
    </>
  );
}

/** What my ping heard, kept current from what everybody can see. */
function pingCaption(state: HuntState | undefined, cell: number | null): { total: number; found: number } | null {
  if (!state || cell === null) return null;
  const cells = huntCells(state);
  return { total: pingValue(HUNT_SPEC, huntBoard(state).layout, cell), found: pingBlock(HUNT_SPEC, cell).filter((c) => cells[c]! >= 2).length };
}
