// How a member likes to hold their cards. Kept on this phone only: the order of a hand can give a meld away.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getPref, setPref } from '@/core/prefs';
import { compareCards, sortHand } from './sort';
import type { CardId, SortBy, SortMode } from './types';

interface Arrangement {
  mode: SortMode;
  ids: CardId[];
}

const PREFIX = 'table-cards.order.';
const INDEX = `${PREFIX}_keys`;
const KEEP = 24;
const NEW_MS = 4000;

/** The hand as this member arranged it, after cards came and went. Pure. */
export function reconcileOrder(prev: CardId[], cards: CardId[], mode: SortMode, aceHigh = false): CardId[] {
  if (mode !== 'manual') return sortHand(cards, mode, { aceHigh });
  const left = [...cards];
  const kept = prev.filter((c) => {
    const i = left.indexOf(c);
    if (i < 0) return false;
    left.splice(i, 1);
    return true;
  });
  return [...kept, ...left];
}

function load(key: string, initial: SortMode): Arrangement {
  const saved = getPref<Arrangement | null>(PREFIX + key, null);
  const ok = saved !== null && Array.isArray(saved.ids) && ['suit', 'rank', 'manual'].includes(saved.mode);
  return ok ? saved : { mode: initial, ids: [] };
}

function save(key: string, value: Arrangement): void {
  setPref(PREFIX + key, value);
  const keys = getPref<string[]>(INDEX, []);
  if (keys[0] === key) return;
  const next = [key, ...keys.filter((k) => k !== key)];
  // Prefs have no delete, so a retired arrangement shrinks to null.
  for (const old of next.slice(KEEP)) setPref(PREFIX + old, null);
  setPref(INDEX, next.slice(0, KEEP));
}

export function useHandOrder(
  key: string,
  cards: CardId[],
  o: { initial?: SortMode; aceHigh?: boolean } = {},
): {
  ordered: CardId[];
  mode: SortMode;
  setOrder(next: CardId[]): void;
  sortBy(by: SortBy): void;
  newest: CardId | null;
} {
  const initial = o.initial ?? 'suit';
  const aceHigh = o.aceHigh === true;
  const held = [...cards].sort((a, b) => a - b).join();
  const [state, setState] = useState(() => ({ key, held, cards, newest: null as CardId | null, order: load(key, initial) }));

  // Another hand, or cards came or went: settle it before anything is drawn.
  let now = state;
  if (state.key !== key) {
    now = { key, held, cards, newest: null, order: load(key, initial) };
    setState(now);
  } else if (state.held !== held) {
    const added = cards.filter((c) => !state.cards.includes(c));
    now = { ...state, held, cards, newest: added.length === 1 ? added[0]! : null };
    setState(now);
  }

  const { order, newest } = now;
  const signature = cards.join();
  const ordered = useMemo(
    () => reconcileOrder(order.ids, cards, order.mode, aceHigh),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [order, signature, aceHigh],
  );

  useEffect(() => {
    if (ordered.length === 0) return;
    const saved = load(key, initial);
    if (saved.mode !== order.mode || saved.ids.join() !== ordered.join()) save(key, { mode: order.mode, ids: ordered });
    // A manual order must outlive the cards that arrive later, so what is shown becomes what is remembered.
    if (order.mode === 'manual' && order.ids.join() !== ordered.join()) {
      setState((s) => (s.key === key && s.order === order ? { ...s, order: { mode: 'manual', ids: ordered } } : s));
    }
  }, [key, initial, order, ordered]);

  useEffect(() => {
    if (newest === null) return;
    const t = setTimeout(() => setState((s) => (s.newest === newest && s.held === held ? { ...s, newest: null } : s)), NEW_MS);
    return () => clearTimeout(t);
  }, [newest, held]);

  const setOrder = useCallback((next: CardId[]) => setState((s) => ({ ...s, order: { mode: 'manual', ids: [...next] } })), []);
  const sortBy = useCallback(
    (by: SortBy) => setState((s) => ({ ...s, order: { mode: by, ids: [...s.cards].sort((a, b) => compareCards(a, b, by, { aceHigh })) } })),
    [aceHigh],
  );
  return { ordered, mode: order.mode, setOrder, sortBy, newest };
}
