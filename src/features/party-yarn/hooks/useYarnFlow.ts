// Everything one yarn's screen needs to know, from five places at once.
import { useEffect, useMemo, useReducer } from 'react';
import { now, useMe } from '@/core/sdk';
import { SOLO_BIND_MS } from '../config';
import { useBook, useLines, useMeta } from '../data';
import { authored, keptPages } from '../logic/book';
import type { LineMap } from '../logic/book';
import { phaseOf, toldAtOf, viewOf } from '../logic/flow';
import type { View } from '../logic/flow';
import { canBind } from '../logic/title';
import type { BookDoc, BookPage, MetaDoc, Yarn } from '../logic/types';
import { isMyLine } from '../store';
import { useBind } from './useBind';
import type { Binding } from './useBind';
import { useEnsureTitle, useTitles } from './useTitle';
import type { Titles } from './useTitle';

const TIMER_MAX = 2 ** 31 - 1;

export interface Flow {
  yarn: Yarn;
  view: View;
  meta: MetaDoc | undefined;
  book: BookDoc | undefined;
  lines: LineMap;
  /** the opener and every kept line so far */
  pages: BookPage[];
  titles: Titles;
  /** three titles are floating already */
  full: boolean;
  bind: 'together' | 'solo' | null;
  binding: Binding;
  partnerId: string;
}

/** `act: false` only looks (the lobby): the title step is opened and the book is bound on the yarn's own screen. */
export function useYarnFlow(yarn: Yarn, myTurn: boolean, act = true): Flow {
  const me = useMe();
  const meta = useMeta(yarn.id);
  const { book } = useBook(yarn.id);
  const lines = useLines(yarn.id);
  const titles = useTitles(yarn);
  const pages = useMemo(() => keptPages(yarn, lines), [yarn, lines]);
  const told = phaseOf({ yarn, meta, hasBook: book !== undefined }) === 'told';
  const { full } = useEnsureTitle(yarn, titles, told && act, meta);
  const partnerId = yarn.players[0] === me.id ? yarn.players[1] : yarn.players[0];

  // Once the wait is over the button appears by itself.
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const toldAt = toldAtOf(yarn);
  useEffect(() => {
    if (!told) return undefined;
    const left = toldAt + SOLO_BIND_MS - now();
    if (left <= 0) return undefined;
    const timer = setTimeout(tick, Math.min(left + 50, TIMER_MAX));
    return () => clearTimeout(timer);
  }, [told, toldAt]);

  const bind = canBind({
    told, toldAt, hasBook: book !== undefined, drifted: Boolean(meta?.drifted), hasKeptLine: authored(pages).length > 0 || lines.size < yarn.state.n,
    title: titles.info, picks: meta?.picks ?? {}, me: me.id, partner: partnerId,
  }, now());
  const binding = useBind({ yarn, meta, title: titles.info, ready: act ? bind : null, settled: titles.ready });
  const t = yarn.state.n + 1;
  const view = viewOf({
    yarn, meta, hasBook: book !== undefined, myTurn, lineSent: lines.has(t) && isMyLine(yarn, t, me.id), title: titles.info, bind, me: me.id,
  });
  return { yarn, view, meta, book, lines, pages, titles, full, bind, binding, partnerId };
}
