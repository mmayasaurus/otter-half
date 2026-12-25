// Buds on today's ring: the ones waiting for me, the ones I left, and leaving a new one.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { link } from '@/core/nav';
import { newId } from '@/core/sdk';
import { notify } from '@/core/services';
import { matchesSealed, sealWord } from '@/kits/word-kit';
import { useHintGifts } from '@/kits/word-duo-kit';
import { MODULE, noticeKey } from '../config';
import { copy } from '../data/copy';
import { budState, budsLeft, canLeaveBud, matchBud, readBud } from '../logic/buds';
import type { Bud, BudRefusal } from '../logic/buds';
import type { BudPayload, DayKey, FoundDoc, MemberId, Word } from '../types';
import { readLocal, writeLocal } from './local';
import { warn } from './report';
import type { People } from './usePeople';

type Kept = Record<string, Word>;
const LOCAL_ID = 'left';

export interface Buds {
  incoming: readonly Bud[];
  mine: readonly Bud[];
  /** the word of a bud I left from this phone */
  wordOf(bud: Bud): Word | null;
  isForMe(word: Word): boolean;
  assistFor(word: Word): MemberId | undefined;
  refusal(word: Word): BudRefusal | null;
  /** how many more I may leave on this ring */
  left: number;
  leave(word: Word): Promise<BudPayload>;
}

export function useBuds(ringKey: string, dayKey: DayKey, finds: readonly FoundDoc[], people: People): Buds {
  const gifts = useHintGifts(MODULE, ringKey);
  const [kept, setKept] = useState<Kept>({});
  useEffect(() => {
    let alive = true;
    void readLocal<Kept>('buds', LOCAL_ID).then((saved) => alive && saved && setKept((now) => ({ ...saved, ...now })));
    return () => {
      alive = false;
    };
  }, []);
  const lists = useMemo(() => {
    const open = (list: typeof gifts.incoming): Bud[] =>
      list.map(readBud).filter((b): b is Bud => b !== null && budState(b, finds, false) === 'open');
    return { incoming: open(gifts.incoming), mine: open(gifts.sent) };
  }, [gifts.incoming, gifts.sent, finds]);

  // Seeing the strip is opening the gift; the bud itself opens with the word.
  const { incoming, open } = gifts;
  useEffect(() => {
    for (const g of incoming) if (g.openedAt === undefined) open(g.id).catch(warn('a bud was not marked as seen'));
  }, [incoming, open]);

  const { me, partner } = people;
  const { send, sent } = gifts;
  const leave = useCallback(
    async (word: Word): Promise<BudPayload> => {
      const payload: BudPayload = { prefix: word.slice(0, 2), length: word.length, sealed: sealWord(word, newId()) };
      const id = await send('bud', { ...payload, sealed: { ...payload.sealed } }, { notify: false });
      const all = { ...(await readLocal<Kept>('buds', LOCAL_ID)), [id]: word };
      setKept((now) => ({ ...now, [id]: word }));
      void writeLocal('buds', LOCAL_ID, Object.fromEntries(Object.entries(all).slice(-60)));
      if (partner) {
        void notify
          .partner({
            feature: MODULE, kind: 'gift', title: copy.noteBudTitle(me.name), body: copy.noteBudBody,
            link: link(MODULE), key: noticeKey('bud', dayKey, partner.id),
          })
          .catch(warn('the bud was not announced'));
      }
      return payload;
    },
    [send, me.name, partner, dayKey],
  );

  return useMemo<Buds>(
    () => ({
      ...lists,
      wordOf: (bud) => (kept[bud.id] && matchesSealed(bud.payload.sealed, kept[bud.id]) ? kept[bud.id] : null),
      isForMe: (word) => matchBud(lists.incoming, word) !== undefined,
      assistFor: (word) => matchBud(lists.incoming, word)?.from,
      refusal: (word) => canLeaveBud(word, [...lists.incoming, ...lists.mine], sent.length, new Set(finds.map((f) => f.w))),
      left: budsLeft(sent.length),
      leave,
    }),
    [lists, kept, sent.length, finds, leave],
  );
}
