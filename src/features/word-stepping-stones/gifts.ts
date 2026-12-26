// Gifted stones (spec 4.11): who may toss, how one lands, how to ask.
import { useCallback } from 'react';
import { haptics, sfx } from '@/core/fx';
import { session } from '@/core/sdk';
import { link } from '@/core/nav';
import { toast } from '@/core/ui';
import { DuoError, useHintGifts } from '@/kits/word-duo-kit';
import type { Dictionary, Word } from '@/kits/word-kit';
import { NOTICE, fill, owns, t, up } from './copy';
import { MODULE_ID } from './game';
import { GIFTS_MAX, nextStone, tipOf } from './rules';
import type { Crossing, Distances, Flags } from './rules';
import { KEY, askForStone, clearNotice, mayAsk, report } from './store';

export const giftKey = (kind: 'v' | 'm', id: string): string => `${kind}.${id}`;

/** The side that already knows a way across. */
export function useTossing(kind: 'v' | 'm', id: string): { left: number; toss(): void } {
  const key = giftKey(kind, id);
  const { sent, canSend, send } = useHintGifts(MODULE_ID, key);
  const left = canSend ? Math.max(0, GIFTS_MAX - sent.length) : 0;
  const toss = useCallback(() => {
    const { me, partner } = session.get();
    if (left === 0 || !me || !partner) return;
    send('stone', {}, { notify: { title: fill(NOTICE.stone.title, { me: me.name }), body: NOTICE.stone.body, link: link(MODULE_ID, `/${kind === 'v' ? 'v' : 'mail'}/${id}`) } })
      .then(() => {
        clearNotice(KEY.ask(key, me.id));
        toast(t('stoneSent', { p: partner.name }));
      }, (error: unknown) => {
        if (!(error instanceof DuoError)) report('stone not sent')(error);
      });
  }, [left, send, key, kind, id]);
  return { left, toss };
}

export interface Receiving {
  /** Stones waiting to be used. */
  waiting: number;
  /** Lays the next stone of a shortest way from where the walker stands, if one can land there. */
  use(board: { dict: Dictionary | null; D: Distances | null; x: Crossing; path: readonly Word[]; arrive(word: Word): void }, lay: (word: Word) => void): void;
  /** Asking makes sense now. */
  canAsk: boolean;
  ask(): void;
}

/** The side that is still crossing. `partnerKnows`: they have a way across and may toss. */
export function useReceiving(kind: 'v' | 'm', id: string, partnerKnows: boolean, flags: Flags): Receiving {
  const key = giftKey(kind, id);
  const { incoming, unopened, open } = useHintGifts(MODULE_ID, key);
  const use: Receiving['use'] = ({ dict, D, x, path, arrive }, lay) => {
    const partner = session.get().partner;
    const gift = incoming.slice(0, GIFTS_MAX).find((g) => g.openedAt === undefined);
    if (!gift || !partner || !dict) return;
    if (!D) return void toast(t('dictLoading')); // the map takes a moment after the dictionary
    const word = nextStone(dict, D, tipOf(x, path), new Set([x.start, ...path]));
    if (!word) return void toast(t('giftStuck'));
    open(gift.id).catch(report('gift not opened'));
    arrive(word);
    lay(word);
    sfx.play('whoosh');
    setTimeout(() => sfx.play('place'), 480);
    haptics.light();
    toast(t('giftLaid', { ps: owns(partner.name), w: up(word) }));
  };
  const ask = () => {
    const partner = session.get().partner;
    void askForStone(id, key, `/${kind === 'v' ? 'v' : 'mail'}/${id}`, flags).then((sent) => {
      if (sent && partner) toast(t('asked', { p: partner.name }));
    });
  };
  return { waiting: Math.min(unopened, GIFTS_MAX), use, canAsk: partnerKnows && incoming.length < GIFTS_MAX && mayAsk(flags), ask };
}
