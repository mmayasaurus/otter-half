// Everything that writes. Three documents are decided by compare-and-set (the dock, the settle, the reveal); every
// payment and item that follows carries its own key, so running any of this twice gives nothing twice.
import { ConflictError, OfflineError, db, newId, now, session } from '@/core/sdk';
import type { BatchOp, Json } from '@/core/sdk';
import { day, notify, rewards, stats } from '@/core/services';
import type { GrantReceipt } from '@/core/services';
import { logCare, setWhereabouts, spendWarmth } from '@/kits/pet-cove-kit';
import type { CareKind } from '@/kits/pet-cove-kit';
import { findItems, getOwned, grantItem, owns, pickUnowned, setMeta } from '@/kits/pet-goods-kit';
import type { ItemId } from '@/kits/pet-goods-kit';
import { nudgeTraits } from '@/kits/pet-otter-kit';
import type { OtterProfile } from '@/kits/pet-otter-kit';
import {
  commitStory, composeVoyageStory, coveSeason, crewMember, fillBlank, loadWorldPack, storyTide, timeOfDay,
} from '@/kits/pet-world-kit';
import type { Discovery, Hemisphere, Reply, StoryInputs, WorldPack } from '@/kits/pet-world-kit';
import type {
  CrewSeat, DockDoc, Granted, Loot, MemberId, ReplyDoc, SeatHow, StandIn, VoyageDoc, VoyageId,
} from '../types';
import { REWARD_REASON } from '../content/copy';
import { berthOf, makeVoyageId, planBoarding, replyId, voyageColl } from '../logic/boarding';
import type { BoardChoice } from '../logic/boarding';
import { FEATURE, VOYAGE } from '../logic/config';
import { claimPearlDay, planLoot, rewardRow, sideEarned, sideGift } from '../logic/loot';
import { crewIds } from '../logic/phase';
import { postcardLines, postcardMeta, revealDecision } from '../logic/reveal';
import { noticeKey, notices, postReturn } from './notices';
import { blankFor, discoveryOf, placeOf } from './places';
import { DOCK, DOCK_ID, REPLIES, repliesOf } from './store';

/** Thrown inside `db.update` to leave the document as it is, so that the caller can tell a change from none. */
class Skip extends Error {}

/** Compare-and-set on a voyage. `fn` returns the changed voyage, or null to leave it alone. True = we changed it. */
async function change(id: VoyageId, fn: (cur: VoyageDoc) => VoyageDoc | null): Promise<boolean> {
  try {
    await db.update<VoyageDoc>(voyageColl(id), id, (cur) => {
      const next = cur ? fn(cur) : null;
      if (!next) throw new Skip();
      return next;
    });
    return true;
  } catch (e) {
    if (e instanceof Skip) return false;
    throw e;
  }
}
const patch = (id: VoyageId, p: object): Promise<unknown> => db.merge(voyageColl(id), id, p);
const read = (id: VoyageId): VoyageDoc | undefined => db.get<VoyageDoc>(voyageColl(id), id)?.data ?? undefined;
const mySeat = (id: VoyageId, me: MemberId, p: Partial<CrewSeat>): Promise<unknown> => patch(id, { crew: { [me]: p } });

const people = (): { me: MemberId; partner: MemberId | undefined } => {
  const { me, partner } = session.get();
  if (!me) throw new Error('pet-voyages: nobody is signed in');
  return { me: me.id, partner: partner?.id };
};

/** One run at a time per name on this phone; a second caller joins the first. */
const running = new Map<string, Promise<unknown>>();
function once<T>(name: string, run: () => Promise<T>): Promise<T> {
  const there = running.get(name) as Promise<T> | undefined;
  if (there) return there;
  const p = run().finally(() => running.delete(name));
  running.set(name, p);
  return p;
}
/** For follow-ups nobody is waiting on. Being offline is no news; anything else belongs in the console. */
export function quietly(p: Promise<unknown>): void {
  p.catch((e: unknown) => {
    if (!(e instanceof OfflineError) && !(e instanceof ConflictError)) console.warn('[pet-voyages]', e);
  });
}

// ---- boarding ------------------------------------------------------------------------------------------------

export interface BoardOpts { hemisphere: Hemisphere; speed: number; tellPartner: boolean; otterName: string }
export type BoardResult =
  | { ok: true; id: VoyageId; how: SeatHow }
  | { ok: false; why: 'away' | 'gone' | 'offline' | 'warmth' | 'busy' };

const MAX_TRIES = 5;

export const board = (choice: BoardChoice, opts: BoardOpts): Promise<BoardResult> => once('board', () => boardNow(choice, opts));

async function boardNow(choice: BoardChoice, opts: BoardOpts): Promise<BoardResult> {
  const { me, partner } = people();
  await db.load(DOCK);
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const at = now();
    const dockDoc = db.get<DockDoc>(DOCK, DOCK_ID);
    const target = choice.kind === 'launch' ? berthOf(dockDoc?.data, partner, at)?.voyageId : choice.voyageId;
    if (target) await db.load(voyageColl(target));
    const doc = target ? db.get<VoyageDoc>(voyageColl(target), target) : undefined;
    const plan = planBoarding(dockDoc?.data, doc?.data, me, partner ?? null, choice, at, opts.speed);
    if (plan.kind === 'blocked') return { ok: false, why: plan.why };

    const id = plan.kind === 'join' ? plan.berth.voyageId : makeVoyageId(at, newId());
    const berth = { ...plan.berth, voyageId: id };
    const dock: DockDoc = { ...dockDoc?.data, v: 1, berths: { ...dockDoc?.data?.berths, [me]: berth } };
    const ops: BatchOp[] = [
      { op: 'set', coll: DOCK, id: DOCK_ID, data: dock as unknown as Json, opts: { ifRev: dockDoc?.rev ?? 0 } },
    ];
    if (plan.kind === 'join') {
      ops.push({ op: 'merge', coll: voyageColl(id), id, patch: { crew: { [me]: plan.seat } } as unknown as Json, opts: { ifRev: doc?.rev ?? 0 } });
    } else {
      const voyage = newVoyage(berth, plan.seat, me, at, opts);
      ops.push({ op: 'set', coll: voyageColl(id), id, data: voyage as unknown as Json, opts: { ifRev: 0 } });
    }
    try {
      await db.batch(ops);
    } catch (e) {
      if (e instanceof ConflictError) continue; // the cache holds the other phone's version now: plan again
      if (e instanceof OfflineError) return { ok: false, why: 'offline' };
      throw e;
    }
    if (plan.seat.role === 'paddling' && !(await pay(id, me, plan.seat.cost))) return { ok: false, why: 'warmth' };
    afterBoarding(id, berth.returnsAt, berth.destinationId, plan.seat.how, opts, partner);
    return { ok: true, id, how: plan.seat.how };
  }
  return { ok: false, why: 'busy' };
}

function newVoyage(
  b: { destinationId: string; length: VoyageDoc['length']; departedAt: number; returnsAt: number }, seat: CrewSeat, me: MemberId, at: number, opts: BoardOpts,
): VoyageDoc {
  const when = new Date(at);
  const unlock = placeOf(b.destinationId).known?.unlock;
  const sky: VoyageDoc['sky'] = { season: coveSeason(when, opts.hemisphere), tide: storyTide(when), timeOfDay: timeOfDay(when) };
  if (unlock?.tide) sky.special = 'tide';
  else if (unlock?.season) sky.special = 'season';
  return {
    v: 1, destinationId: b.destinationId, length: b.length, departedAt: b.departedAt, returnsAt: b.returnsAt, launchedBy: me, sky,
    crew: { [me]: seat }, ...(opts.speed > 1 ? { fast: true as const } : {}),
  };
}

/** Take the Warmth for a seat that already exists. False = there was not enough, and the seat is gone again. */
async function pay(id: VoyageId, me: MemberId, cost: number): Promise<boolean> {
  let paid: boolean;
  try {
    paid = await spendWarmth(cost, `voyage:${id}`);
  } catch (e) {
    // No answer is not a no: the Warmth may well be spent, so the seat stays.
    paid = e instanceof OfflineError;
    if (!paid) console.warn('[pet-voyages] the Warmth for a seat was refused', e);
  }
  if (paid) await mySeat(id, me, { paidAt: now() });
  else await abortBoarding(id, me);
  return paid;
}

/** Undo a boarding that could not be paid for: my berth, and my seat or the whole voyage. */
async function abortBoarding(id: VoyageId, me: MemberId): Promise<void> {
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const dock = db.get<DockDoc>(DOCK, DOCK_ID);
    const doc = db.get<VoyageDoc>(voyageColl(id), id);
    const ops: BatchOp[] = [];
    if (dock?.data?.berths?.[me]?.voyageId === id) {
      const data: DockDoc = { ...dock.data, berths: { ...dock.data.berths, [me]: null } };
      ops.push({ op: 'set', coll: DOCK, id: DOCK_ID, data: data as unknown as Json, opts: { ifRev: dock.rev } });
    }
    if (doc?.data?.crew?.[me]) {
      const alone = crewIds(doc.data).length === 1;
      ops.push(alone
        ? { op: 'del', coll: voyageColl(id), id, opts: { ifRev: doc.rev } }
        : { op: 'merge', coll: voyageColl(id), id, patch: { crew: { [me]: null } }, opts: { ifRev: doc.rev } });
    }
    if (ops.length === 0) return;
    try {
      await db.batch(ops);
      return;
    } catch (e) {
      if (!(e instanceof ConflictError)) throw e;
    }
  }
}

function afterBoarding(id: VoyageId, until: number, destinationId: string, how: SeatHow, opts: BoardOpts, partner: MemberId | undefined): void {
  quietly(setWhereabouts({ state: 'voyage', until, label: placeOf(destinationId).name }));
  if (how !== 'launch') quietly(notify.clear(noticeKey.off(id)));
  else if (partner && opts.tellPartner) quietly(notices.off(id, { destinationId, returnsAt: until }, opts.otterName));
}

/** A seat that was never paid for, because this phone went away in between (spec 4.3, recovery). */
export function finishPaying(id: VoyageId): Promise<void> {
  return once(`pay:${id}`, async () => {
    const { me } = people();
    const v = read(id);
    const seat = v?.crew[me];
    if (!v || !seat || seat.role !== 'paddling' || seat.paidAt !== undefined) return;
    if (now() < v.returnsAt) await pay(id, me, seat.cost);
    else if (!v.story) await mySeat(id, me, { role: 'riding', cost: 0 });
  });
}

// ---- while away ------------------------------------------------------------------------------------------------

/** My own number only: how many times I logged care while aboard, at most three. */
export function setSideCare(id: VoyageId, care: number): void {
  quietly(mySeat(id, people().me, { care }));
}

// ---- the return --------------------------------------------------------------------------------------------------

/** The phone whose claim lands tells the crew that the boat is back. */
export function noticeReturn(id: VoyageId): Promise<void> {
  return once(`notice:${id}`, async () => {
    const { me, partner } = people();
    await db.load(voyageColl(id));
    if (!read(id) || read(id)?.noticedAt !== undefined) return;
    const at = now();
    if (!(await change(id, (cur) => (cur.noticedAt === undefined && at >= cur.returnsAt ? { ...cur, noticedAt: at } : null)))) return;
    const v = read(id);
    if (!v) return;
    await notify.clear(noticeKey.off(id));
    await notices.back(id, v, me, partner);
  });
}

/** What settling needs to know, gathered by the screen (all of it lives in kit hooks). */
export interface ArriveInputs {
  story: StoryInputs;
  facts: readonly string[];
  /** a drawable profile per member, for names and pronouns */
  otters: Record<MemberId, Pick<OtterProfile, 'name' | 'pronouns'>>;
}

function settled(id: VoyageId, cur: VoyageDoc, me: MemberId, at: number, input: ArriveInputs, pack: WorldPack): VoyageDoc {
  const ids = crewIds(cur);
  const otter = (m: MemberId): { memberId: MemberId } & Pick<OtterProfile, 'name' | 'pronouns'> => {
    const o = input.otters[m];
    return { memberId: m, name: o?.name ?? 'Someone', pronouns: o?.pronouns ?? { subject: 'they', object: 'them', possessive: 'their', plural: true } };
  };
  const homeId = Object.keys(input.otters).find((m) => !ids.includes(m));
  const story = composeVoyageStory({
    seed: id, destinationId: cur.destinationId, length: cur.length,
    crew: ids.map((m) => {
      const s = cur.crew[m] as CrewSeat;
      return crewMember(otter(m), s.role === 'paddling' ? 'paddling' : 'riding-along', s.packed);
    }),
    ...(homeId === undefined ? {} : { home: otter(homeId) }),
    season: cur.sky.season, tide: cur.sky.tide, timeOfDay: cur.sky.timeOfDay,
    seen: input.story.seen, usage: input.story.usage, owned: input.story.owned,
  }, pack);
  const found = discoveryOf(story.discoveryId, pack) as Discovery;
  const loot: Loot = planLoot({
    id, voyage: cur, story, destination: { discoveries: placeOf(cur.destinationId).known?.discoveries ?? [] }, discovery: found,
    keepsakeOf: (d) => discoveryOf(d, pack)?.keepsakeItemId,
    voyageKeepsakes: findItems({ kind: 'keepsake', source: 'voyage' }).map((i) => i.id),
    knownFacts: input.facts, day: day.key(cur.returnsAt), pickUnowned: (pool, seed) => pickUnowned(pool, seed),
  });
  return { ...cur, story, loot, settledBy: me, settledAt: at };
}

/** A crew member opens the satchel. The first one settles the voyage for both; everyone may call it again. */
export function arrive(id: VoyageId, input: ArriveInputs): Promise<void> {
  return once(`arrive:${id}`, async () => {
    const { me } = people();
    await db.load(voyageColl(id));
    if (!read(id)?.story) {
      const pack = await loadWorldPack();
      const at = now();
      await change(id, (cur) => (cur.story || at < cur.returnsAt || !cur.crew[me] ? null : settled(id, cur, me, at, input, pack)));
    }
    await finishLoot(id, input);
  });
}

/** Hand over what a settled voyage still owes: the settler does it at once, any crew phone after ten minutes. */
export function finishLoot(id: VoyageId, input: Pick<ArriveInputs, 'otters'>): Promise<void> {
  return once(`loot:${id}`, async () => {
    const { me } = people();
    const v = read(id);
    if (!v?.story || !v.loot || !v.crew[me]) return;
    if (!v.lootDone && (v.settledBy === me || now() - (v.settledAt ?? 0) > VOYAGE.takeoverMs)) await grantLoot(id, v, me, input);
    await claimSideFinds(id);
  });
}

/** What a receipt means for this voyage. "Already paid" and "on its way" both count as the planned amount. */
const got = (r: GrantReceipt, planned: number, which: 'shells' | 'pearls' | 'xp'): number => (r.duplicate || r.queued ? planned : r[which]);

async function grantLoot(id: VoyageId, v: VoyageDoc, me: MemberId, input: Pick<ArriveInputs, 'otters'>): Promise<void> {
  const { story, loot } = v;
  if (!story || !loot) return;
  const pack = await loadWorldPack();
  const place = placeOf(v.destinationId);
  const total: Granted = { shells: 0, pearls: 0, xp: 0, facts: [] };

  const base = await rewards.grant({ feature: FEATURE, reason: REWARD_REASON.home, shells: loot.shells, xp: loot.xp, key: `pet-voyages:return:${id}` });
  total.shells += got(base, loot.shells, 'shells');
  total.xp += got(base, loot.xp, 'xp');

  if (loot.joint) {
    if (await holdPearlDay(loot.day, id)) {
      const planned = rewardRow(v.length, true).pearls;
      const r = await rewards.grant({ feature: FEATURE, reason: REWARD_REASON.joint, pearls: planned, key: `pet-voyages:pearl:${loot.day}` });
      total.pearls += got(r, planned, 'pearls');
    } else {
      const r = await rewards.grant({ feature: FEATURE, reason: REWARD_REASON.joint, shells: VOYAGE.pearlAltShells, key: `pet-voyages:pearl-alt:${id}` });
      total.shells += got(r, VOYAGE.pearlAltShells, 'shells');
    }
  }

  if (loot.keepsakeItemId) {
    const line = discoveryOf(story.discoveryId, pack)?.title;
    await grantItem(loot.keepsakeItemId, {
      to: loot.keepsakeOwner, via: 'voyage', key: `voyage:${id}:find`, quiet: true, meta: { from: place.name, voyageId: id, ...(line ? { line } : {}) },
    });
  } else {
    const r = await rewards.grant({ feature: FEATURE, reason: REWARD_REASON.noKeep, shells: VOYAGE.noKeepsakeShells, key: `pet-voyages:nokeep:${id}` });
    total.shells += got(r, VOYAGE.noKeepsakeShells, 'shells');
  }

  await postReturn(id, v, (m) => input.otters[m]?.name ?? 'an otter');
  if (v.settledBy === me) await stats.record(FEATURE, { result: 'done', mode: v.length, vs: loot.joint ? 'partner' : 'solo', key: id });
  // Last before the flag: the kit counts every line it used.
  total.facts = (await commitStory(id, story, crewIds(v))).newFacts;
  await patch(id, { lootDone: true, granted: total });
}

/** Does this voyage hold the Pearl of that day? The first joint voyage to ask does, for good. */
async function holdPearlDay(on: string, id: VoyageId): Promise<boolean> {
  try {
    await db.update<DockDoc>(DOCK, DOCK_ID, (cur) => {
      const pearls = claimPearlDay(cur?.pearls, on, id);
      if (!pearls) throw new Skip();
      return { ...cur, v: 1, berths: cur?.berths ?? {}, pearls };
    });
    return true;
  } catch (e) {
    if (e instanceof Skip) return false;
    throw e;
  }
}

/** Hand over side finds one by one. Each step is claimed first, so two phones never hand over the same one. */
export function claimSideFinds(id: VoyageId): Promise<void> {
  return once(`side:${id}`, async () => {
    for (let guard = 0; guard < VOYAGE.sideFindMax; guard++) {
      const v = read(id);
      const k = v?.sideGranted ?? 0;
      if (!v?.story || k >= sideEarned(v)) return;
      const story = v.story;
      if (!(await change(id, (cur) => ((cur.sideGranted ?? 0) === k ? { ...cur, sideGranted: k + 1 } : null)))) continue;
      const gift = sideGift(story, k, (item) => owns(item, 'either'));
      if ('itemId' in gift) {
        await grantItem(gift.itemId, {
          to: 'raft', via: 'voyage', key: `voyage:${id}:side.${k}`, quiet: true, meta: { from: placeOf(v.destinationId).name, voyageId: id },
        });
      } else {
        await rewards.grant({ feature: FEATURE, reason: REWARD_REASON.side, shells: gift.shells, key: `pet-voyages:side:${id}:${k}` });
      }
    }
  });
}

// ---- replies -------------------------------------------------------------------------------------------------------

export type ReplyResult = 'sent' | 'there' | 'offline';

/** One answer per member and trip. In a crew of two it stays sealed until both are in. */
export async function submitReply(
  id: VoyageId, answer: { reply: Reply; line: string; auto: boolean }, humanName: string,
): Promise<ReplyResult> {
  const { me } = people();
  const v = read(id);
  if (!v?.story) throw new Error('pet-voyages: there is no question to answer yet');
  await db.load(REPLIES);
  const other = crewIds(v).find((m) => m !== me);
  const theirs = repliesOf(id).some((r) => r.memberId === other);
  const sealed = other !== undefined && !(v.reveal && !theirs);
  const data: ReplyDoc = { voyageId: id, replyId: answer.reply.id, line: answer.line, ...(answer.auto ? { auto: true as const } : {}) };
  try {
    await db.set(REPLIES, replyId(id, me), data, { ifRev: 0, ...(sealed ? { sealed: id } : {}) });
  } catch (e) {
    if (e instanceof ConflictError) return 'there';
    if (e instanceof OfflineError) return 'offline';
    throw e;
  }
  quietly(nudgeTraits(me, answer.reply.traits, `voyage:${id}`));
  if (v.reveal?.mode === 'standin') quietly(patch(id, { reveal: { late: { at: now() } } }));
  if (other !== undefined) quietly(tellAboutReply(id, v, theirs, humanName));
  return 'sent';
}

async function tellAboutReply(id: VoyageId, v: VoyageDoc, second: boolean, humanName: string): Promise<void> {
  if (!second) { await notices.reply(id, v, humanName); return; }
  await notify.clear(noticeKey.reply(id));
  await notices.open(id, v);
}

/** Open the replies if it is time to, from this phone's side; then the pair's reward and the postcard. */
export function openReplies(id: VoyageId, standIn: (memberId: MemberId) => StandIn | null): Promise<void> {
  return once(`open:${id}`, async () => {
    const { me } = people();
    const v = read(id);
    const decision = v && revealDecision(v, repliesOf(id), me, now(), standIn);
    if (!decision) return;
    const at = now();
    if (!(await change(id, (cur) => (cur.reveal || !cur.story ? null : { ...cur, reveal: { ...decision, at, by: me } })))) return;
    if (decision.mode !== 'solo') {
      quietly(notify.clear(noticeKey.reply(id)));
      await rewards.grant({ feature: FEATURE, reason: REWARD_REASON.pair, xp: VOYAGE.pairXp, key: `pet-voyages:pair:${id}` });
    }
    await writePostcard(id);
  });
}

// ---- the postcard ------------------------------------------------------------------------------------------------------

function cardMeta(id: VoyageId, v: VoyageDoc): Record<string, string> {
  const story = v.story;
  const text = (m: MemberId, answer: string): string => (story ? fillBlank(blankFor(story, m).stem, answer) : answer);
  return postcardMeta(id, v, postcardLines(v, repliesOf(id), text));
}

/** The collectable card, once per voyage; a claim older than ten minutes is finished by any crew phone. */
export function writePostcard(id: VoyageId): Promise<void> {
  return once(`card:${id}`, async () => {
    const { me } = people();
    const at = now();
    const mine = await change(id, (cur) => {
      if (!cur.reveal || !cur.crew[me] || cur.postcard?.ownedId || cur.postcard?.none) return null;
      if (cur.postcard && at - cur.postcard.at <= VOYAGE.takeoverMs) return null;
      return { ...cur, postcard: { by: me, at } };
    });
    const v = read(id);
    if (!mine || !v) return;
    const item: ItemId | undefined = placeOf(v.destinationId).known?.postcardItemId;
    if (!item) { await patch(id, { postcard: { none: true } }); return; }
    const card = await grantItem(item, { to: 'raft', via: 'voyage', key: `voyage:${id}:postcard`, quiet: true, meta: cardMeta(id, v) });
    // With every view of this place collected the kit hands back an older card, which keeps its own story.
    await patch(id, { postcard: card.meta?.voyageId === id ? { ownedId: card.id } : { none: true } });
  });
}

/** After a late reply both real lines go on the card. Runs on the late replier's phone. */
export function completePostcard(id: VoyageId): Promise<void> {
  return once(`complete:${id}`, async () => {
    const v = read(id);
    const card = v?.postcard?.ownedId ? getOwned(v.postcard.ownedId) : undefined;
    if (!v || !card) return;
    const want = cardMeta(id, v);
    if (Object.entries(want).every(([k, value]) => card.meta?.[k] === value)) return;
    await setMeta(card.id, want);
  });
}

// ---- development only ------------------------------------------------------------------------------------------------------

const WARM_UP: CareKind[] = ['breath', 'grounding', 'release', 'movement', 'sound', 'rest'];
/** Six small acts of care of six kinds: 30 Warmth. Reachable in dev builds only. */
export async function devWarmUp(): Promise<void> {
  for (const kind of WARM_UP) await logCare({ kind, source: FEATURE, share: 'me' });
}

