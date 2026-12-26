// The tally of a fight, and the Splices that were new in it. Either phone writes the same words, so nobody has to go first.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { localDay } from '@/core/days';
import { db, now, useCollection } from '@/core/sdk';
import { XP_REWARD, type CallingId, type ContentIndex, type Id } from '@/kits/rpg-engine';
import { spliceName } from '@/kits/rpg-content';
import { rpg, rpgLinks, rpgMoments, type RunDoc } from '@/kits/rpg-save';
import { exchangeKey, newSpliceKey, talliesOf, tallyOf } from '../logic/finish';
import { spliceId } from '../logic/splice';
import type { ExchangeTally, ExchangeView, FightDoc, SignalsDoc } from '../logic/types';

import { say, T } from '../strings';
import { SIGNALS } from './useSignals';

export const FIGHTS = 'rpg-battle.fights';
const WEEK_MS = 7 * 24 * 3600_000;
const SWEEP = 20;
const WAIT_MS = 600;

const quietly = (work: Promise<unknown>): void => { work.catch(() => undefined); };
export const nameOfSplice = (c: ContentIndex, id: Id): string => {
  const [opener, finisher] = id.split('-') as [CallingId, CallingId];
  return c.has('calling', opener) && c.has('calling', finisher) ? spliceName(c, opener, finisher) : id;
};

/** Writes a Splice down once for the couple: the journal, five XP, a line in the Yarn, a line for the feed. */
export async function discoverSplice(run: RunDoc, id: Id, c: ContentIndex, chapterId: Id): Promise<boolean> {
  const { first } = await rpg.discover('splice', id, 'both');
  if (!first) return false;
  const name = nameOfSplice(c, id);
  await db.merge<FightDoc>(FIGHTS, run.id, { v: 1, runId: run.id, at: now(), [newSpliceKey(id)]: true });
  quietly(rpg.grant({ xp: XP_REWARD.firstSplice }, `splice.${id}`));
  quietly(rpg.say({ by: 'both', kind: 'splice.first', chapterId, data: { name: id, runId: run.id } }));
  quietly(rpgMoments.post('splice', say(T.feedSplice, { name }), { weight: 2, dedupeKey: `rpg.splice.${localDay()}`, link: rpgLinks.yarn() }));
  return true;
}
/** Both of the pair's own Splices are in the journal. */
export const bookIsFull = (found: Readonly<Record<Id, unknown>>, a: CallingId | undefined, b: CallingId | undefined): boolean =>
  Boolean(a && b && found[spliceId(a, b)] && found[spliceId(b, a)]);

export interface FightsView {
  loading: boolean; doc: FightDoc | undefined;
  tallies: ExchangeTally[];
  /** Id of a Splice in this exchange that the couple had never done. `undefined`: the other phone is still looking it up. */
  firstSplice: Id | null | undefined;
}

export function useFights(run: RunDoc | undefined, x: ExchangeView | null, c: ContentIndex | null, me: string, chapterId: Id): FightsView {
  const { docs, loading } = useCollection<FightDoc>(FIGHTS);
  const runId = run?.id;
  const doc = docs.find((d) => d.id === runId)?.data;
  const battle = run?.battle;

  const inHand = useMemo(
    () => (battle && c && battle.lastEvents.length ? { from: battle.lastFrom, tally: tallyOf(battle.lastEvents, battle.state, c) } : undefined),
    [battle, c],
  );
  const tallies = useMemo(() => talliesOf(doc, inHand), [doc, inHand]);

  // the tally goes in the moment an exchange is there, before anything is shown
  const key = inHand && exchangeKey(inHand.from);
  const written = Boolean(key && doc?.[key]);
  useEffect(() => {
    if (!runId || !inHand || !key || written || loading) return;
    quietly(db.merge<FightDoc>(FIGHTS, runId, { v: 1, runId, at: now(), [key]: inHand.tally }));
  }, [runId, inHand, key, written, loading]);

  // the phone that opened the round looks its Splices up; the other one waits a moment for the answer
  const spliced = x ? tallyFor(x, c)?.splices[0] : undefined;
  const mine = battle?.resolvedBy === me;
  const asked = useRef('');
  const [settled, setSettled] = useState('');
  const xKey = x?.key ?? '';
  useEffect(() => {
    if (!run || !c || !spliced || asked.current === xKey) return undefined;
    asked.current = xKey;
    if (!mine) {
      const timer = setTimeout(() => setSettled(xKey), WAIT_MS);
      return () => {
        clearTimeout(timer);
        asked.current = '';
      };
    }
    const work = discoverSplice(run, spliced, c, chapterId).catch(() => false);
    void work.then(() => setSettled(xKey));
    return undefined;
  }, [run, c, spliced, mine, xKey, chapterId]);

  // a week later nobody needs the tally any more
  const swept = useRef(false);
  useEffect(() => {
    if (loading || swept.current) return;
    swept.current = true;
    const old = docs.filter((d) => d.id !== runId && now() - d.data.at > WEEK_MS).slice(0, SWEEP);
    for (const d of old) quietly(db.del(FIGHTS, d.id));
  }, [docs, loading, runId]);

  const earlier = x && doc ? Object.entries(doc).some(([k, v]) => /^x\d+$/.test(k) && Number(k.slice(1)) < x.from && (v as ExchangeTally).splices.includes(spliced ?? '')) : false;
  const isNew = Boolean(spliced && doc?.[newSpliceKey(spliced)] && !earlier);
  const firstSplice = !spliced || earlier ? null : isNew ? spliced : settled === xKey ? null : undefined;
  return useMemo(() => ({ loading, doc, tallies, firstSplice }), [loading, doc, tallies, firstSplice]);
}
const tallyFor = (x: ExchangeView, c: ContentIndex | null): ExchangeTally | undefined => (c ? tallyOf(x.events, x.end, c) : undefined);

/** Both Signals of a fight that is over. */
export const useDropSignals = (): ((runId: string) => void) => {
  const { docs } = useCollection<SignalsDoc>(SIGNALS);
  return useCallback((runId: string) => {
    for (const d of docs) if (d.data.runId === runId) quietly(db.del(SIGNALS, d.id));
  }, [docs]);
};
