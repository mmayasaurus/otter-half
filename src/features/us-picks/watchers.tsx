// The quiet helpers of every route (spec 4.12): they finish what two halves have settled, thank you both, and tidy up.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { db, now, useCollection, useConnection } from '@/core/sdk';
import { notify, useInbox } from '@/core/services';
import { moment } from '@/kits/us-common-kit';
import { useBlindMatch, useSealedPair } from '@/kits/us-seal-kit';
import { act, later, pickLink, pickRef, saveSlip, type Order } from './data';
import { usePicks, useWorld } from './hooks';
import { planCredits, planTidy } from './logic/credit';
import { createSettler, sameIds, type Settler } from './logic/settle';
import {
  FEATURE, PICKS, RANKS, SETS, SETTLE_MS, SLIPS, VOTES, type DraftSlip, type OptId, type Pick, type SavedSet, type SetDoc, type SlipDoc,
} from './types';

const TRY_AGAIN_MS = 4_000;
const bothIn = (p: Pick): boolean => Object.keys(p.halves?.[p.stage] ?? {}).length >= 2;

export function Watchers(): ReactElement {
  const { picks } = usePicks();
  const { online } = useConnection();
  const ready = picks.filter((p) => p.status === 'open' && !p.deletedAt && bothIn(p));
  return (
    <>
      <Credit picks={picks} />
      <Tidy />
      {online && ready.map((p) => (p.stage === 'swipe' ? <ResolveSwipe key={p.id} pick={p} /> : p.stage === 'runoff' ? <ResolveRunoff key={`${p.id}:r`} pick={p} /> : null))}
    </>
  );
}

/** Calls `run` once now, and again a little later for as long as it says that it did not work out. */
function useUntilDone(run: (() => Promise<boolean>) | null): void {
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  const go = run !== null;
  useEffect(() => {
    if (!go) return;
    let over = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = async (): Promise<void> => {
      const done = (await latest.current?.()) ?? true;
      if (!done && !over) timer = setTimeout(() => void attempt(), TRY_AGAIN_MS);
    };
    void attempt();
    return () => {
      over = true;
      clearTimeout(timer);
    };
  }, [go]);
}

interface Matches { main: OptId[]; near: OptId[] }
const sameMatches = (a: Matches, b: Matches): boolean => sameIds(a.main, b.main) && sameIds(a.near, b.near);

/** Spec 4.5: fresh votes from the server first, then until the kit has been quiet about matches for a moment. */
function ResolveSwipe({ pick }: { pick: Pick }): null {
  const { me, partner } = useWorld();
  const main = useBlindMatch(VOTES, pick.id, pick.order);
  const near = useBlindMatch(VOTES, `${pick.id}-near`, pick.order);
  const [fresh, setFresh] = useState(false);
  const [settled, setSettled] = useState<Matches | null>(null);
  useUntilDone(fresh ? null : async () => {
    const ok = await db.refresh(VOTES).catch(() => false);
    if (ok) setFresh(true);
    return ok;
  });
  const settler = useRef<Settler<Matches> | null>(null);
  useEffect(() => {
    settler.current = createSettler(SETTLE_MS, sameMatches, setSettled);
    return () => settler.current?.stop();
  }, []);
  const ready = fresh && main.ready && near.ready;
  useEffect(() => {
    settler.current?.push(ready ? { main: main.matches, near: near.matches } : null);
  }, [ready, main.matches, near.matches]);
  useUntilDone(settled && (async () => {
    const outcome = await act({ me, partner }, pick.id, { type: 'resolve-swipe', ...settled }, { quiet: true });
    return outcome === 'won' || outcome === 'lost';
  }));
  return null;
}

/** Spec 4.6: as soon as this phone may read both orders. */
function ResolveRunoff({ pick }: { pick: Pick }): null {
  const { me, partner } = useWorld();
  const { state } = useSealedPair<Order>(RANKS, `${pick.id}-r`, { lapseHours: null });
  const a = state.mine?.body?.order;
  const b = state.theirs?.body?.order;
  useUntilDone(a && b ? async () => {
    const outcome = await act({ me, partner }, pick.id, { type: 'resolve-runoff', a, b }, { quiet: true });
    return outcome === 'won' || outcome === 'lost';
  } : null);
  return null;
}

/** One pick at a time, oldest first; the first three of my day pay. Waits until this phone knows what I was paid for. */
function Credit({ picks }: { picks: readonly Pick[] }): null {
  const { me, today } = useWorld();
  const { online } = useConnection();
  const { docs } = useCollection<SlipDoc>(SLIPS);
  const { docs: kept } = useCollection<Pick>(PICKS);
  const [current, setCurrent] = useState(false);
  const given = useRef(new Set<string>());
  useUntilDone(!current && online ? async () => {
    const ok = await db.refresh(SLIPS).catch(() => false);
    if (ok) setCurrent(true);
    return ok;
  } : null);
  const unsure = useMemo(() => new Set(kept.filter((d) => d.pending).map((d) => d.id)), [kept]); // the server may still say no
  const next = useMemo(
    () => (current ? planCredits(picks.filter((p) => !unsure.has(p.id)), new Map(docs.map((d) => [d.id, d.data])), me.id, today, now())[0] : undefined),
    [current, picks, unsure, docs, me.id, today],
  );
  useEffect(() => {
    if (!next || given.current.has(next.pick.id)) return;
    given.current.add(next.pick.id);
    moment('pick.decided', { key: next.pick.id, about: pickRef(next.pick), quiet: !next.paid });
    saveSlip(next.pick.id, me.id, { creditDay: today, paid: next.paid });
  }, [next, me.id, today]);
  return null;
}

let tidied = false;
/** Once per start of the app, when the first screen has had its moment. */
function Tidy(): null {
  const { me } = useWorld();
  const { online } = useConnection();
  useEffect(() => {
    if (tidied || !online) return;
    const timer = setTimeout(() => {
      tidied = true;
      later(tidyUp(me.id));
    }, 6_000);
    return () => clearTimeout(timer);
  }, [me.id, online]);
  return null;
}
async function tidyUp(me: string): Promise<void> {
  const current = await Promise.all([PICKS, SETS, SLIPS].map((c) => db.refresh(c)));
  if (!current.every(Boolean)) return; // a slip may only look orphaned because its pick has not arrived yet
  const picks = db.list<Pick>(PICKS).map((d): Pick => ({ ...d.data, id: d.id }));
  const sets = db.list<SetDoc>(SETS).map((d): SavedSet => ({ ...d.data, id: d.id }));
  const slips = db.list<SlipDoc | DraftSlip>(SLIPS).map((d) => d.id);
  const plan = planTidy(picks, sets, slips, me, now());
  for (const [coll, ids] of [[PICKS, plan.picks], [SETS, plan.sets], [SLIPS, plan.slips]] as const) for (const id of ids) await db.del(coll, id);
}

/** While a pick is on screen its inbox line has done its work, whichever key it came under. */
export function useNoticesSeen(pickId: string): void {
  const { items } = useInbox();
  const here = pickLink(pickId);
  const keys = items.filter((i) => i.feature === FEATURE && i.link === here && i.key).map((i) => i.key).join('\n');
  useEffect(() => {
    if (!keys) return;
    const clear = (): void => {
      if (document.visibilityState === 'visible') for (const key of keys.split('\n')) later(notify.clear(key, { who: 'me' }));
    };
    clear();
    document.addEventListener('visibilitychange', clear);
    return () => document.removeEventListener('visibilitychange', clear);
  }, [keys]);
}
