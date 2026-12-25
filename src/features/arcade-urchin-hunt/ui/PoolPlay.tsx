// Everything between the HUD and the thumb in the pool modes: the otter's line, the board, the toolbar,
// hints and spoken updates. The screens decide what a dip is written to.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { celebrate, sfx, useReducedMotion } from '@/core/fx';
import { OtterAvatar } from '@/core/ui';
import { useMe, usePartner } from '@/core/sdk';
import { useShellOtter } from '@/kits/arcade-kit';
import { OUCH_LINES, TEXT } from '../content/copy';
import { nbrs, rowCol } from '../logic/grid';
import { countsFor, urchinTotal } from '../logic/layout';
import { pickLine } from '../logic/names';
import { chordCells, ouchCount, percentOpen, unmarked, type PoolState, type Who } from '../logic/pool';
import { hintCell } from '../logic/solver';
import { cellCount, type BoardSpec } from '../logic/spec';
import { PoolBoard, type BoardDiff, type BoardHandle, type BoardView } from './PoolBoard';
import { SpeechLine } from './Bits';
import { CarefulTools, HintButton, QuickTools, type TapMode } from './Toolbar';
import { useBoardPeople, type TouchSettings } from './people';

export interface PoolPlayProps {
  /** "Lagoon": starts the board's spoken label. */
  title: string;
  spec: BoardSpec;
  boardKey: string;
  seed: number;
  /** null = nobody has dipped yet. */
  state: PoolState | null;
  last?: { cell: number; who: Who };
  ending?: 'cleared' | 'washed';
  limit: number;
  paused?: boolean;
  /** Look, don't touch. */
  frozen?: boolean;
  touch: TouchSettings;
  hints: boolean;
  /** The quiet line when nothing else is being said. */
  line: ReactNode;
  tint?: ReadonlySet<number> | null;
  onFirst: (cell: number) => void;
  onDip: (cells: number[], tapped: number) => void;
  onKelp: (cell: number, on: boolean) => void;
  onHint?: () => void;
  /** I just dipped on an urchin (for otters outside the kit's HUD). */
  onOuch?: () => void;
  /** Takes the toolbar's place once the pool is over (or read-only). */
  footer?: ReactNode;
}

const HINT_MS = 4000;
const LINE_MS = 3200;

function SleepCard() {
  const me = useMe();
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 text-center" data-testid="uh-asleep">
      <OtterAvatar look={me.otter} size={128} mood="sleepy" />
      <p className="font-display text-xl">Shh. The pool is resting.</p>
      <p className="text-ink-2">The clock rests too.</p>
    </div>
  );
}

export function PoolPlay(p: PoolPlayProps) {
  const { state, spec, touch, ending, limit, last, boardKey } = p;
  const people = useBoardPeople();
  const partner = usePartner();
  const otter = useShellOtter();
  const still = useReducedMotion();
  const board = useRef<BoardHandle>(null);
  const [mode, setMode] = useState<TapMode>('dip');
  const [selected, setSelected] = useState<number | null>(null);
  const [hint, setHint] = useState<{ cell: number; because: number[] } | null>(null);
  const [said, setSaid] = useState<{ text: string; loud: boolean } | null>(null);
  const [live, setLive] = useState('');
  const blank = useMemo(() => new Uint8Array(cellCount(spec)), [spec]);

  const view = useMemo<BoardView>(() => {
    if (!state) return { spec, counts: countsFor(spec, blank), open: blank, kelp: blank, ouch: blank };
    return {
      spec, counts: state.counts, open: state.open, kelp: state.kelp, ouch: state.ouch, openedBy: state.openedBy, last, ending,
      hidden: ending ? state.layout.map((u, c) => (u && !state.ouch[c] ? 1 : 0)) : undefined,
    };
  }, [state, spec, blank, last, ending]);

  const say = useCallback((text: string, loud: boolean, ms: number) => {
    const mine = { text, loud };
    setSaid(mine);
    setTimeout(() => setSaid((now) => (now === mine ? null : now)), ms);
  }, []);
  useEffect(() => {
    if (!hint) return undefined;
    const timer = setTimeout(() => setHint(null), HINT_MS);
    return () => clearTimeout(timer);
  }, [hint]);
  useEffect(() => {
    setSelected(null);
    setHint(null);
    if (!state) setMode('dip');
  }, [boardKey, ending, state === null]); // eslint-disable-line react-hooks/exhaustive-deps -- only the first dip matters, not each one

  // The ending, when it happens in front of us.
  const before = useRef({ boardKey, ending, had: state !== null });
  useEffect(() => {
    const was = before.current;
    before.current = { boardKey, ending, had: state !== null };
    if (!ending || was.ending || !was.had || was.boardKey !== boardKey) return;
    if (ending === 'cleared') {
      celebrate('shells');
      sfx.play('win');
      otter.cheer(2400);
      setLive('All clear.');
    } else {
      sfx.play('splash');
      setLive('The tide came in.');
    }
  }, [boardKey, ending, state, otter]);

  const enabled = !p.paused && !p.frozen && !ending;
  const act = (cell: number, what: TapMode): void => {
    if (!state) {
      if (what === 'dip') p.onFirst(cell);
      return;
    }
    if (state.ouch[cell]) return;
    if (state.open[cell]) {
      if (!state.counts[cell]) return;
      const cells = chordCells(state, cell);
      if (cells.length > 0) {
        board.current?.nod(cell);
        p.onDip(cells, cell);
      } else if (nbrs(spec)[cell]!.some((c) => !state.open[c] && !state.ouch[c] && !state.kelp[c])) {
        board.current?.notYet(cell);
        setLive(TEXT.notYet);
      }
      return;
    }
    if (what === 'kelp') p.onKelp(cell, !state.kelp[cell]);
    else if (state.kelp[cell]) {
      board.current?.wiggle(cell);
      setLive('Lift the kelp first.');
    } else p.onDip([cell], cell);
    setHint(null);
  };
  const tap = (cell: number): void => {
    if (!touch.careful) act(cell, mode);
    else if (state?.open[cell]) {
      setSelected(null);
      act(cell, 'dip');
    } else if (selected === cell) {
      setSelected(null);
      act(cell, 'dip');
    } else if (!state?.ouch[cell]) setSelected(cell);
  };
  const hold = (cell: number): void => {
    if (!state || state.open[cell]) return;
    act(cell, touch.careful || mode === 'dip' ? 'kelp' : 'dip');
  };

  const onDiff = (d: BoardDiff): void => {
    const parts: string[] = [];
    if (d.ouched.length > 0 && state) {
      const left = Math.max(0, limit - ouchCount(state));
      parts.push(`Ouch. ${left} left.`);
      if (d.who === 1) {
        otter.ouch(1400);
        p.onOuch?.();
        say(pickLine(OUCH_LINES, p.seed, d.ouched[0]!), true, LINE_MS);
      }
    }
    if (d.mine.length > 0) parts.push(`Opened ${d.mine.length} ${d.mine.length === 1 ? 'cell' : 'cells'}.`);
    if (d.theirs.length > 0) parts.push(`${partner?.name ?? 'Your partner'} opened ${d.theirs.length} ${d.theirs.length === 1 ? 'cell' : 'cells'}.`);
    if (d.planted.length === 1) {
      const { row, col } = rowCol(spec, d.planted[0]!);
      parts.push(`Kelp planted, row ${row + 1}, column ${col + 1}.`);
    } else if (d.lifted.length > 0 && d.mine.length + d.theirs.length + d.ouched.length === 0) parts.push('Kelp lifted.');
    if (parts.length > 0) setLive(parts.join(' '));
  };

  const ask = (): void => {
    if (!state) return;
    const found = hintCell({ spec, counts: state.counts, open: state.open, shown: state.ouch, total: urchinTotal(state.layout) }, last?.cell ?? 0);
    if (!found) return;
    setHint(found);
    const { row, col } = rowCol(spec, found.cell);
    const text = found.because.length > 0 ? TEXT.hintNumbers : TEXT.hintCount;
    say(text, false, HINT_MS);
    setLive(`${text} Row ${row + 1}, column ${col + 1}.`);
    sfx.play('coin', { volume: 0.4 });
    p.onHint?.();
  };

  const label = state
    ? `${p.title}, ${percentOpen(state)} percent open, ${ouchCount(state)} ${ouchCount(state) === 1 ? 'ouch' : 'ouches'}, ${unmarked(state)} urchins unmarked`
    : `${p.title}, untouched. ${TEXT.firstDip}`;
  const hintButton = p.hints ? <HintButton onClick={ask} disabled={!enabled || !state} /> : undefined;
  const covered = selected !== null && !!state && !state.open[selected] && !state.ouch[selected];

  if (p.paused) return <SleepCard />;
  return (
    <div className="flex h-full flex-col" data-testid="uh-play">
      <SpeechLine text={said?.text ?? p.line} loud={said?.loud} />
      <div className="relative min-h-0 flex-1">
        <PoolBoard
          ref={board} view={view} boardKey={boardKey} people={people} label={label} enabled={enabled}
          holdMs={touch.holdMs} slopPx={touch.slopPx} guides={touch.guides} mode={touch.careful ? undefined : mode}
          onTap={tap} onHold={hold} onDiff={onDiff} selected={touch.careful ? selected : null} hint={hint} tint={p.tint}
        />
      </div>
      <p className="sr-only" aria-live="polite" data-testid="uh-live">{live}</p>
      {p.footer ? (
        <motion.div
          className="flex-none px-3 pb-3 pt-1" initial={{ opacity: 0, y: still ? 0 : 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}
        >
          {p.footer}
        </motion.div>
      ) : touch.careful ? (
        <CarefulTools
          second="Kelp" left={hintButton}
          canDip={enabled && selected !== null && (!state || (covered && !state.kelp[selected]))} canMark={enabled && covered}
          onDip={() => {
            if (selected === null) return;
            setSelected(null);
            act(selected, 'dip');
          }}
          onMark={() => selected !== null && act(selected, 'kelp')}
        />
      ) : <QuickTools mode={mode} onMode={setMode} kelpReady={state !== null} left={hintButton} />}
    </div>
  );
}
