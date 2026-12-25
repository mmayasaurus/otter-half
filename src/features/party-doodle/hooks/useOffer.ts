// Three words, kept in my private draft from the moment they are dealt (spec 4.2).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useMe, usePartner } from '@/core/sdk';
import { useMySetting, useSpaceSetting } from '@/core/services';
import { useDeck } from '@/kits/party-deck-kit';
import type { DealFilter, Dealt, DeckHandle } from '@/kits/party-deck-kit';
import { KEY } from '../config';
import { wordDeck } from '../deck';
import type { DoodleWord, DraftDoc, DraftSlot, OfferWord, RoundKind } from '../logic/types';
import { cleanWord } from '../logic/words';
import { createDraft, patchDraft, pickedWord, useDraft } from '../store/draft';
import { newRid } from '../store/send';
import { useResting } from './useResting';

type Deck = Pick<DeckHandle<DoodleWord>, 'deal' | 'skip'>;

function toOffer(dealt: Dealt<DoodleWord>[]): OfferWord[] {
  return dealt.flatMap((d): OfferWord[] => {
    if (d.source === 'resting' || d.source === 'wildcard') return [];
    const custom = d.source === 'custom';
    return [{
      cardId: d.id, tier: d.card.tier, text: d.card.text, alts: d.card.alts ?? [], source: custom ? 'custom' : 'pack',
      ...(d.card.category ? { category: d.card.category } : {}),
      ...(custom && d.authorId ? { authorId: d.authorId } : {}),
    }];
  });
}

export async function dealOffer(deck: Deck, categories?: string[]): Promise<OfferWord[]> {
  const deal = (pack: string, bottles: boolean): Promise<Dealt<DoodleWord>[]> => {
    const filter: DealFilter = {
      packs: [pack], include: { wildcards: false, ...(bottles ? {} : { custom: false }) }, ...(categories?.length ? { categories } : {}),
    };
    return deck.deal(1, filter);
  };
  const easy = await deal('easy', false);
  const medium = await deal('medium', true); // the only slot a bottle can take
  const hard = await deal('hard', false);
  return toOffer([...easy, ...medium, ...hard]);
}

/** Words nobody picked go back to the end of the tide. */
export async function skipWords(deck: Deck, words: readonly OfferWord[]): Promise<void> {
  for (const w of words) await deck.skip(w.cardId).catch(() => undefined); // a bottle cannot be skipped: fine
}

const dealing = new Set<DraftSlot>();

export interface Offer {
  status: 'loading' | 'ready' | 'stuck';
  draft?: DraftDoc;
  /** the offered words that may be shown, with their index in the draft */
  words: { word: OfferWord; index: number }[];
  /** the picked word has been put to rest since */
  pickRests: boolean;
  redeal(opts?: { free?: boolean }): Promise<void>;
  /** Confirms a pick and resolves with its round key. */
  confirm(pick: number | 'own', own: string | undefined, mode: RoundKind): Promise<string>;
  /** First stroke or first clue letter: the word is final. */
  lock(): Promise<void>;
  /** every offered word but the picked one */
  skipRest(): Promise<void>;
  defaultMode: RoundKind;
  partnerLikesClues: boolean;
}

export function useOffer(slot: DraftSlot, opts: { enabled?: boolean; set?: { id: string; index: number }; categories?: string[] } = {}): Offer {
  const { enabled = true, set, categories } = opts;
  const me = useMe();
  const partner = usePartner();
  const deck = useDeck(wordDeck);
  const state = useDraft(slot);
  const [input] = useMySetting<RoundKind>(KEY.input, 'ink');
  const [clues] = useSpaceSetting<boolean>(KEY.cluesFor(partner?.id ?? 'nobody'), false);
  const defaultMode: RoundKind = clues ? 'clue' : input;
  const [failed, setFailed] = useState(false);

  // a leftover from another round of a set is no offer for this one
  const mine = state.draft && (!set || (state.draft.set?.id === set.id && state.draft.set.index === set.index));
  const draft = mine ? state.draft : undefined;
  const { resting, loading: checking } = useResting(useMemo(() => draft?.offer.map((w) => w.cardId) ?? [], [draft]));

  const setKey = set ? `${set.id} ${set.index}` : '';
  const catKey = categories?.join(' ') ?? '';
  const wanted = enabled && state.status !== 'loading' && !draft && deck.status === 'ready' && !failed;
  useEffect(() => {
    if (!wanted || dealing.has(slot)) return;
    dealing.add(slot);
    const [id, index] = setKey.split(' ');
    void (async () => {
      try {
        const offer = await dealOffer(deck, catKey ? catKey.split(' ') : undefined);
        await createDraft(me.id, slot, offer, defaultMode, id ? { set: { id, index: Number(index) } } : {});
      } catch (e) {
        console.warn('[party-doodle] no words could be dealt', e);
        setFailed(true);
      } finally {
        dealing.delete(slot);
      }
    })();
    // The deck handle changes with every deal; one deal per missing draft is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, slot, setKey, catKey, me.id]);

  const words = useMemo(() => (draft?.offer ?? []).flatMap((word, index) => (resting.has(word.cardId) ? [] : [{ word, index }])), [draft, resting]);
  const picked = pickedWord(draft);

  const redeal = useCallback(async ({ free = false }: { free?: boolean } = {}) => {
    if (!draft || dealing.has(slot)) return;
    dealing.add(slot);
    try {
      await skipWords(deck, draft.offer);
      const offer = await dealOffer(deck, categories);
      await patchDraft(me.id, slot, {
        offer, rerolled: draft.rerolled || !free, pick: null, own: null, rid: null, locked: null, clue: null,
      });
    } finally {
      dealing.delete(slot);
    }
  }, [draft, slot, deck, categories, me.id]);

  const confirm = useCallback(async (pick: number | 'own', own: string | undefined, mode: RoundKind) => {
    const rid = newRid();
    const chosen = { pick, mode, rid, ...(pick === 'own' ? { own: cleanWord(own ?? '') } : {}) };
    if (draft) await patchDraft(me.id, slot, { own: null, clue: null, locked: null, ...chosen });
    else await createDraft(me.id, slot, [], mode, { ...chosen, ...(set ? { set } : {}) });
    return rid;
  }, [draft, me.id, slot, set]);

  const skipRest = useCallback(async () => {
    if (draft) await skipWords(deck, draft.offer.filter((_, i) => i !== draft.pick));
  }, [draft, deck]);
  const lock = useCallback(async () => {
    if (!draft || draft.locked) return;
    await patchDraft(me.id, slot, { locked: true });
    await skipRest();
  }, [draft, me.id, slot, skipRest]);

  const status = state.status === 'loading' || (draft && checking) ? 'loading'
    : draft ? 'ready'
      : deck.status === 'error' || failed ? 'stuck' : 'loading';
  return {
    status, draft, words, pickRests: Boolean(picked?.cardId && resting.has(picked.cardId)),
    redeal, confirm, lock, skipRest, defaultMode, partnerLikesClues: Boolean(partner && clues),
  };
}
