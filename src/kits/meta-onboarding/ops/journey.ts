// Opening crates and latching planks (spec 4.7, 4.8).
import { CRATES, crateDef } from '../content/crates';
import { COLL, JOURNEY_ID, crateDocId, type JourneyDoc, type PlanksDoc } from '../docs';
import { deriveCrates, journeyDayOf } from '../logic/journey';
import { isBuilt, latch, visiblePlanks, type PlankFacts } from '../logic/planks';
import { partnerIn } from '../logic/pairing';
import type { Env, RaftInfo } from '../ports';
import { news } from '../strings';
import type { Crate, RewardReceipt } from '../types';
import { NOTHING, isOffline } from './basket';
import { crateOpen, journeyDoc, mergeMine, myDoc, planksDoc, quietly } from './store';

export function openersOf(env: Env, raft: RaftInfo): Map<string, string[]> {
  return new Map(CRATES.map((c) => [c.id, raft.members.filter((m) => crateOpen(env, c.id, m.id)).map((m) => m.id)]));
}

function crates(env: Env, raft: RaftInfo): Crate[] {
  const today = env.days.today();
  return deriveCrates({
    journeyDay: journeyDayOf(env.days.dayOf(raft.createdAt), today, env.days.diff),
    today, me: raft.me, opened: openersOf(env, raft),
    lastSpotlightDay: myDoc(env, raft.me).lastSpotlightDay, features: new Set(),
  });
}

async function unpack(env: Env, raft: RaftInfo, id: string): Promise<RewardReceipt> {
  if (!crateDef(id) || crateOpen(env, id, raft.me)) return NOTHING;
  await env.docs.set(COLL.crates, crateDocId(id, raft.me), { crateId: id, memberId: raft.me });
  let receipt = NOTHING;
  await quietly('crate pair', async () => {
    receipt = await env.money.pairHalf('pair.crate', `crate:${id}`);
  });
  return receipt;
}

/**
 * Counts and tells every crate both have opened, once per Raft. Read from the documents rather than from who came
 * second: two phones opening the same crate at once each believe they were first.
 */
export async function settleCrates(env: Env, raft: RaftInfo): Promise<void> {
  const partner = partnerIn(raft);
  if (!partner) return;
  const both = CRATES.filter((c) => crateOpen(env, c.id, raft.me) && crateOpen(env, c.id, partner.id));
  const known = journeyDoc(env)?.bothOpened ?? {};
  if (both.every((c) => known[c.id])) return;
  let fresh: typeof both = [];
  await env.docs.update<JourneyDoc>(COLL.journey, JOURNEY_ID, (cur) => {
    fresh = both.filter((c) => !cur?.bothOpened?.[c.id]);
    if (fresh.length === 0) return undefined;
    return { ...(cur ?? { v: 1, startedAt: raft.createdAt }), bothOpened: { ...cur?.bothOpened, ...Object.fromEntries(fresh.map((c) => [c.id, true as const])) } };
  });
  if (fresh.length === 0) return;
  env.news.bump('crates-both', fresh.length);
  for (const { id, title } of fresh) {
    await quietly('crate feed line', () => env.news.post({
      kind: 'crate.opened', weight: 1, icon: '📦', link: '/welcome/crates', dedupeKey: 'crates', sourceId: `crate:${id}`,
      line: news('feed.crate', { title: title.replace(/^The /, 'the ') }), lineMany: news('feed.crate.many', { n: '{n}' }),
    }));
  }
}

async function noteIfDone(env: Env, raft: RaftInfo): Promise<void> {
  if (CRATES.every((c) => crateOpen(env, c.id, raft.me))) await mergeMine(env, raft.me, { allOpenDay: env.days.today() });
}

/** Opening alone pays nothing; the receipt carries a Pearl only when this was the second half. */
export async function openCrate(env: Env, id: string): Promise<RewardReceipt> {
  const raft = env.identity.raft();
  if (!raft) return NOTHING;
  const wasSpotlight = crates(env, raft).some((c) => c.id === id && c.spotlight);
  const receipt = await unpack(env, raft, id);
  if (wasSpotlight) await mergeMine(env, raft.me, { lastSpotlightDay: env.days.today() });
  if (receipt !== NOTHING) await noteIfDone(env, raft);
  await countCrates(env, raft);
  return receipt;
}

export async function openAllCrates(env: Env): Promise<RewardReceipt> {
  const raft = env.identity.raft();
  if (!raft) return NOTHING;
  let sum = NOTHING;
  for (const crate of CRATES) {
    const r = await unpack(env, raft, crate.id);
    sum = { ...sum, pearls: sum.pearls + r.pearls, bondXp: sum.bondXp + r.bondXp, levelUp: r.levelUp ?? sum.levelUp };
  }
  await mergeMine(env, raft.me, { lastSpotlightDay: env.days.today() });
  await noteIfDone(env, raft);
  await countCrates(env, raft);
  return sum;
}
/** At sea it waits for ops/settle.ts, on whichever phone is back first. */
async function countCrates(env: Env, raft: RaftInfo): Promise<void> {
  await settleCrates(env, raft).catch((error: unknown) => { if (!isOffline(error)) throw error; });
}

// ---- planks ------------------------------------------------------------------------------------------------------

/** Writes down what is newly true on this phone, then checks whether that finished the Raft. */
export async function latchPlanks(env: Env, facts: PlankFacts, grantItem?: (ref: string, to: string) => Promise<void>): Promise<void> {
  const raft = env.identity.raft();
  if (!raft) return;
  const patch = latch(planksDoc(env, raft.me), facts);
  if (patch) {
    await env.docs.merge(COLL.planks, raft.me, patch satisfies Partial<PlanksDoc>);
  }
  const laid = planksDoc(env, raft.me);
  const mine = myDoc(env, raft.me);
  if (laid?.firstTouch && !mine.touchPaid && await quietly('first hello', () => env.money.grant('milestone.first-touch', 'first-touch'))) {
    await mergeMine(env, raft.me, { touchPaid: true });
  }
  if (laid?.charm && !mine.charmGiven && grantItem && await quietly('charm item', () => grantItem('meta.charm.raft-key', raft.me))) {
    await mergeMine(env, raft.me, { charmGiven: true });
  }
  await celebrateBuilt(env, raft);
}

async function celebrateBuilt(env: Env, raft: RaftInfo): Promise<void> {
  const partner = partnerIn(raft);
  if (!partner) return;
  const mine = planksDoc(env, raft.me);
  const theirs = planksDoc(env, partner.id);
  if (mine?.charm && theirs?.charm && !myDoc(env, raft.me).charmsPlayed) {
    await mergeMine(env, raft.me, { charmsPlayed: true });
    await quietly('charms feed line', () => env.news.post({ kind: 'raft.charms', weight: 1, icon: '🗝️', sourceId: 'charms', line: news('feed.charms') }));
  }
  if (!isBuilt(visiblePlanks(mine, theirs, true), true)) return;
  if (!myDoc(env, raft.me).builtPaid && await quietly('built reward', () => env.money.grant('milestone.raft-built', `${raft.id}:${raft.me}`))) {
    await mergeMine(env, raft.me, { builtPaid: true });
  }
  if (journeyDoc(env)?.raftBuiltAt) return;
  let first = false;
  await quietly('built mark', () => env.docs.update<JourneyDoc>(COLL.journey, JOURNEY_ID, (cur) => {
    first = !cur?.raftBuiltAt;
    return first ? { ...(cur ?? { v: 1, startedAt: raft.createdAt }), raftBuiltAt: env.device.now() } : undefined;
  }));
  if (!first) return;
  env.news.bump('raft-built');
  await quietly('built feed line', () => env.news.post({ kind: 'raft.built', weight: 2, icon: '🛟', link: '/', sourceId: 'raft-built', line: news('feed.built') }));
}
