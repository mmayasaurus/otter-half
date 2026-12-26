// The card in my hand: dealing, passing, swapping. This module writes all of it to one private document that is always
// replaced as a whole, so nothing of ours can tell how many cards went by. The deck kit does keep its shared tally of dealt
// cards, without a name (README, Known gaps).
import { useCallback, useEffect, useRef, useState } from 'react';
import { haptics, sfx } from '@/core/fx';
import { newId, useMe } from '@/core/sdk';
import { toast } from '@/core/ui';
import { useComfort, useDeck, useTonight } from '@/kits/party-deck-kit';
import { barnacle } from '@/kits/party-play-kit';
import { dealFilter, drawCard, otterWeights, type Hand } from '../deal';
import { daresDeck, sharesDeck } from '../decks';
import type { DsConfig, DsState, Kind, Seat } from '../game';
import { line as hostLine } from '../lines';
import type { Draft, Signal } from '../model';
import { draftId, dropDraft, forgetPhoto, putDraft, useDraft } from '../store';
import { useFilters } from '../parts/controls';

export interface TakeOpts {
  /** The card going back to the deck. */
  back?: Draft;
  /** It may not be dealt again (retired or resting); no skip. */
  gone?: Draft;
  say?: string;
}

export function useHand(i: { gameId: string | null; config: DsConfig; state: DsState; mySeat: Seat; signal?: Signal }) {
  const { gameId, config, state, mySeat, signal } = i;
  const me = useMe();
  const key = draftId(gameId ?? 'new', me.id);
  const { draft: stored, loading } = useDraft(key);
  const draft = stored && stored.turn === state.n + 1 ? stored : undefined;
  const shares = useDeck(sharesDeck);
  const dares = useDeck(daresDeck);
  const { tonight, isSet } = useTonight();
  const { heatCap } = useComfort();
  const [filters] = useFilters();
  const [empty, setEmpty] = useState<Kind | null>(null);
  const [line, setLine] = useState<string | null>(null);
  const [entrance, setEntrance] = useState<'deal' | 'slide'>('deal');
  const [flip, setFlip] = useState<Kind | null>(null);
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const warmOn = config.warm && heatCap >= 2 && !signal?.warmRest;
  const handFor = useCallback((kind: Kind): Hand => (kind === 'share' ? shares : dares) as Hand, [shares, dares]);

  const takeRaw = async (kind: Kind, opts: TakeOpts): Promise<void> => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    try {
      const old = opts.back ?? opts.gone;
      forgetPhoto(old);
      if (opts.back) await handFor(opts.back.kind).skip(opts.back.cardId);
      const filter = dealFilter(kind, filters, {
        turnNo: state.n + 1, warmOn, quiet: config.warm, onePhone: false, launchFilter: config.deal,
      });
      const drawn = await drawCard(handFor(kind), kind, filter,
        { me: me.id, place: isSet ? tonight.setting : 'apart', notThis: old?.cardId });
      setLine(opts.say ?? null);
      if (!drawn) {
        setEmpty(kind);
        await dropDraft(key);
        return;
      }
      setEmpty(null);
      setEntrance(old ? 'slide' : 'deal');
      sfx.play(old ? 'slide' : 'flip');
      haptics.light();
      await putDraft(key, { v: 1, turn: state.n + 1, ...drawn, ...(gameId === null ? { pending: { config } } : {}) });
    } catch (err) {
      console.warn('[party-dare-share] no card came', err);
      toast('The deck would not open. Try again.', { key: 'ds-deck' });
    } finally {
      working.current = false;
      setBusy(false);
    }
  };
  // Timers and handlers of an earlier render must deal with today's filters.
  const latest = useRef(takeRaw);
  useEffect(() => { latest.current = takeRaw; });
  const take = useCallback((kind: Kind, opts: TakeOpts = {}) => latest.current(kind, opts), []);

  const askOtter = () => {
    if (flip || working.current) return;
    const kind = barnacle.pick<Kind>(newId(), ['share', 'dare'], otterWeights(state.log, mySeat));
    setFlip(kind);
  };
  const otterDone = useCallback((kind: Kind) => {
    void latest.current(kind, { say: hostLine(`otter.${kind}`, newId()) }).finally(() => setFlip(null));
  }, []);

  const pass = (held: Draft) => take(held.kind, { back: held, say: hostLine('pass', newId()) });
  const swap = (held: Draft) => take(held.kind === 'share' ? 'dare' : 'share', { back: held });
  /** Put the card back and hold nothing. */
  const letGo = async (): Promise<void> => {
    if (!stored) return;
    forgetPhoto(stored);
    await dropDraft(key);
    await handFor(stored.kind).skip(stored.cardId).catch(() => undefined);
  };

  const status = shares.status === 'error' || dares.status === 'error' ? 'error'
    : shares.status === 'ready' && dares.status === 'ready' ? 'ready' : 'loading';
  return {
    key, draft, stored, loading, empty, setEmpty, line, entrance, busy, status, warmOn, flip,
    retry: () => { shares.retry(); dares.retry(); }, take, askOtter, otterDone, pass, swap, letGo,
    completed: shares.justCompletedCycle ? sharesDeck : dares.justCompletedCycle ? daresDeck : null,
  };
}
export type HandState = ReturnType<typeof useHand>;
