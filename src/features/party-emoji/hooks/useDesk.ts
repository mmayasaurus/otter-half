// The desk: three phrases, a pick and a glyph in the making, kept in my private draft (spec 4.2, 4.6).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { newId, useMe } from '@/core/sdk';
import { toast } from '@/core/ui';
import { useDeck } from '@/kits/party-deck-kit';
import type { DealFilter, Dealt, DeckHandle } from '@/kits/party-deck-kit';
import { SAVE_MS } from '../config';
import { phraseDeck } from '../content/deck';
import { cleanPhrase, phraseProblems } from '../logic/compose';
import { tradeRid } from '../logic/trade';
import type { DraftDoc, DraftKind, Offer, Phrase } from '../logic/types';
import { dropDraft, patchDraft, sendDraft, startDraft, useDraft } from '../store/desk';
import type { SendResult } from '../store/desk';
import { useResting } from './useResting';

type Deck = Pick<DeckHandle<Phrase>, 'deal' | 'skip'>;

const toOffer = (d: Dealt<Phrase> | undefined): Offer | null => {
  if (!d || d.source === 'resting' || d.source === 'wildcard') return null;
  const { text, tier, category, alts, ban } = d.card;
  if (d.source === 'custom') return { id: d.id, text, tier: 2, cat: 'bottle', src: 'bottle', ...(d.authorId ? { by: d.authorId } : {}) };
  return { id: d.id, text, tier, cat: category ?? 'everyday', src: 'card', ...(alts?.length ? { alts } : {}), ...(ban?.length ? { ban } : {}) };
};

/** Phrases nobody picked go back to the end of the tide. A card that cannot be skipped just stays seen. */
async function skipAll(deck: Deck, offers: readonly Offer[]): Promise<void> {
  for (const o of offers) if (o.id) await deck.skip(o.id).catch(() => undefined);
}

export async function dealOffer(deck: Deck, categories?: readonly string[]): Promise<Offer[]> {
  const deal = async (pack: string, bottles: boolean): Promise<Offer | null> => {
    const filter: DealFilter = {
      packs: [pack], include: bottles ? { wildcards: false } : { wildcards: false, custom: false }, ...(categories?.length ? { categories: [...categories] } : {}),
    };
    return toOffer((await deck.deal(1, filter))[0]);
  };
  const easy = await deal('easy', false);
  let medium = await deal('medium', true); // the only slot a bottle can take
  if (medium?.src === 'bottle' && phraseProblems(medium.text).includes('Two letters at least.')) {
    await skipAll(deck, [medium]);
    medium = await deal('medium', false);
  }
  const hard = await deal('hard', false);
  return [easy, medium, hard].filter((o): o is Offer => o !== null);
}

const dealing = new Set<DraftKind>();

export interface TradeSlotRef { set: string; slot: number }
export interface DeskHandle {
  status: 'loading' | 'ready' | 'stuck' | 'empty';
  draft?: DraftDoc;
  offers: Offer[];
  glyph: string[];
  spares: string[];
  /** the picked phrase was put to rest after it was picked */
  pickRests: boolean;
  resting: ReadonlySet<string>;
  busy: boolean;
  choose(o: Offer): void;
  own(text: string): void;
  unpick(): void;
  /** Three other phrases; `free` does not use up the one time. */
  redeal(free?: boolean): Promise<void>;
  retry(): void;
  compose(next: { glyph?: string[]; spares?: string[] }): void;
  unpack(): void;
  discard(): Promise<void>;
  send(): Promise<SendResult>;
}

interface Made { rid: string; glyph: string[]; spares: string[] }

export function useDesk(kind: DraftKind, opts: { enabled?: boolean; trade?: TradeSlotRef; categories?: readonly string[] } = {}): DeskHandle {
  const { enabled = true, trade, categories } = opts;
  const me = useMe();
  const deck = useDeck(phraseDeck);
  const state = useDraft(kind);
  const [failed, setFailed] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [busy, setBusy] = useState(false);

  const wantedRid = trade ? tradeRid(trade.set, me.id, trade.slot) : undefined;
  // a leftover from another slot of a trade is no draft for this one
  const draft = state.draft && (wantedRid === undefined || state.draft.rid === wantedRid) ? state.draft : undefined;
  const rid = draft?.rid;
  const ids = useMemo(() => (draft ? [...draft.offer.map((o) => o.id), draft.pick?.id] : []), [draft]);
  const { resting, loading: checking } = useResting(ids);

  // ---- the glyph in the making: at once on the screen, a moment later in the draft ----
  const [made, setMade] = useState<Made | null>(null);
  const current: Made | null = draft ? (made?.rid === draft.rid ? made : { rid: draft.rid, glyph: draft.glyph, spares: draft.spares }) : null;
  const unsaved = useRef<Made | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const meId = me.id;
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const m = unsaved.current;
    unsaved.current = null;
    if (m) void patchDraft(meId, kind, m.rid, { glyph: m.glyph, spares: m.spares }).catch((e: unknown) => console.warn('[party-emoji] the desk could not be saved', e));
  }, [meId, kind]);
  useEffect(() => {
    const hide = (): void => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hide);
      flush();
    };
  }, [flush]);

  // ---- dealing ----
  const base = useMemo(() => (trade ? { rid: tradeRid(trade.set, meId, trade.slot), set: trade.set, slot: trade.slot } : null), [trade, meId]);
  const wanted = enabled && state.status !== 'loading' && !draft && deck.status === 'ready' && !failed && !empty;
  const catKey = categories?.join(' ') ?? '';
  useEffect(() => {
    if (!wanted || dealing.has(kind)) return;
    dealing.add(kind);
    void (async () => {
      try {
        const offer = await dealOffer(deck, catKey ? catKey.split(' ') : undefined);
        if (offer.length) await startDraft(meId, kind, { ...(base ?? { rid: newId() }), offer });
        else setEmpty(true);
      } catch (e) {
        console.warn('[party-emoji] no phrases could be dealt', e);
        setFailed(true);
      } finally {
        dealing.delete(kind);
      }
    })();
    // The deck handle changes with every deal; one deal per missing draft is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, kind, base, catKey, meId]);

  const patch = useCallback((p: Parameters<typeof patchDraft>[3]) => {
    if (rid) void patchDraft(meId, kind, rid, p).catch((e: unknown) => console.warn('[party-emoji] the desk could not be saved', e));
  }, [meId, kind, rid]);

  const pick = draft?.pick;
  const offers = useMemo(() => (draft?.offer ?? []).filter((o) => !o.id || !resting.has(o.id)), [draft, resting]);
  const status: DeskHandle['status'] = state.status === 'loading' || (draft !== undefined && checking) ? 'loading'
    : draft ? (offers.length || pick ? 'ready' : 'empty')
      : empty ? 'empty' : failed || deck.status === 'error' ? 'stuck' : 'loading';

  const own = (text: string): void => {
    const phrase: Offer = { text: cleanPhrase(text), tier: 2, cat: 'own', src: 'own' };
    if (draft) patch({ pick: phrase, glyph: [], spares: [] });
    else void startDraft(meId, kind, { ...(base ?? { rid: newId() }), offer: [], pick: phrase }).catch(() => toast('That did not stick. Give it another go.', { tone: 'warn' }));
    setMade(null);
  };
  const redeal = async (free = false): Promise<void> => {
    if (dealing.has(kind)) return;
    dealing.add(kind);
    setBusy(true);
    try {
      if (draft) await skipAll(deck, draft.offer);
      const offer = await dealOffer(deck, categories);
      if (!offer.length) setEmpty(true);
      if (draft && rid) await patchDraft(meId, kind, rid, { offer, rerolled: draft.rerolled || !free ? true : null, pick: null, glyph: [], spares: [], skipped: null, ready: null });
      setMade(null);
    } catch (e) {
      console.warn('[party-emoji] no phrases could be dealt', e);
      toast('The net came up empty. Give it another go.', { tone: 'warn' });
    } finally {
      dealing.delete(kind);
      setBusy(false);
    }
  };
  const compose = (next: { glyph?: string[]; spares?: string[] }): void => {
    if (!current || !draft) return;
    const m: Made = { ...current, ...next };
    setMade(m);
    unsaved.current = m;
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_MS);
    if (!draft.skipped && m.glyph.length + m.spares.length > 0) {
      patch({ skipped: true });
      void skipAll(deck, draft.offer.filter((o) => o.id !== pick?.id));
    }
  };
  const send = async (): Promise<SendResult> => {
    const m = current;
    clearTimeout(timer.current);
    unsaved.current = null;
    return sendDraft(meId, kind, resting, m ? { glyph: m.glyph, spares: m.spares } : undefined);
  };

  return {
    status, draft, offers, resting, busy, glyph: current?.glyph ?? [], spares: current?.spares ?? [],
    pickRests: Boolean(pick?.id && resting.has(pick.id)),
    choose: (o) => {
      setMade(null);
      patch({ pick: o, glyph: [], spares: [] });
    },
    own,
    unpick: () => {
      setMade(null);
      unsaved.current = null;
      patch({ pick: null, glyph: [], spares: [] });
    },
    redeal,
    retry: () => {
      setFailed(false);
      setEmpty(false);
      if (deck.status === 'error') deck.retry();
    },
    compose,
    unpack: () => patch({ ready: null }),
    discard: async () => {
      if (!draft) return;
      unsaved.current = null;
      setMade(null);
      await dropDraft(meId, kind, draft.rid);
      if (!draft.skipped) await skipAll(deck, draft.offer);
    },
    send,
  };
}
