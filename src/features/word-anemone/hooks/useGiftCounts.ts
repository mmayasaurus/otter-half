// How many words are in each made-for-you ring, for the list of them. Only open rings are read; the rest say so themselves.
import { useEffect, useMemo, useState } from 'react';
import { db } from '@/core/sdk';
import type { PuzzleMail } from '@/kits/word-duo-kit';
import { foundColl, giftKey } from '../config';
import type { GiftPub, GiftResult } from '../types';
import { warn } from './report';

export function useGiftCounts(gifts: readonly PuzzleMail<GiftPub>[]): ReadonlyMap<string, number> {
  const watched = gifts.filter((g) => g.status === 'opened').map((g) => g.id).join(' ');
  const [live, setLive] = useState<ReadonlyMap<string, number>>(new Map());
  useEffect(() => {
    const ids = watched ? watched.split(' ') : [];
    const read = (): void => setLive(new Map(ids.map((id) => [id, db.list(foundColl(giftKey(id))).length])));
    const offs = ids.map((id) => {
      db.load(foundColl(giftKey(id))).then(read, warn('a ring was not counted'));
      return db.subscribe(foundColl(giftKey(id)), read);
    });
    return () => offs.forEach((off) => off());
  }, [watched]);
  return useMemo(() => {
    const all = new Map(live);
    for (const g of gifts) {
      const words = (g.result as Partial<GiftResult> | undefined)?.words;
      if (!all.has(g.id) && typeof words === 'number') all.set(g.id, words);
    }
    return all;
  }, [live, gifts]);
}
