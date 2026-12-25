// Tap a piece, tap a target (spec 4.7). The decision is a pure function; the hook only keeps state.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { haptics } from '@/core/fx';
import type { CellId, Mark } from './types';

export type Why = string | { line: string; pulse?: CellId[] } | null | undefined;

export interface SelectMoveOptions {
  canSelect(c: CellId): boolean;
  targets(from: CellId): { cell: CellId; capture?: boolean }[];
  onMove(from: CellId, to: CellId): void;
  /** Asked when a tap does nothing. `from` is the selected piece, if any. */
  why?(c: CellId, from: CellId | null): Why;
  /** Receives the line; pass the View's `why`. */
  say?(line: string): void;
  /** Default true. False: no selection, no marks. */
  enabled?: boolean;
  /** This piece must continue (mid multi-jump). */
  locked?: CellId | null;
  /** Default true. False hides the dots on empty targets, never capture rings or the selection. */
  hints?: boolean;
}

export interface SelectRules {
  enabled: boolean;
  selected: CellId | null;
  locked: CellId | null;
  isTarget(c: CellId): boolean;
  canSelect(c: CellId): boolean;
}
export type TapResult =
  | { do: 'ask'; from: CellId | null; clearIfSilent: boolean }
  | { do: 'move'; from: CellId }
  | { do: 'clear' }
  | { do: 'select' };

/** What a tap on a cell means. First match wins, row by row as in the spec. */
export function decideTap(c: CellId, r: SelectRules): TapResult {
  if (!r.enabled) return { do: 'ask', from: null, clearIfSilent: false };
  if (r.selected !== null && r.isTarget(c)) return { do: 'move', from: r.selected };
  if (r.locked !== null) return { do: 'ask', from: r.locked, clearIfSilent: false };
  if (c === r.selected) return { do: 'clear' };
  if (r.canSelect(c)) return { do: 'select' };
  return { do: 'ask', from: r.selected, clearIfSilent: true };
}

const PULSE_MS = 900;

export function useSelectMove(o: SelectMoveOptions): {
  selected: CellId | null; marks: Mark[]; onCell(id: CellId): void; onDrag(from: CellId, to: CellId): void; onDragStart(from: CellId): void; clear(): void;
} {
  const enabled = o.enabled ?? true;
  const locked = o.locked ?? null;
  const hints = o.hints ?? true;
  const [stored, setStored] = useState<CellId | null>(null);
  const [pulse, setPulse] = useState<{ cells: CellId[] } | null>(null);
  const selected = !enabled ? null : (locked ?? (stored !== null && o.canSelect(stored) ? stored : null));

  useEffect(() => {
    if (!pulse) return;
    const timer = setTimeout(() => setPulse(null), PULSE_MS);
    return () => clearTimeout(timer);
  }, [pulse]);

  const now = useRef({ o, enabled, locked, selected });
  now.current = { o, enabled, locked, selected };

  /** Returns true when there was something to say. */
  const ask = useCallback((c: CellId, from: CellId | null): boolean => {
    const { o: opts } = now.current;
    const answer = opts.why?.(c, from);
    if (!answer) return false;
    const { line, pulse: cells } = typeof answer === 'string' ? { line: answer, pulse: undefined } : answer;
    opts.say?.(line);
    if (cells?.length) setPulse({ cells: [...cells] });
    return true;
  }, []);

  const onCell = useCallback((c: CellId): void => {
    const s = now.current;
    const aims = s.selected !== null ? s.o.targets(s.selected) : [];
    const result = decideTap(c, { ...s, isTarget: (id) => aims.some((t) => t.cell === id), canSelect: s.o.canSelect });
    switch (result.do) {
      case 'move':
        setStored(null);
        s.o.onMove(result.from, c);
        break;
      case 'clear':
        setStored(null);
        break;
      case 'select':
        setStored(c);
        haptics.tap();
        break;
      case 'ask':
        if (!ask(c, result.from) && result.clearIfSilent) setStored(null);
    }
  }, [ask]);

  const onDrag = useCallback((from: CellId, to: CellId): void => {
    const s = now.current;
    setStored(null);
    if (from === to) return;
    const allowed = s.enabled && (s.locked === null ? s.o.canSelect(from) : s.locked === from);
    if (allowed && s.o.targets(from).some((t) => t.cell === to)) s.o.onMove(from, to);
    else ask(to, from);
  }, [ask]);

  const onDragStart = useCallback((from: CellId): void => {
    const s = now.current;
    if (s.enabled && s.o.canSelect(from)) setStored(from);
  }, []);
  const clear = useCallback(() => setStored(null), []);

  const aims = selected !== null ? o.targets(selected) : [];
  const key = JSON.stringify([selected, aims.map((t) => [t.cell, Boolean(t.capture)]), hints, pulse?.cells ?? []]);
  const marks = useMemo((): Mark[] => {
    const [from, targets, dots, pulses] = JSON.parse(key) as [CellId | null, [CellId, boolean][], boolean, CellId[]];
    return [
      ...(from !== null ? [{ cell: from, kind: 'selected' as const }] : []),
      ...targets.filter(([, capture]) => capture || dots).map(([cell, capture]) => ({ cell, kind: capture ? ('capture' as const) : ('legal' as const) })),
      ...pulses.map((cell) => ({ cell, kind: 'forced' as const })),
    ];
  }, [key]);

  return { selected, marks, onCell, onDrag, onDragStart, clear };
}
