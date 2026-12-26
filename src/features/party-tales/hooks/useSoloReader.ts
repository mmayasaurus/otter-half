// The same reader with Barnacle in the other chair (spec 3.12 and 4.12). One private document, no session.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { db } from '@/core/sdk';
import { barnacle, useFinishReceipt } from '@/kits/party-play-kit';
import { SOLO } from '../config';
import type { TaleCard } from '../content';
import { otherSeat } from '../logic/resolve';
import { endingsFound } from '../logic/shelf';
import { soloWalk } from '../logic/solo';
import { tideAt } from '../logic/text';
import { advanceTo, clampPage, nodeOf, phaseAt, progress, skipTo } from '../logic/walk';
import type { SoloRecord, SoloRun, StopAnswer, Tale } from '../types';
import { endingOf, finishSolo } from './finish';
import type { ReaderModel, StopView } from './model';
import { BARNACLE, usePair } from './usePair';
import { useSoloRuns } from './useShelf';

const NOTHING = (): void => undefined;

export function useSoloReader({ run, tale, card }: { run: SoloRecord; tale: Tale; card: TaleCard }): ReaderModel {
  const { me } = usePair();
  const { finished } = useSoloRuns();
  const { id, seat, seed, answers, p, shown } = run;
  const { walk: w, pairs } = useMemo(() => soloWalk(tale, { seat, seed, answers }, barnacle.pick), [tale, seat, seed, answers]);
  const page = clampPage(w, p);
  const { phase, slot } = phaseAt(w, page, shown, false);
  const node = nodeOf(tale, w.path[page] as string);

  const save = useCallback((patch: Partial<SoloRun>) => void db.merge(SOLO, id, { ...patch }, { private: true }), [id]);
  const advance = (to: number): void => {
    const next = advanceTo(w, page, to, shown);
    if (next !== page) save({ p: next });
  };

  const stop = useMemo((): StopView | undefined => {
    if (slot === undefined) return undefined;
    const known = w.stops.find((s) => s.slot === slot);
    const pair = pairs[slot];
    return {
      slot, kind: node.choices ? 'fork' : 'split', tide: tideAt(seat, w.stops, slot),
      mine: pair ? pair[seat] : null, theirs: pair ? pair[otherSeat(seat)] : null,
      ...(known?.how ? { how: known.how } : {}), ...(known?.pick ? { pick: known.pick } : {}),
    };
  }, [slot, w, pairs, node, seat]);

  const receipt = useFinishReceipt(`solo.${id}`);
  const started = useRef(false);
  const [fresh, setFresh] = useState(false);
  const ended = phase === 'ending';
  useEffect(() => {
    if (!ended || started.current) return;
    started.current = true;
    setFresh(receipt === undefined);
    finishSolo(run, tale, w, me.id).catch((err) => {
      started.current = false;
      console.warn('[party-tales] finishing with Barnacle', err);
    });
  }, [ended, receipt, run, tale, w, me.id]);

  // Finished runs keep only my votes, so their pages are walked again.
  const mine = useMemo(() => finished.filter((r) => r.taleId === tale.id)
    .map((r) => ({ id: r.id, taleId: r.taleId, endingId: r.endingId, at: r.at, path: soloWalk(tale, r, barnacle.pick).walk.path })), [finished, tale]);
  const readBefore = useMemo(() => new Set(mine.filter((r) => r.id !== id).flatMap((r) => r.path)), [mine, id]);
  const beyond = readBefore.has(node.id) ? skipTo(tale, w.path, page, readBefore) : page;
  const ending = ended ? endingOf(tale, w) : undefined;
  const first = ending ? [...mine].reverse().find((r) => r.endingId === ending.id) : undefined;

  const names = useMemo(() => (seat === 'a' ? { a: me.name, b: BARNACLE.name } : { a: BARNACLE.name, b: me.name }), [seat, me.name]);

  return {
    solo: true, id, card, tale, seed, me, other: BARNACLE, seat, names, walk: w, pairs, page, node, phase,
    done: progress(tale, w.path, page), partnerSealed: false, queued: false, touch: NOTHING,
    seal: (answer: StopAnswer) => { if (slot === answers.length) save({ answers: [...answers, answer] }); },
    seen: () => { if (slot !== undefined) save({ shown: slot + 1 }); },
    turn: () => advance(page + 1),
    ...(stop ? { stop } : {}),
    ...(beyond > page + 1 && phase === 'page' ? { skip: () => advance(beyond) } : {}),
    ...(ending ? { end: {
      ending, isNew: first?.id === id, fresh, found: endingsFound(mine, tale.id).size, runs: mine, runId: id,
      ...(receipt ? { rewards: { shells: receipt.shells, pearls: receipt.pearls } } : {}),
    } } : {}),
  };
}
