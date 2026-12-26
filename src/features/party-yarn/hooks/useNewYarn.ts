// Turning a few choices into a yarn (spec 4.3): the dice, the twist and the match.
import { useCallback, useMemo, useRef } from 'react';
import { connection, newId, useMe } from '@/core/sdk';
import { useDeck } from '@/kits/party-deck-kit';
import type { Dealt, DealFilter, DeckHandle } from '@/kits/party-deck-kit';
import type { OpenerPayload } from '../content/row';
import { FALLBACK_TWIST } from '../content/lines';
import { keepQuiet } from '../data';
import { openerDeck, twistDeck } from '../deck';
import { pickDice } from '../logic/dice';
import { twistTurnOf } from '../logic/rules';
import type { Genre, Launch, MemberId, Opener, Vis } from '../logic/types';
import { createYarn } from '../store';
import { useAllowedDice } from './useDice';

export interface Candidate extends Opener {
  /** My partner's bottle, seen for the first time: it stays shut until it is picked. */
  corked: boolean;
  mine: boolean;
}

export function toCandidate(d: Dealt<OpenerPayload>, me: MemberId): Candidate | null {
  if (d.source === 'resting' || d.source === 'wildcard') return null;
  if (d.source !== 'custom') return { id: d.id, text: d.card.text, genre: d.card.genre, corked: false, mine: false };
  const mine = d.authorId === me;
  return { id: d.id, text: d.card.text, genre: 'bottle', ...(d.authorId ? { by: d.authorId } : {}), corked: !mine && d.again !== true, mine };
}

export const openerFilter = (genre: Genre | null): DealFilter => ({ ...(genre ? { packs: [genre] } : {}), include: { wildcards: false } });
export const openerOf = (c: Candidate): Opener => ({ id: c.id, text: c.text, genre: c.genre, ...(c.by ? { by: c.by } : {}) });

export interface NewYarn { length: number; vis: Vis; opener: Opener | null; quiet?: boolean; launch?: Launch }
export type Started = { id: string } | { problem: 'offline' | 'other'; message: string };

export interface Loom {
  deck: DeckHandle<OpenerPayload>;
  /** Dice, twists and openers are there (or known to be unavailable). */
  ready: boolean;
  start(choice: NewYarn): Promise<Started>;
  /** For quick starts and launches: one dealt opener, or a blank page. */
  dealOpener(): Promise<Opener | null>;
}

export function useNewYarn(): Loom {
  const me = useMe();
  const deck = useDeck(openerDeck);
  const twists = useDeck(twistDeck);
  const dice = useAllowedDice();
  const now = useRef({ deck, twists, dice, me: me.id });
  now.current = { deck, twists, dice, me: me.id };

  const start = useCallback(async ({ length, vis, opener, quiet, launch }: NewYarn): Promise<Started> => {
    const { twists: deckOfTwists, dice: allowed, me: starter } = now.current;
    if (!connection.get().online) return { problem: 'offline', message: '' };
    const seed = newId();
    const [dealt] = deckOfTwists.status === 'ready' ? await deckOfTwists.deal(1, { include: { wildcards: false, custom: false } }).catch(() => []) : [];
    const card = dealt && dealt.source === 'pack' ? { id: dealt.id, text: dealt.card.text } : FALLBACK_TWIST;
    const made = await createYarn({
      v: 1, starter, length, vis, seed, opener, dice: pickDice(allowed.ids, seed, length),
      twist: { id: card.id, text: card.text, turn: twistTurnOf(length, seed) },
      ...(launch ? { launch } : {}),
    });
    if (!made.ok) {
      if (dealt) await deckOfTwists.skip(dealt.id).catch(() => undefined);
      return { problem: made.reason === 'offline' ? 'offline' : 'other', message: made.message };
    }
    if (quiet) await keepQuiet(made.id);
    return { id: made.id };
  }, []);

  const dealOpener = useCallback(async (): Promise<Opener | null> => {
    const { deck: d, me: mine } = now.current;
    if (d.status !== 'ready') return null;
    const [first] = await d.deal(1, openerFilter(null)).catch(() => []);
    const c = first ? toCandidate(first, mine) : null;
    return c ? openerOf(c) : null;
  }, []);

  const ready = dice.ready && deck.status !== 'loading' && twists.status !== 'loading';
  return useMemo(() => ({ deck, ready, start, dealOpener }), [deck, ready, start, dealOpener]);
}
