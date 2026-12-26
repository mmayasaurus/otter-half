// Every write this module makes (spec 4 and 5), as plain functions. Screens call these; nothing here knows React.
import { ConflictError, db, now as serverNow, OfflineError } from '@/core/sdk';
import type { BatchOp, Doc, Member } from '@/core/sdk';
import type { Dealt, DeckHandle, Wildcard } from '@/kits/party-deck-kit';
import { createSession } from '@/kits/party-play-kit';
import type { PartySession } from '@/kits/party-play-kit';
import type { DiveCard } from './deck';
import { depthForSlot, prefixLen } from './logic/arc';
import { purgeTargets } from './logic/history';
import { newPlan, nextWildDue, ORPHAN_TTL_MS, pickOurs, unopenedPair, WILD_START, wildcardDue, withSlot } from './logic/plan';
import type { Answer, Cap, Cfg, Depth, Draft, Entry, Heat, Length, Plan, DepthPick, Slot, Source, Step, Tide, WildState } from './logic/plan';

export const MODULE = 'party-deep-dive';
export const PLANS = 'party-deep-dive.plans';
export const PICKS = 'party-deep-dive.picks';
export const TIDES = 'party-deep-dive.tides';
export const ANSWERS = 'party-deep-dive.answers';
export const DRAFTS = 'party-deep-dive.drafts';
export const STATE = 'party-deep-dive.state';

export const byMember = (sid: string, who: string): string => `${sid}.${who}`;
export const bySlot = (sid: string, slot: number, who: string): string => `${sid}.${slot}.${who}`;

/** Someone else got there first; their version stands. */
class Beaten extends Error {}

/** Compare-and-set on the plan. Resolves false when the change is no longer called for. */
async function changePlan(sid: string, change: (p: Plan) => Plan | null): Promise<boolean> {
  try {
    await db.update<Plan>(PLANS, sid, (cur) => {
      const next = cur ? change(cur) : null;
      if (!next) throw new Beaten();
      return next;
    });
    return true;
  } catch (err) {
    if (err instanceof Beaten) return false;
    throw err;
  }
}

/** Monotonic flags on the plan: safe to send twice, and offline. */
const mark = (sid: string, patch: unknown): Promise<unknown> => db.merge(PLANS, sid, patch);

// ---- dealing ----------------------------------------------------------------------------------------------

export interface OursEntry { id: string; depth: Depth; heat: Heat; authorId?: string }

export interface Decks {
  deep: DeckHandle<DiveCard>;
  surfacing: DeckHandle<{ text: string }>;
  wild: DeckHandle<Wildcard>;
  /** Shared hearts that may be dealt now. */
  ours: readonly OursEntry[];
  lastAnswered: ReadonlyMap<string, number>;
}

function slotOf(kind: Slot['kind'], x: Dealt<unknown> | undefined): Slot | null {
  if (!x || x.source === 'resting' || x.source === 'wildcard') return null;
  return {
    kind, cardId: x.id, depth: x.card.depth, heat: x.card.heat, src: x.source === 'custom' ? 'custom' : 'pack',
    ...(x.authorId ? { authorId: x.authorId } : {}),
  };
}

const nothing = (kind: Slot['kind']): Slot => ({ kind, cardId: 'none', depth: 1, heat: 0, src: 'pack', drifted: true });

async function draw(decks: Decks, plan: Plan, d: Depth | 'S'): Promise<Slot> {
  if (d === 'S') return slotOf('surfacing', (await decks.surfacing.deal(1))[0]) ?? nothing('surfacing');
  if (plan.source === 'ours') {
    const id = pickOurs(decks.ours, plan, d, decks.lastAnswered);
    const card = decks.ours.find((c) => c.id === id);
    if (card) {
      return { kind: 'prompt', cardId: card.id, depth: card.depth, heat: card.heat, src: 'ours', ...(card.authorId ? { authorId: card.authorId } : {}) };
    }
  }
  for (let at: number = d; at >= 1; at--) {
    // A bottle is dealt when its turn comes, whatever depth was asked for. One that lies deeper than this card may go
    // floats back to the end of the deck: nobody is taken deeper than they said by a bottle.
    for (let tries = 0; tries < 3; tries++) {
      const depth = at as Depth;
      const [x] = await decks.deep.deal(1, { depth: [depth, depth], include: { custom: true, wildcards: false } });
      const slot = slotOf('prompt', x);
      if (!slot) break;
      if (slot.depth <= d) return slot;
      await decks.deep.skip(slot.cardId);
    }
  }
  return nothing('prompt');
}

const readWild = (): WildState => ({ ...WILD_START, ...(db.get<Partial<WildState>>(STATE, 'wild')?.data ?? {}) });

async function countPrompt(by = 1): Promise<void> {
  if (db.get(STATE, 'wild')) await db.inc(STATE, 'wild', 'since', by);
  else await db.set<WildState>(STATE, 'wild', { ...WILD_START, since: by });
}

const dealing = new Map<string, Promise<void>>();

/**
 * May the next card be dealt? A phone that has just been opened still shows what it knew yesterday. Dealing from that
 * would use up the card a "go deeper" was meant for, so it asks the server first whether a reveal is waiting.
 */
export async function clearToDeal(sid: string, me: Member): Promise<boolean> {
  const current = await Promise.all([db.refresh(PLANS), db.refresh(ANSWERS)]);
  const plan = db.get<Plan>(PLANS, sid)?.data;
  return current.every(Boolean) && plan !== undefined && !unopenedPair(plan, me.id, db.list<Answer>(ANSWERS).map((d) => d.id));
}

/** Fills slot `i`, unless the other phone already has. Needs the server. */
export function dealSlot(decks: Decks, plan: Plan, i: number): Promise<void> {
  const key = `${plan.sessionId}.${i}`;
  const going = dealing.get(key);
  if (going) return going;
  const job = dealNow(decks, plan, i).finally(() => dealing.delete(key));
  dealing.set(key, job);
  return job;
}

async function dealNow(decks: Decks, plan: Plan, i: number): Promise<void> {
  const d = depthForSlot(plan, i);
  if (d === 'needs-cap' || plan.slots[i]) return;
  const slot = await draw(decks, plan, d);
  if (slot.kind === 'prompt' && !slot.drifted && wildcardDue(plan, i, slot.depth, readWild())) {
    const [w] = await decks.wild.deal(1);
    if (w?.source === 'wildcard') slot.inter = { cardId: w.id };
  }
  const won = await changePlan(plan.sessionId, (p) => (p.slots[i] ? null : withSlot(p, i, slot)));
  if (!won || slot.kind !== 'prompt' || slot.drifted) return;
  if (slot.inter) await db.set<WildState>(STATE, 'wild', { since: 0, due: nextWildDue(plan.sessionId, i) });
  else await countPrompt();
}

// ---- starting ---------------------------------------------------------------------------------------------

const stepsFor = (length: Length): Step[] => Array.from({ length }, (_, i) => ({ i }));

/** A dive of my own. Works offline: the opening cards need nobody's answer. */
export async function startDive(decks: Decks, me: Member, x: { length: 3 | 5 | 8; source: Source; pick: Cap; setting: 'together' | 'apart' }): Promise<string> {
  const session = await createSession<Cfg, Step>({
    moduleId: MODULE, mode: x.source === 'ours' ? 'ours' : 'dive', pace: 'async', reveal: 'per-step', setting: x.setting,
    config: { length: x.length, source: x.source }, steps: stepsFor(x.length), autoNotify: false,
  });
  let plan = newPlan(session.id, x.length, x.source);
  for (let i = 0; i < prefixLen(x.length); i++) {
    const d = depthForSlot(plan, i);
    if (d !== 'needs-cap') plan = withSlot(plan, i, await draw(decks, plan, d));
  }
  await db.set<Plan>(PLANS, session.id, plan);
  await countPrompt(prefixLen(x.length));
  await pickDepth(session.id, me, x.pick);
  return session.id;
}

/** What both phones hand to the play kit for a Moonpath stage. */
export const launchedSession = (length: Length, mode?: string) => ({
  moduleId: MODULE, mode: mode ?? 'connect', pace: 'live' as const, reveal: 'per-step' as const,
  config: { length, source: 'deck' as const }, steps: stepsFor(length), autoNotify: false,
});

/** Both phones run this at once; the first plan stands. */
export async function ensureLaunchedPlan(session: PartySession<Cfg, Step>): Promise<void> {
  await db.load(PLANS);
  if (db.get(PLANS, session.id)) return;
  try {
    await db.set<Plan>(PLANS, session.id, newPlan(session.id, session.config.length, 'deck'), { ifRev: 0 });
  } catch (err) {
    if (!(err instanceof ConflictError)) throw err;
  }
}

export async function pickDepth(sid: string, me: Member, d: Cap): Promise<void> {
  await db.set<DepthPick>(PICKS, byMember(sid, me.id), { d }, { sealed: sid });
}

/** Both picks are in: the gentler one is the limit. Either phone may write it, both would write the same. */
export async function settleCap(sid: string, a: Cap, b: Cap): Promise<void> {
  await changePlan(sid, (p) => (p.cap == null ? { ...p, cap: Math.min(a, b) as Cap } : null));
}

// ---- answering --------------------------------------------------------------------------------------------

export type Seal = (answer: Entry | null) => Promise<void>;

export async function sealAnswer(plan: Plan, i: number, me: Member, seal: Seal, text: string | null): Promise<void> {
  const slot = plan.slots[i];
  if (!slot) return;
  const id = bySlot(plan.sessionId, i, me.id);
  const kind = text === null ? 'aloud' : 'typed';
  // A seal key only counts when a document is created, so an earlier answer to this slot has to make way first.
  if (db.get(ANSWERS, id)) await db.del(ANSWERS, id);
  await db.set<Answer>(ANSWERS, id, {
    sessionId: plan.sessionId, slot: i, cardId: slot.cardId, depth: slot.depth, heat: slot.heat, kind, ...(text === null ? {} : { text }),
  }, { sealed: `${plan.sessionId}.${i}.${slot.cardId}` });
  await seal({ k: kind, c: slot.cardId });
  await clearDraft(plan.sessionId, i, me);
}

/** Undo a seal the partner has not matched. Rejects when they got there first. */
export async function takeBack(plan: Plan, i: number, me: Member, unseal: () => Promise<void>): Promise<void> {
  const id = bySlot(plan.sessionId, i, me.id);
  const mine = db.get<Answer>(ANSWERS, id)?.data;
  await unseal();
  if (mine?.text) await saveDraft(plan.sessionId, i, me, mine.text, mine.cardId);
  if (mine) await db.del(ANSWERS, id);
}

export async function saveDraft(sid: string, i: number, me: Member, text: string, cardId: string): Promise<void> {
  if (!text.trim()) return clearDraft(sid, i, me);
  await db.set<Draft>(DRAFTS, bySlot(sid, i, me.id), { text, c: cardId }, { private: true });
}

export async function clearDraft(sid: string, i: number, me: Member): Promise<void> {
  const id = bySlot(sid, i, me.id);
  if (db.get(DRAFTS, id)) await db.del(DRAFTS, id);
}

export const drift = (sid: string, i: number): Promise<unknown> => mark(sid, { slots: { [i]: { drifted: true } } });

/** Let a card go: swapped for another when nobody has touched it, otherwise it drifts for both. */
export async function skipCard(decks: Decks, plan: Plan, i: number, me: Member, seal: Seal, canSwap: boolean): Promise<'swapped' | 'drifted'> {
  const slot = plan.slots[i];
  if (!slot) return 'drifted';
  const deck = slot.kind === 'surfacing' ? decks.surfacing : decks.deep;
  let swapped = false;
  if (canSwap && !slot.swapped) {
    try {
      const fresh = await draw(decks, plan, slot.kind === 'surfacing' ? 'S' : slot.depth);
      if (!fresh.drifted && fresh.cardId !== slot.cardId) {
        // If this fails the slot has already changed under us, and the new card is what we wanted anyway.
        await changePlan(plan.sessionId, (p) => (p.slots[i]?.cardId === slot.cardId && !p.slots[i].drifted
          ? withSlot(p, i, { ...fresh, swapped: true, ...(slot.inter ? { inter: p.slots[i].inter ?? slot.inter } : {}) }) : null));
        swapped = true;
      }
    } catch (err) {
      if (!(err instanceof OfflineError)) throw err;
    }
  }
  await deck.skip(slot.cardId);
  await clearDraft(plan.sessionId, i, me);
  if (swapped) return 'swapped';
  await drift(plan.sessionId, i);
  await seal(null);
  return 'drifted';
}

// ---- moving on --------------------------------------------------------------------------------------------

export const markSeen = (sid: string, i: number, me: Member): Promise<unknown> => mark(sid, { seen: { [me.id]: { [i]: true } } });

export const interludeDone = (sid: string, i: number, who: readonly string[]): Promise<unknown> =>
  mark(sid, { slots: { [i]: { inter: { done: Object.fromEntries(who.map((id) => [id, true])) } } } });

export const surfaceNow = (sid: string): Promise<unknown> => mark(sid, { surfaceNow: true });
export const tideStay = (sid: string): Promise<unknown> => mark(sid, { tide: 'stay' });

export async function voteDeeper(sid: string, me: Member): Promise<void> {
  await db.set<Tide>(TIDES, byMember(sid, me.id), { v: 'deeper' }, { sealed: sid });
}
export async function settleDeeper(sid: string): Promise<void> {
  await changePlan(sid, (p) => (p.tide || p.cap === null || p.cap === 4 ? null : { ...p, tide: 'deeper', cap: (p.cap + 1) as Cap }));
}

export const setKeep = (docId: string, on: boolean): Promise<unknown> => db.merge(ANSWERS, docId, { keep: on ? true : null });

export async function closeSummary(sid: string, me: Member, members: readonly string[]): Promise<void> {
  await mark(sid, { closed: { [me.id]: true } });
  await sweep(me, members);
}

/** After play kit took the session back: nothing of it stays behind. */
export async function clearWithdrawn(plan: Plan, me: Member): Promise<void> {
  const sid = plan.sessionId;
  const mine: [string, string][] = [[PLANS, sid], [PICKS, byMember(sid, me.id)]];
  for (let i = 0; i < plan.length; i++) mine.push([ANSWERS, bySlot(sid, i, me.id)], [DRAFTS, bySlot(sid, i, me.id)]);
  await deleteAll(mine);
}

/** My own words on a card that drifted: they never opened, and now they are gone. */
export const forgetOrphan = (sid: string, i: number, me: Member): Promise<void> => deleteAll([[ANSWERS, bySlot(sid, i, me.id)]]);

export const forgetExchange = (docIds: readonly string[]): Promise<void> => deleteAll(docIds.map((id) => [ANSWERS, id]));

async function deleteAll(targets: readonly (readonly [string, string])[]): Promise<void> {
  const ops: BatchOp[] = targets.filter(([coll, id]) => db.get(coll, id)).map(([coll, id]) => ({ op: 'del', coll, id }));
  for (let i = 0; i < ops.length; i += 50) await db.batch(ops.slice(i, i + 50));
}

const readable = <T>(docs: Doc<T>[]) => docs.map((d) => ({ ...d, data: d.locked ? undefined : d.data }));

/** Clears what the rules of "Keep this" and old drafts say may go. Idempotent; both phones may run it. */
export async function sweep(me: Member, members: readonly string[], now = serverNow()): Promise<void> {
  await Promise.all([PLANS, PICKS, TIDES, ANSWERS, DRAFTS].map((c) => db.load(c)));
  const plans = new Map(db.list<Plan>(PLANS).filter((d) => d.data).map((d) => [d.id, d.data]));
  const gone = purgeTargets({
    answers: readable(db.list<Answer>(ANSWERS)), drafts: readable(db.list<Draft>(DRAFTS)), plans, me: me.id, members, now,
  });
  // Play kit lets go of a session after 45 quiet days; what this game kept beside it goes at the same age.
  const old = [PLANS, PICKS, TIDES].flatMap((coll) => db.list(coll)
    .filter((d) => now - d.updatedAt >= ORPHAN_TTL_MS && (!d.locked || d.createdBy === me.id)).map((d) => [coll, d.id] as const));
  await deleteAll([...gone.answers.map((id) => [ANSWERS, id] as const), ...gone.drafts.map((id) => [DRAFTS, id] as const), ...old]);
}
