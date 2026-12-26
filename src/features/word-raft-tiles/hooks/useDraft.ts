// My arrangement: the reducer with sound, the device copy, and the verdict beside it.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { haptics, sfx } from '@/core/fx';
import { wordFx } from '@/kits/word-play-kit';
import { checkStructure, validateMove, visibleRacks } from '@/kits/word-tiles-kit';
import { TIMING } from '../config';
import { draftMove, draftReducer, emptyDraft, readDraft, syncDraft, wantsLetter } from '../game/draft';
import type { Draft, DraftAction, DraftCtx } from '../game/draft';
import type { GameView, Verdict } from '../game/view';
import type { TileWords } from '../platform/lexicon';
import { device } from './device';

export interface DraftHandle {
  draft: Draft;
  rack: readonly string[];
  verdict: Verdict | null;
  act(action: DraftAction): void;
  /** A blank is on its way down and wants a letter. */
  asking: boolean;
  answer(letter: string | null): void;
}

function sound(before: Draft, after: Draft, action: DraftAction): void {
  if (action.type === 'shuffle') wordFx.shuffle();
  else if (after.tiles.length > before.tiles.length || action.type === 'dropCell') {
    sfx.play('place');
    haptics.tap();
  } else if (after.tiles.length < before.tiles.length) wordFx.unpick();
  else if (after.picked !== null && after.picked !== before.picked) wordFx.pick();
  else haptics.tap();
}

export function useDraft(view: GameView, words: TileWords): DraftHandle {
  const { state, mySeat, id } = view;
  const canPlace = view.myTurn && !view.finished;
  const rack = useMemo(() => visibleRacks(state, mySeat).mine, [state, mySeat]);
  const ctx = useMemo<DraftCtx>(() => ({ rack, board: state.board, canPlace }), [rack, state, canPlace]);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(rack.length, state.history.length));
  const [pending, setPending] = useState<DraftAction | null>(null);

  // The game moved on: keep what still fits, before anything is painted.
  const stale = draft.atMove !== state.history.length || (!canPlace && draft.tiles.length > 0);
  const shown = useMemo(() => (stale ? syncDraft(draft, state, mySeat, canPlace) : draft), [stale, draft, state, mySeat, canPlace]);
  if (stale) setDraft(shown);

  const latest = useRef(shown);
  const touched = useRef(false);
  const restored = useRef(false);
  useEffect(() => {
    latest.current = shown;
  }, [shown]);

  // What was arranged here before a reload. Hands that are already moving tiles are not overruled.
  const now = useRef({ state, mySeat, canPlace });
  useEffect(() => {
    now.current = { state, mySeat, canPlace };
  }, [state, mySeat, canPlace]);
  useEffect(() => {
    let left = false;
    void device.read('draft', id).then((value) => {
      if (left) return;
      restored.current = true;
      const saved = readDraft(value);
      if (!saved || touched.current) return;
      setDraft(syncDraft(saved, now.current.state, now.current.mySeat, now.current.canPlace));
    });
    return () => {
      left = true;
    };
  }, [id]);
  const unsaved = useRef<Draft | null>(null);
  useEffect(() => {
    if (!restored.current && !touched.current) return;
    unsaved.current = shown;
    const timer = setTimeout(() => {
      device.write('draft', id, shown);
      unsaved.current = null;
    }, TIMING.draftSave);
    return () => clearTimeout(timer);
  }, [shown, id]);
  useEffect(() => () => {
    if (unsaved.current) device.write('draft', id, unsaved.current);
  }, [id]);

  const apply = useCallback(
    (action: DraftAction) => {
      const before = latest.current;
      const after = draftReducer(before, action, ctx);
      if (after === before) return;
      touched.current = true;
      latest.current = after;
      setDraft(after);
      sound(before, after, action);
    },
    [ctx],
  );
  const act = useCallback(
    (action: DraftAction) => {
      if (wantsLetter(latest.current, ctx, action)) setPending(action);
      else apply(action);
    },
    [ctx, apply],
  );
  const answer = useCallback(
    (letter: string | null) => {
      if (pending && letter) apply({ ...pending, letter } as DraftAction);
      else if (latest.current.picked !== null) apply({ type: 'tapRack', index: latest.current.picked });
      setPending(null);
    },
    [pending, apply],
  );
  const { lex, rev, needLong, longPending } = words;
  const { tiles } = shown;
  const verdict = useMemo<Verdict | null>(() => {
    void rev; // the dictionary keeps its identity when a word is vouched for
    if (!canPlace || tiles.length === 0) return null;
    const move = draftMove({ tiles } as Draft);
    return lex ? { checked: true, result: validateMove(state, move, lex) } : { checked: false, result: checkStructure(state, move) };
  }, [tiles, state, lex, rev, canPlace]);
  const tooLong = verdict?.checked && !verdict.result.ok && verdict.result.reason === 'unknown-word' && verdict.result.beyondDictionary;
  useEffect(() => {
    if (tooLong && longPending) needLong();
  }, [tooLong, longPending, needLong]);

  return { draft: shown, rack, verdict, act, asking: pending !== null, answer };
}
