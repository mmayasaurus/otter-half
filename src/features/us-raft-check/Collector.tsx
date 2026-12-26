// The quiet housekeeping while Raft Check is open (spec 4.9): pays each finished check once, repairs what an
// interrupted tuck-in left behind, and lets topics, used notes and old drafts fade.
import { useEffect, useRef } from 'react';
import type { ReactElement } from 'react';
import { db, useCollection, useConnection } from '@/core/sdk';
import { useMySetting, useSpaceSetting } from '@/core/services';
import { hasMoment, moment } from '@/kits/us-common-kit';
import { useSealedPair } from '@/kits/us-seal-kit';
import { fadedPrep, isFaded, toPay, unstamped } from './logic/chores';
import { DAY_MS } from './logic/ids';
import { HALVES, PREP, SESSIONS, SET_PAID, SPACE_DAY, TOPICS, checkRef, report } from './model';
import { useRaft } from './raft';
import type { HalfBody, PrepDoc, TopicDoc } from './types';

const DRAFT_KEEPS_MS = 21 * DAY_MS;

export function Collector(): ReactElement {
  const { me, partner, profile, checks, pairs, loaded, now, draft, setDraft } = useRaft();
  const topics = useCollection<TopicDoc>(TOPICS);
  const prep = useCollection<PrepDoc>(PREP);
  const [paid, setPaid] = useMySetting<string[]>(SET_PAID, []);
  const [ritualDay, setRitualDay] = useSpaceSetting<number>(SPACE_DAY, 0);
  const { online, syncing } = useConnection();
  const settled = loaded && (!online || !syncing);

  useEffect(() => {
    if (!settled || !partner) return;
    const { together, halves } = toPay(checks, pairs, now);
    for (const c of together) if (!hasMoment('raft-check.together', c.data.week)) moment('raft-check.together', { key: c.data.week, about: checkRef(c.id) });
    const fresh = halves.filter((id) => !paid.includes(id));
    if (fresh.length === 0) return;
    for (const id of fresh) moment('raft-check.half', { key: id });
    setPaid([...paid, ...fresh].slice(-20)).catch(report('remembering a check'));
  }, [settled, partner, checks, pairs, now, paid, setPaid]);

  useEffect(() => {
    if (!settled) return;
    for (const { id, week, n, at } of unstamped(checks, pairs, me.id)) {
      db.merge(SESSIONS, id, { v: 1, week, n, mode: 'own', at: { [me.id]: at } }).catch(report('repairing a check'));
    }
  }, [settled, checks, pairs, me.id]);

  useEffect(() => {
    if (!settled) return;
    const removed = new Set(checks.filter((c) => c.data.deletedAt).map((c) => c.id));
    for (const t of topics.docs) if (t.data && (isFaded(t.data.at, now) || removed.has(t.data.checkId))) db.del(TOPICS, t.id).catch(report('fading a topic'));
    for (const id of fadedPrep(prep.docs, checks, me.id, now)) db.del(PREP, id).catch(report('fading a note'));
  }, [settled, topics.docs, prep.docs, checks, me.id, now]);

  const checkedDraft = useRef(false);
  useEffect(() => {
    if (!settled || checkedDraft.current) return;
    checkedDraft.current = true;
    if (draft && now - draft.at > DRAFT_KEEPS_MS) setDraft(null);
  }, [settled, draft, now, setDraft]);

  useEffect(() => {
    if (settled && profile.jarDay !== ritualDay) setRitualDay(profile.jarDay).catch(report('noting the ritual day'));
  }, [settled, profile.jarDay, ritualDay, setRitualDay]);

  const leftovers = settled ? checks.filter((c) => c.data.deletedAt && pairs.get(c.id)?.mine?.body) : [];
  return <>{leftovers.map((c) => <EmptyMine key={c.id} id={c.id} />)}</>;
}

/** The check was removed for both; my half empties itself from my own phone. */
function EmptyMine({ id }: { id: string }): null {
  const { removeMine, state } = useSealedPair<HalfBody>(HALVES, id);
  const tried = useRef(false);
  useEffect(() => {
    if (!state.ready || !state.mine?.body || tried.current) return;
    tried.current = true;
    removeMine().catch(() => {
      tried.current = false; // out of range: the next change tries again
    });
  }, [state, removeMine]);
  return null;
}
