// The reader for two: documents in, one page out (spec 4.4 to 4.6).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { db, now, useDoc } from '@/core/sdk';
import { confirmDialog, toast } from '@/core/ui';
import {
  PartyError, leaveTo, notifyPartner, useFinishReceipt, usePartnerState, useSealedAll, useSealedStep, useSession,
} from '@/kits/party-play-kit';

import { LAUNCH_FRESH_MS, PLACES, placeId } from '../config';
import type { TaleCard } from '../content';
import { otherSeat } from '../logic/resolve';
import { endingsFound, foundFirst, pagesRead } from '../logic/shelf';
import type { TaleSession } from '../logic/shelf';
import { tideAt } from '../logic/text';
import { advanceTo, clampPage, nodeOf, phaseAt, progress, skipTo, walk } from '../logic/walk';
import { PUT_BACK, READER, notice } from '../strings';
import type { Pair, Place, Seat, StopAnswer, Tale } from '../types';
import { endingOf, finishTogether } from './finish';
import type { ReaderModel, StopView } from './model';
import { useLantern } from './useLantern';
import { usePair } from './usePair';
import { usePutBack } from './useStart';
import { useRuns } from './useShelf';

const upTo = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

function pairsOf(all: ReturnType<typeof useSealedAll<StopAnswer>>, mySeat: Seat): { pairs: (Pair | undefined)[]; at: (number | undefined)[] } {
  const pairs: (Pair | undefined)[] = [];
  const at: (number | undefined)[] = [];
  for (const slot of all.revealedSteps) {
    const mine = all.mine.find((e) => e.step === slot);
    const theirs = all.partner.find((e) => e.step === slot);
    if (!mine || !theirs) continue;
    pairs[slot] = mySeat === 'a' ? { a: mine.answer, b: theirs.answer } : { a: theirs.answer, b: mine.answer };
    at[slot] = Math.max(mine.sealedAt, theirs.sealedAt);
  }
  return { pairs, at };
}

/** Whether everything I have sealed is here: before that the tale would seem shorter than it is. */
export function useTogetherReady(session: TaleSession, me: string): boolean {
  const all = useSealedAll<StopAnswer>(session.id);
  const { loading } = useDoc<Place>(PLACES, placeId(session.id, me));
  return !loading && all.mine.length >= (session.sealed[me]?.length ?? 0);
}

export function useReader({ session, tale, card }: { session: TaleSession; tale: Tale; card: TaleCard }): ReaderModel {
  const nav = useNav();
  const { me, partner, other } = usePair();
  const sid = session.id;
  const { markWatched } = useSession(sid);
  const { runs } = useRuns();
  const { creatorSeat, tide } = session.config;
  const seat = session.createdBy === me.id ? creatorSeat : otherSeat(creatorSeat);

  const all = useSealedAll<StopAnswer>(sid);
  const { pairs, at } = useMemo(() => pairsOf(all, seat), [all, seat]);
  const w = useMemo(() => walk(tale, tide, pairs, session.seed), [tale, tide, pairs, session.seed]);

  const { data: stored } = useDoc<Place>(PLACES, placeId(sid, me.id));
  const shown = stored?.shown ?? 0;
  const farthest = stored?.p ?? 0;
  const [view, setView] = useState<number | null>(null);
  const page = clampPage(w, view ?? farthest);

  const save = useCallback((p: number, seen: number) => {
    const known = db.get<Place>(PLACES, placeId(sid, me.id))?.data;
    const next: Place = { sid, p: Math.max(p, known?.p ?? 0), shown: Math.max(seen, known?.shown ?? 0) };
    if (known && known.p === next.p && known.shown === next.shown) return;
    void db.set<Place>(PLACES, placeId(sid, me.id), next, { private: true });
  }, [sid, me.id]);
  const advance = useCallback((to: number): number => {
    const next = advanceTo(w, page, to, shown);
    if (next !== page) { setView(next); save(next, shown); }
    return next;
  }, [w, page, shown, save]);

  // ---- the stop on this page
  const step = useSealedStep<StopAnswer>(sid, w.open?.slot ?? 0);
  const mineSealed = w.open !== undefined && step.mine !== undefined;
  const { phase, slot } = phaseAt(w, page, shown, mineSealed);
  const node = nodeOf(tale, w.path[page] as string);
  const partnerSealed = w.open !== undefined && step.partnerSealed;
  const { state, touch } = usePartnerState(sid, w.open?.slot ?? slot);

  const stop = useMemo((): StopView | undefined => {
    if (slot === undefined) return undefined;
    const known = w.stops.find((s) => s.slot === slot);
    const pair = pairs[slot];
    return {
      slot, kind: node.choices ? 'fork' : 'split', tide: tideAt(tide, w.stops, slot),
      mine: pair ? pair[seat] : step.mine?.answer ?? null, theirs: pair ? pair[otherSeat(seat)] : null,
      ...(known?.how ? { how: known.how } : {}), ...(known?.pick ? { pick: known.pick } : {}),
      ...(at[slot] === undefined ? {} : { sealedAt: at[slot] }),
    };
  }, [slot, w, pairs, node, tide, seat, step.mine, at]);

  const seal = (answer: StopAnswer): void => {
    const second = step.partnerSealed;
    step.seal(answer).then(async () => {
      if (!partner) return;
      const text = second ? notice.reveal(card.title) : notice.waiting(card.title);
      await notifyPartner(session, second ? 'reveal' : 'waiting', text);
    }).catch((err) => console.warn('[party-tales] sealing', err));
  };
  const unseal = (): void => {
    step.unseal().catch((err) => {
      const code = err instanceof PartyError ? err.code : null;
      toast(code === 'offline' ? READER.noSignal : READER.tooLate);
    });
  };

  // ---- a stop has been read past only when the next one is reached: until then there are new pages here for me
  const watched = session.watched[me.id];
  useEffect(() => {
    if (slot === undefined) return;
    const due = upTo(slot).filter((i) => all.revealedSteps.includes(i) && !watched?.includes(i));
    if (due.length) markWatched(due).catch((err) => console.warn('[party-tales] marking pages read', err));
  }, [slot, watched, all.revealedSteps, markWatched]);

  // ---- the ending
  const receipt = useFinishReceipt(sid);
  const people = useMemo(() => {
    const them = Object.keys(session.sealed).find((id) => id !== me.id) ?? other.id;
    return seat === 'a' ? { a: me.id, b: them } : { a: them, b: me.id };
  }, [session.sealed, seat, me.id, other.id]);
  const started = useRef(false);
  const [fresh, setFresh] = useState(false);
  const ended = phase === 'ending';
  useEffect(() => {
    if (!ended || started.current || !partner) return;
    started.current = true;
    setFresh(receipt === undefined);
    finishTogether({ session, tale, card, walk: w, pairs, people, markWatched }).catch((err) => {
      started.current = false; // still on my list of new pages: the next visit tries again
      console.warn('[party-tales] finishing', err);
    });
  }, [ended, partner, receipt, session, tale, card, w, pairs, people, markWatched]);

  const ending = ended ? endingOf(tale, w) : undefined;
  const run = runs.find((r) => r.id === sid);
  const ours = useMemo(() => runs.filter((r) => r.taleId === tale.id), [runs, tale.id]);
  const launch = session.launch;
  const young = now() - session.createdAt < LAUNCH_FRESH_MS;

  // ---- moving
  const lantern = useLantern({ sid, page, place: setView, advance, startOn: launch !== undefined });
  const lit = lantern.view === 'lit';
  const readBefore = useMemo(() => pagesRead(runs.filter((r) => r.id !== sid), tale.id), [runs, sid, tale.id]);
  const beyond = readBefore.has(node.id) ? skipTo(tale, w.path, page, readBefore) : page;

  const giveBack = usePutBack(session);
  const putBack = async (): Promise<void> => {
    if (!await confirmDialog({ title: PUT_BACK.title, body: PUT_BACK.text, confirmLabel: PUT_BACK.yes, cancelLabel: PUT_BACK.no })) return;
    nav.go('/', { replace: true });
    toast(PUT_BACK.done);
    await giveBack();
  };

  const names = useMemo(() => (seat === 'a' ? { a: me.name, b: other.name } : { a: other.name, b: me.name }), [seat, me.name, other.name]);

  return {
    solo: false, id: sid, card, tale, seed: session.seed, me, other, partnerState: state, seat, names, walk: w, pairs, page, node, phase,
    done: progress(tale, w.path, page), partnerSealed, queued: step.delivery === 'queued',
    seal, touch,
    seen: () => { if (slot !== undefined) save(page, slot + 1); },
    turn: () => { if (lit) lantern.tap(); else advance(page + 1); },
    lantern,
    ...(stop ? { stop } : {}),
    ...(step.canUnseal ? { unseal } : {}),
    ...(beyond > page + 1 && phase === 'page' ? { skip: () => { if (lit) lantern.tap(beyond); else advance(beyond); } } : {}),
    ...(ending ? { end: {
      ending, isNew: run ? foundFirst(runs, run) : false, fresh, found: endingsFound(ours, tale.id).size,
      runs: ours, runId: sid,
      ...(receipt ? { rewards: { shells: receipt.shells, pearls: receipt.pearls } } : {}),
      ...(launch && young ? { toMoonpath: () => leaveTo(launch.returnTo) } : {}),
    } } : {}),
    ...(session.status === 'collecting' ? { putBack: () => void putBack().catch((err) => console.warn('[party-tales] putting back', err)) } : {}),
    ...(launch && young && !ending ? { keepForLater: () => leaveTo(launch.returnTo) } : {}),
  };
}
