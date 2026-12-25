// One table for every way to play: the board, its tools, the comfort help, the reveal and what comes after it.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { motion } from 'motion/react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { useMySetting } from '@/core/services';
import { OtterAvatar, Switch, cx, toast } from '@/core/ui';
import { useShellOtter, type ComfortLevel } from '@/kits/arcade-kit';
import { playChainPop, useCalmEffects } from '@/kits/arcade-board-kit';
import { COPY, DOZE_LINES, pick } from '../content/copy';
import type { Live } from '../data/live';
import { SETTING, type Puzzle } from '../data/model';
import { usePeople } from '../data/store';
import { clueOf, clueText, clueTotal, colLetter, countTraced, lineOf, runsOf, sameRuns, type Axis } from '../logic/clues';
import { CHECK_SHOW_MS, DOZE_MS, SNIFF_SHOW_MS } from '../logic/constants';
import type { ShowAxis } from '../logic/layout';
import { slipsOf, sniff } from '../logic/marks';
import { strokeTarget, withChanges, type Tool } from '../logic/play';
import type { Picture } from '../render/palette';
import type { Grid } from './grids';
import { CursorPad, LineReader, ToolBar } from './Tools';
import { PingSheet } from './PingSheet';
import { SketchBoard } from './SketchBoard';

export interface SharedTable { owners: Uint8Array; seats: readonly [string, string]; showPaws: boolean; live: Live; partnerColor: string }

export interface SketchTableProps {
  puzzle: Puzzle;
  grid: Grid;
  showAxis?: ShowAxis;
  comfort: ComfortLevel;
  paused: boolean;
  /** The whole picture is there. */
  solved: boolean;
  /** Opened already solved: show the picture, skip the wave. */
  still: boolean;
  /** What it looks like in colour. */
  picture: Picture;
  shared?: SharedTable;
  banner?: ReactNode;
  /** Title, words and buttons, shown once the wave has passed. */
  outro: ReactNode;
}

const NONE: ReadonlySet<number> = new Set();
const AXES: Readonly<Record<ShowAxis, readonly Axis[]>> = { both: ['row', 'col'], rows: ['row'], cols: ['col'] };

export function SketchTable({ puzzle, grid, showAxis = 'both', comfort, paused, solved, still, picture, shared, banner, outro }: SketchTableProps) {
  const { size, clues, mask, givens } = puzzle;
  const { me, partner, partnerName } = usePeople();
  const calm = useCalmEffects();
  const otter = useShellOtter();
  const [reader] = useMySetting<boolean>(SETTING.lineReader, true);
  const [padOn] = useMySetting<boolean>(SETTING.cursorPad, false);
  const [mirror] = useMySetting<boolean>(SETTING.mirrorBar, false);
  const [hintSeen, setHintSeen] = useMySetting<boolean>(SETTING.slipHintSeen, false);
  const locked = useMemo(() => new Set(givens.map((g) => g.i)), [givens]);
  const axes = AXES[showAxis];

  const [tool, setTool] = useState<Tool>('trace');
  const [grain, setGrain] = useState<number | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [spoken, setSpoken] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<{ axis: Axis; index: number } | null>(null);
  const [checking, setChecking] = useState<ReadonlySet<number>>(NONE);
  const [sweep, setSweep] = useState(0);
  const [pinging, setPinging] = useState<{ axis: Axis; index: number } | null>(null);
  const [revealed, setRevealed] = useState(still);
  const timers = useRef<{ glow?: ReturnType<typeof setTimeout>; check?: ReturnType<typeof setTimeout> }>({});
  useEffect(() => {
    const t = timers.current;
    return () => { clearTimeout(t.glow); clearTimeout(t.check); };
  }, []);
  const cells = grid.cells;

  // A board can be reopened by a partner's late strokes: then the picture goes back under the sand.
  useEffect(() => { if (!solved) setRevealed(false); }, [solved]);
  useEffect(() => { if (padOn) setCursor((c) => c ?? 0); else setCursor(null); }, [padOn]);

  const slips = useMemo(() => (comfort === 'calm' && !solved ? new Set(slipsOf(cells, mask)) : checking), [comfort, solved, cells, mask, checking]);

  const glow = useCallback((line: { axis: Axis; index: number } | null, words: string | null, ms: number) => {
    clearTimeout(timers.current.glow);
    setHighlight(line);
    setMessage(words);
    timers.current.glow = setTimeout(() => { setHighlight(null); setMessage(null); }, ms);
  }, []);

  // ---------------------------------------------------------------- a stroke lands
  const lastStroke = useRef(performance.now());
  const [dozing, setDozing] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setDozing(!solved && !paused && performance.now() - lastStroke.current > DOZE_MS), 5000);
    return () => clearInterval(timer);
  }, [solved, paused]);
  const linesDone = useRef(0);
  const stroke = useCallback((s: Parameters<Grid['commit']>[0]) => {
    lastStroke.current = performance.now();
    setDozing(false);
    setMessage(null);
    const old = grid.read();
    const changes = grid.commit(s);
    if (!changes.length) return;
    const next = withChanges(old, changes);
    const isDone = (g: Uint8Array, axis: Axis, i: number): boolean => sameRuns(runsOf(lineOf(g, size, axis, i)), clueOf(clues, axis, i));
    let big = false;
    let fresh = 0;
    for (const axis of axes) {
      for (let i = 0; i < size; i++) {
        const clue = clueOf(clues, axis, i);
        if (!clue.length || !isDone(next, axis, i) || isDone(old, axis, i)) continue;
        fresh++;
        if (clue.reduce((a, b) => a + b, 0) >= 5) big = true;
      }
    }
    if (fresh) {
      linesDone.current += fresh;
      playChainPop(linesDone.current);
      if (big) otter.cheer();
    }
    if (comfort !== 'calm') return;
    const wrong = new Set(slipsOf(old, mask));
    if (slipsOf(next, mask).some((i) => !wrong.has(i))) {
      sfx.play('error', { volume: 0.4 });
      otter.ouch();
      if (!hintSeen) {
        toast(COPY.slipHint, { icon: '💧', key: 'ss-slip' });
        void setHintSeen(true);
      }
    }
  }, [grid, size, clues, axes, mask, comfort, otter, hintSeen, setHintSeen]);

  // ---------------------------------------------------------------- Sniff and Tide check
  const sniffed = useRef<{ cells: Uint8Array; key: string } | null>(null);
  const ask = (): void => {
    if (comfort === 'rolling') {
      const found = new Set(slipsOf(cells, mask));
      setSweep((n) => n + 1);
      sfx.play('splash', { volume: 0.5 });
      if (!found.size) return void toast(COPY.checkClean, { icon: '🌊', key: 'ss-check' });
      clearTimeout(timers.current.check);
      setChecking(found);
      timers.current.check = setTimeout(() => setChecking(NONE), CHECK_SHOW_MS);
      return;
    }
    haptics.light();
    otter.cheer(1200);
    if (slipsOf(cells, mask).length) return glow(null, COPY.sniffSlips, SNIFF_SHOW_MS);
    const scent = sniff(cells, clues, axes);
    if (!scent) return glow(null, COPY.sniffNothing(showAxis === 'cols' ? 'columns' : 'rows', partnerName), SNIFF_SHOW_MS);
    const key = `${scent.axis}${scent.index}`;
    const again = sniffed.current?.cells === cells && sniffed.current.key === key;
    sniffed.current = { cells, key };
    glow(scent, again ? COPY.sniffCount(scent.axis, scent.index, scent.count) : COPY.sniffLine(scent.axis, scent.index), SNIFF_SHOW_MS);
  };
  useEffect(() => { if (comfort !== 'rolling') setChecking(NONE); }, [comfort]);

  // ---------------------------------------------------------------- cursor pad and keyboard
  const describe = (i: number, state = cells[i]!): string => {
    const row = Math.floor(i / size);
    const col = i % size;
    const words = ['empty', 'traced', 'pebbled'][state];
    return `Row ${row + 1}, column ${colLetter(col)}, ${words}.${showAxis === 'cols' ? '' : ` Row clue ${clueText(clueOf(clues, 'row', row))}.`}${showAxis === 'rows' ? '' : ` Column clue ${clueText(clueOf(clues, 'col', col))}.`}`;
  };
  const step = (dCol: number, dRow: number): void => {
    const at = cursor ?? grain ?? 0;
    const col = Math.min(size - 1, Math.max(0, (at % size) + dCol));
    const row = Math.min(size - 1, Math.max(0, Math.floor(at / size) + dRow));
    const next = cursor === null ? at : row * size + col;
    setCursor(next);
    setGrain(next);
    setMessage(null);
    setSpoken(describe(next));
    shared?.live.show(next, [], 0);
  };
  const apply = (which: Tool): void => {
    if (solved || paused) return;
    const i = cursor ?? grain ?? 0;
    setCursor(i);
    setGrain(i);
    if (locked.has(i)) return setSpoken(`${describe(i)} Already given.`);
    const from = grid.read()[i] as 0 | 1 | 2;
    const to = strokeTarget(which, from);
    sfx.play(to === 1 ? 'slide' : to === 2 ? 'place' : 'tap', { volume: 0.5 });
    stroke({ cells: [i], from, to });
    setSpoken(describe(i, to));
  };
  const undo = (): void => { if (grid.undo()) sfx.play('tap', { volume: 0.6 }); };
  const redo = (): void => { if (grid.redo()) sfx.play('tap', { volume: 0.6 }); };
  const onKeyDown = (e: KeyboardEvent): void => {
    if (solved || paused || e.target instanceof HTMLButtonElement) return;
    const move: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    const key = e.key.toLowerCase();
    if (move[e.key]) step(...move[e.key]!);
    else if (key === ' ') apply('trace');
    else if (key === 'x') apply('pebble');
    else if (key === 'z') (e.shiftKey ? redo : undo)();
    else return;
    e.preventDefault();
  };

  // ---------------------------------------------------------------- reveal
  const reveal = !solved ? 'none' : still ? 'still' : 'play';
  const total = useMemo(() => clueTotal(clues), [clues]);
  const traced = countTraced(cells);
  const peek = usePartnerPeek(shared?.live.partnerHere ?? false);

  useDevSeam({ grid, mask, size, stroke, solved, traced, total });

  return (
    <div
      className={cx('flex h-full flex-col outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-tone', solved && 'touch-pan-y overflow-y-auto overscroll-contain')}
      tabIndex={0} role="group" onKeyDown={onKeyDown} data-testid="ss-table" data-solved={solved}
      aria-label={`Picture logic grid, ${size} by ${size}, ${traced} of ${total} grains traced`}
    >
      {!solved && banner}
      {peek && partner && !solved && (
        <motion.div
          className="pointer-events-none absolute right-8 top-0 z-10" aria-hidden="true"
          initial={{ y: calm ? 0 : -48, opacity: 0 }} animate={{ y: calm ? 0 : [-48, -4, -4, -48], opacity: [0, 1, 1, 0] }} transition={{ duration: 1.6 }}
        >
          <OtterAvatar look={partner.otter} size={48} mood="happy" />
        </motion.div>
      )}
      <SketchBoard
        size={size} clues={clues} showAxis={showAxis} cells={cells} locked={locked} slips={slips} flagLines={comfort !== 'choppy'} tool={tool}
        owners={shared?.showPaws ? shared.owners : undefined} seats={shared?.seats} disabled={solved || paused || padOn}
        ghost={shared?.live.ghost} ghostColor={shared?.partnerColor} pings={shared?.live.pings} labels={!!shared} highlight={highlight} cursor={cursor}
        picture={picture} reveal={reveal} onStroke={stroke} onLive={shared?.live.show} onTouch={(i) => { setGrain(i); setMessage(null); if (!padOn) setCursor(null); }}
        onHeaderTap={(axis, index) => {
          const theirs = showAxis === (axis === 'row' ? 'cols' : 'rows');
          if (!theirs) glow({ axis, index }, `${axis === 'row' ? `Row ${index + 1}` : `Column ${colLetter(index)}`} · ${clueText(clueOf(clues, axis, index))}`, 4000);
          if (shared) setPinging({ axis, index });
        }}
        onRevealed={() => {
          setRevealed(true);
          sfx.play('success');
          haptics.success();
          otter.cheer(2500);
          celebrate('shells', { count: 26 });
        }}
      />
      {sweep > 0 && !calm && !solved && (
        <motion.div
          key={sweep} aria-hidden="true" className="pointer-events-none absolute inset-y-0 z-10 w-3 rounded-pill bg-cove opacity-50"
          initial={{ left: '-4%' }} animate={{ left: '104%' }} transition={{ duration: 0.7, ease: 'easeInOut' }}
        />
      )}
      {solved ? (
        <div className="flex min-h-48 flex-1 flex-col px-4 pb-4 pt-3">
          {revealed && (
            <motion.div
              className="flex flex-1 flex-col" data-testid="ss-outro"
              initial={still ? false : { opacity: 0, y: calm ? 0 : 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: calm ? 0.2 : 0.4 }}
            >
              {outro}
            </motion.div>
          )}
        </div>
      ) : (
        <>
          {dozing && !message ? (
            <p className="flex min-h-9 items-center justify-center gap-2 text-ink-2">
              <OtterAvatar look={me.otter} size={28} mood="sleepy" />{pick(DOZE_LINES, String(traced))}
            </p>
          ) : (reader || message) && <LineReader clues={clues} grain={grain} showAxis={showAxis} partnerName={partnerName} message={message} />}
          <ToolBar
            tool={tool} onTool={setTool} canUndo={grid.canUndo} canRedo={grid.canRedo} onUndo={undo} onRedo={redo} comfort={comfort} onAsk={ask}
            mirror={mirror} disabled={paused} pad={padOn ? <CursorPad onMove={step} onApply={apply} mirror={mirror} /> : null}
          />
        </>
      )}
      <p className="sr-only" aria-live="polite">{spoken}</p>
      {shared && <PingSheet line={pinging} live={shared.live} partnerName={partnerName} onClose={() => setPinging(null)} />}
    </div>
  );
}

/** True for a moment when my partner opens this board. */
function usePartnerPeek(here: boolean): boolean {
  const [peek, setPeek] = useState(false);
  useEffect(() => {
    if (!here) return undefined;
    setPeek(true);
    const timer = setTimeout(() => setPeek(false), 1700);
    return () => clearTimeout(timer);
  }, [here]);
  return peek;
}

/** The pause sheet's rows for every board. */
export function BoardSettings({ children }: { children?: ReactNode }) {
  const [auto, setAuto] = useMySetting<boolean>(SETTING.autoPebble, true);
  const [reader, setReader] = useMySetting<boolean>(SETTING.lineReader, true);
  const [pad, setPad] = useMySetting<boolean>(SETTING.cursorPad, false);
  const [mirror, setMirror] = useMySetting<boolean>(SETTING.mirrorBar, false);
  return (
    <div className="flex flex-col gap-1">
      <Switch label="Auto-pebble" description="Fills the rest of a finished line" value={auto} onChange={(v) => void setAuto(v)} />
      <Switch label="Line reader" description="Large clues for the line you touch" value={reader} onChange={(v) => void setReader(v)} />
      <Switch label="Cursor pad" description="Buttons instead of dragging" value={pad} onChange={(v) => void setPad(v)} />
      <Switch label="Mirror the tool bar" value={mirror} onChange={(v) => void setMirror(v)} />
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- the test seam (development only)

export interface SandSeam {
  fill?: (opts?: { leave?: number }) => Promise<void>;
  peek?: () => { solved: boolean; traced: number; total: number };
  draw?: (art: string[]) => void;
}
declare global { interface Window { __ss?: SandSeam } }

function useDevSeam(now: {
  grid: Grid; mask: Uint8Array; size: number; stroke: (s: Parameters<Grid['commit']>[0]) => void; solved: boolean; traced: number; total: number;
}): void {
  const ref = useRef(now);
  useEffect(() => { ref.current = now; });
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    const seam: SandSeam = {
      peek: () => ({ solved: ref.current.solved, traced: ref.current.traced, total: ref.current.total }),
      fill: async ({ leave = 0 } = {}) => {
        const { mask, size } = ref.current;
        const wanted = [...mask.keys()].filter((i) => mask[i]);
        const todo = new Set(wanted.slice(0, wanted.length - leave));
        for (let row = 0; row < size; row++) {
          for (let col = 0; col < size; col++) {
            const run: number[] = [];
            const { grid, stroke } = ref.current;
            const cells = grid.read();
            while (col < size && todo.has(row * size + col) && cells[row * size + col] === 0) run.push(row * size + col++);
            if (!run.length) continue;
            stroke({ cells: run, from: 0, to: 1 });
            await new Promise((r) => setTimeout(r, 16));
          }
        }
      },
    };
    window.__ss = seam;
    return () => { if (window.__ss === seam) delete window.__ss; };
  }, []);
}
