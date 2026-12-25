// Where a stroke goes: into my private work, or into the grid the two of us share.
import { useCallback, useMemo, useRef, useState } from 'react';
import { db } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { C, SETTING, boardDone, type BoardDoc, type Puzzle } from '../data/model';
import { writeCells } from '../data/store';
import type { Axis } from '../logic/clues';
import {
  commitStroke, emptyHistory, redoChanges, remember, stepBack, stepForward, undoChanges, withChanges, type Change, type History, type Stroke,
} from '../logic/play';
import { codeChanges, redoPatch, strokePatch, toGrid, undoPatch, type CodedChange, type Seat } from '../logic/shared';

export interface Grid {
  cells: Uint8Array;
  /** The grid this instant, even between two renders. */
  read: () => Uint8Array;
  commit: (stroke: Stroke) => Change[];
  undo: () => boolean;
  redo: () => boolean;
  canUndo: boolean;
  canRedo: boolean;
}

/** History that several strokes in one tick can build on. */
function useHistory<T>() {
  const ref = useRef<History<T>>(emptyHistory<T>());
  const [history, setHistory] = useState(ref.current);
  const set = useCallback((next: History<T>) => { ref.current = next; setHistory(next); }, []);
  return { ref, set, canUndo: history.done.length > 0, canRedo: history.undone.length > 0 };
}

export function useSoloGrid(puzzle: Puzzle, initial: Uint8Array, onChange: (cells: Uint8Array) => void): Grid & { reset: (cells: Uint8Array) => void } {
  const [autoPebble] = useMySetting<boolean>(SETTING.autoPebble, true);
  const [cells, setCells] = useState(initial);
  const now = useRef(cells);
  const { ref: history, set: setHistory, canUndo, canRedo } = useHistory<Change>();
  const locked = useMemo(() => new Set(puzzle.givens.map((g) => g.i)), [puzzle]);
  const latest = useRef(onChange);
  latest.current = onChange;
  const put = useCallback((next: Uint8Array) => {
    now.current = next;
    setCells(next);
    latest.current(next);
  }, []);
  const commit = useCallback((stroke: Stroke): Change[] => {
    const changes = commitStroke(now.current, puzzle.clues, locked, stroke, { autoPebble });
    if (changes.length) {
      setHistory(remember(history.current, changes));
      put(withChanges(now.current, changes));
    }
    return changes;
  }, [puzzle, locked, autoPebble, put, history, setHistory]);
  const walk = useCallback((back: boolean): boolean => {
    const step = (back ? stepBack : stepForward)(history.current);
    if (!step) return false;
    setHistory(step.history);
    put(withChanges(now.current, (back ? undoChanges : redoChanges)(now.current, step.changes)));
    return true;
  }, [put, history, setHistory]);
  const reset = useCallback((next: Uint8Array) => { setHistory(emptyHistory()); put(next); }, [put, setHistory]);
  return useMemo(() => ({
    cells, read: () => now.current, commit, undo: () => walk(true), redo: () => walk(false), canUndo, canRedo, reset,
  }), [cells, commit, walk, canUndo, canRedo, reset]);
}

/** Strokes on a shared grid are judged and written against the document as it is right now, never against a stale render. */
export function useSharedGrid(id: string, board: BoardDoc, puzzle: Puzzle, seat: Seat, axes: readonly Axis[]): Grid & { owners: Uint8Array } {
  const [autoPebble] = useMySetting<boolean>(SETTING.autoPebble, true);
  const { states, owners } = useMemo(() => toGrid(board.cells, board.size), [board.cells, board.size]);
  const { ref: history, set: setHistory, canUndo, canRedo } = useHistory<CodedChange>();
  const live = useCallback(() => {
    const doc = db.get<BoardDoc>(C.boards, id)?.data;
    return doc && !boardDone(doc) ? doc : null;
  }, [id]);
  const read = useCallback(() => { const doc = live(); return doc ? toGrid(doc.cells, doc.size).states : states; }, [live, states]);
  const commit = useCallback((stroke: Stroke): Change[] => {
    const doc = live();
    if (!doc) return [];
    const changes = commitStroke(toGrid(doc.cells, doc.size).states, puzzle.clues, new Set(), stroke, { autoPebble, axes });
    if (changes.length) {
      const coded = codeChanges(doc.cells, changes, seat);
      setHistory(remember(history.current, coded));
      writeCells(id, strokePatch(coded));
    }
    return changes;
  }, [live, puzzle, autoPebble, axes, seat, id, history, setHistory]);
  const walk = useCallback((back: boolean): boolean => {
    const doc = live();
    const step = doc && (back ? stepBack : stepForward)(history.current);
    if (!step) return false;
    setHistory(step.history);
    writeCells(id, (back ? undoPatch : redoPatch)(doc.cells, step.changes));
    return true;
  }, [live, id, history, setHistory]);
  return useMemo(() => ({
    cells: states, owners, read, commit, undo: () => walk(true), redo: () => walk(false), canUndo, canRedo,
  }), [states, owners, read, commit, walk, canUndo, canRedo]);
}
