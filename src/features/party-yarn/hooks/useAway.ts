// What there is to do while a yarn is folded over (spec 2). Never anything about whose turn it is.
import { useMemo } from 'react';
import { useNav } from '@/core/nav';
import { now, useMe } from '@/core/sdk';
import { MAX_ACTIVE } from '../config';
import { useBooks, useMetas } from '../data';
import { isBecalmed, lastAtOf, phaseOf } from '../logic/flow';
import type { MetaDoc, Yarn } from '../logic/types';
import { isMyTurn, useYarns } from '../store';

export interface Away { label: string; onPress: () => void; hint?: string }

/** Yarns being written, becalmed ones left out: these are the ones that count towards three. */
export function writingNow(yarns: readonly Yarn[], metas: ReadonlyMap<string, MetaDoc>, at: number): Yarn[] {
  return yarns.filter((y) => phaseOf({ yarn: y, meta: metas.get(y.id), hasBook: false }) === 'writing' && !isBecalmed(y, at));
}
export const oldestMine = (yarns: readonly Yarn[], me: string): Yarn | undefined => (
  yarns.filter((y) => isMyTurn(y, me)).sort((a, b) => lastAtOf(a) - lastAtOf(b))[0]);

/** `except`: the yarn on screen. */
export function useAway(except?: string): Away[] {
  const nav = useNav();
  const me = useMe();
  const { yarns } = useYarns();
  const metas = useMetas();
  const { books } = useBooks();
  return useMemo(() => {
    const writing = writingNow(yarns, metas, now());
    const next = oldestMine(writing.filter((y) => y.id !== except), me.id);
    const newest = books[0];
    return [
      ...(next ? [{ label: 'Add your line', hint: `Another yarn, turn ${next.state.n + 1} of ${next.state.length}`, onPress: () => nav.go(`/m/${next.id}`) }] : []),
      ...(writing.length < MAX_ACTIVE ? [{ label: 'Start another yarn', hint: 'Up to three at a time', onPress: () => nav.go('/new') }] : []),
      { label: 'Cork an opener', hint: 'A first line for a later story', onPress: () => nav.go('/bottles') },
      newest ? { label: 'Reread the shelf', hint: newest.book.title, onPress: () => nav.go(`/b/${newest.id}`) } : { label: 'Back to the lobby', onPress: () => nav.go('/') },
    ];
  }, [yarns, metas, books, me.id, nav, except]);
}
