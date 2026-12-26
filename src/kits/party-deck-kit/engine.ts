// Dealing, resolving and finishing tides over the stores (spec 4.5 to 4.10). No React in here.
import type { BatchOp } from '@/core/sdk';
import { CEREMONY_MIN_CARDS, DAY_MS, DEAL_MAX, TRAIL } from './constants';
import { bucketsOf, customRate, oursKey, spacingOf } from './defineDeck';
import { isBottleId, isWildId, toCard } from './logic/custom';
import { eligible, isHeatPack, needsMet, packActive, packsOnFrom, standing, type StandingContext } from './logic/eligible';
import { orderForCycle, orientFor } from './logic/order';
import { advance, nextSlot, pickDeal, type Cadence, type SlotKind } from './logic/pick';
import {
  currentCycle, dealtState, encodeSeen, guardFrom, seenAt, seenState, shownSeen, tideComplete, tideProgress, tideUniverse,
} from './logic/seen';
import { wildcardDeck } from './packs';
import { allBottles, dealtOp, undealtOp, type StoredBottle } from './store/customStore';
import { memoOnList, whenCached, type Db } from './store/db';
import { FENCE_COLLECTIONS, closedKinds, closedTopics } from './store/fenceStore';
import { CUSTOM, CYCLES, MARKS, RAFT, SEEN } from './store/keys';
import { heartOp, oursOf, readMarks, retiredOp, savedOp } from './store/marksStore';
import {
  forgetFailed, loadPack, packCard, packCards, packStatus, packsVersion, subscribePacks,
} from './store/packStore';
import { passedOf, type PassedCards } from './store/passedStore';
import { readFacts, readToggles, readTonight } from './store/raftStore';
import { cadenceOf, readCycle, readSeen, seenOps, sweepOps, type CycleDoc } from './store/seenStore';
import type {
  AvoidableNeed, Card, DealContext, DealFilter, Dealt, Deck, DeckDef, Heat, MemberId, Mood, Need, PackDef, Wildcard,
} from './types';

export const DECK_COLLECTIONS: readonly string[] = [SEEN, CYCLES, MARKS, CUSTOM, RAFT, ...FENCE_COLLECTIONS];
/** The longest a first deal waits for the server before it goes ahead with what this phone knows. */
const SETTLE_MS = 1200;

export interface EngineInputs {
  heatCap: Heat;
  bondLevel: number;
  /** Everyone in the Raft: one or two ids. */
  memberIds: readonly string[];
}

export interface EngineHost {
  db: Db;
  now(): number;
  me: MemberId;
  space: { id: string; createdAt: number };
  /** The newest values; read at the moment of dealing. */
  inputs(): EngineInputs;
  /** Resolves once inputs() holds real values rather than the cautious ones used while loading. */
  inputsReady?(): Promise<void>;
  /** A tide big enough to celebrate was finished on this phone. */
  tideDone?(def: { id: string; title: string }, cycle: number): void;
}

interface Context extends DealContext { avoided: ReadonlySet<AvoidableNeed> }

export interface DeckView {
  status: 'loading' | 'ready' | 'error';
  total: number; seen: number; progress: number; cycle: number;
  hearts: { mine: ReadonlySet<string>; ours: ReadonlySet<string> };
  saved: ReadonlySet<string>;
  justCompletedCycle: boolean;
}

/** Deals run one after another per database: two quick taps must not draw from the same state. */
const lines = new WeakMap<Db, Promise<unknown>>();
function inLine<T>(db: Db, job: () => Promise<T>): Promise<T> {
  const next = (lines.get(db) ?? Promise.resolve()).then(job, job);
  lines.set(db, next.catch(() => {}));
  return next;
}

export class DeckEngine<P> {
  readonly def: DeckDef<P>;
  /** Every collection was loaded once, as far as the network allowed. */
  private settled = false;
  private loading: Promise<void> | null = null;
  private readonly watchers = new Set<() => void>();
  private wildEngine: DeckEngine<Wildcard> | null = null;
  private orderMemo: { sig: string; order: string[] } | null = null;
  private seenLists: unknown[] = [];
  private stamp = 0;
  /** How this phone last dealt a card: from which pile, and whether it had already had its turn there. */
  private readonly dealt = new Map<string, { key: string; again: boolean }>();
  private readonly bottleCards = memoOnList<unknown, string, Map<string, { c: StoredBottle; card: Card<P> }>>(() => {
    const out = new Map<string, { c: StoredBottle; card: Card<P> }>();
    for (const c of allBottles(this.host.db, this.def.id)) {
      const card = toCard(c, this.def);
      if (card) out.set(card.id, { c, card });
    }
    return out;
  });

  constructor(readonly host: EngineHost, deck: Deck<P>) { this.def = deck.def; }

  private get db(): Db { return this.host.db; }
  private get passed(): PassedCards { return passedOf(this.db, this.host.me); }
  private get wild(): DeckEngine<Wildcard> {
    if (!this.wildEngine) {
      this.wildEngine = this.def.id === wildcardDeck.def.id
        ? this as unknown as DeckEngine<Wildcard>
        : new DeckEngine<Wildcard>(this.host, wildcardDeck);
    }
    return this.wildEngine;
  }

  // ---- change tracking ----------------------------------------------------------------------------------------

  /** A number that changes whenever anything a view depends on has changed. */
  version(): number {
    const cur: unknown[] = [packsVersion(), this.settled];
    for (const c of DECK_COLLECTIONS) cur.push(this.db.list(c), this.db.isLoading(c));
    if (cur.length !== this.seenLists.length || cur.some((v, i) => v !== this.seenLists[i])) {
      this.seenLists = cur;
      this.stamp++;
    }
    return this.stamp;
  }

  subscribe(cb: () => void): () => void {
    this.watchers.add(cb);
    const offs = [subscribePacks(cb), ...DECK_COLLECTIONS.map((c) => this.db.subscribe(c, cb))];
    return () => { this.watchers.delete(cb); offs.forEach((off) => off()); };
  }

  // ---- context --------------------------------------------------------------------------------------------------

  private context(have?: Need[], inputs: EngineInputs = this.host.inputs()): Context {
    const nowMs = this.host.now();
    const tonight = readTonight(this.db, nowMs);
    const avoided = closedKinds(this.db);
    const raftAgeDays = Math.max(0, Math.floor((nowMs - this.host.space.createdAt) / DAY_MS));
    return {
      tonight,
      fences: closedTopics(this.db),
      avoided,
      heatCap: inputs.heatCap,
      bondLevel: inputs.bondLevel,
      raftAgeDays,
      packsOn: packsOnFrom(this.def.packs, readToggles(this.db, this.def.id)),
      needsMet: needsMet({ tonight, facts: readFacts(this.db), raftAgeDays, have, avoided }),
      retiredIds: readMarks(this.db, this.def.id).retired,
    };
  }

  private standingContext(ctx: Context): StandingContext {
    return { heatCap: ctx.heatCap, fences: ctx.fences, avoided: ctx.avoided, retiredIds: ctx.retiredIds,
      facts: readFacts(this.db), raftAgeDays: ctx.raftAgeDays };
  }

  private bottles(): Map<string, { c: StoredBottle; card: Card<P> }> {
    return this.def.custom ? this.bottleCards(this.db.list(CUSTOM), this.def.id) : new Map();
  }

  /** Cards of active packs, plus bottles that have been dealt before. */
  private deckCards(ctx: Context, packs?: string[], custom = true): Card<P>[] {
    const out: Card<P>[] = [];
    for (const p of this.def.packs) {
      if (packActive(p, ctx) && (!packs?.length || packs.includes(p.id))) out.push(...packCards(p));
    }
    if (custom) for (const { c, card } of this.bottles().values()) if (c.dealtAt !== undefined) out.push(card);
    return out;
  }

  /** Any card of the deck by id, from whatever is loaded. */
  private find(id: string): Card<P> | undefined {
    if (isBottleId(id)) return this.bottles().get(id)?.card;
    for (const p of this.def.packs) {
      const card = packCard(p, id);
      if (card) return card;
    }
    return undefined;
  }

  private marked(ids: Iterable<string>, ctx: Context): Card<P>[] {
    const out: Card<P>[] = [];
    for (const id of ids) {
      const card = this.find(id);
      if (card && (!isBottleId(id) || this.bottles().get(id)?.c.dealtAt !== undefined)
        && this.mayShowPackOf(id, ctx)) out.push(card);
    }
    return out;
  }

  /** Hearted and saved cards come back whatever pack they are from, but a heat pack must be in play. */
  private mayShowPackOf(id: string, ctx: Context): boolean {
    const pack = this.def.packs.find((p) => packCard(p, id));
    return !pack || !isHeatPack(pack) || packActive(pack, ctx);
  }

  private pool(filter: DealFilter | undefined, ctx: Context): Card<P>[] {
    const all = filter?.include?.ours ? this.marked(oursOf(readMarks(this.db, this.def.id), this.host.inputs().memberIds), ctx)
      : filter?.include?.saved ? this.marked(readMarks(this.db, this.def.id).saved, ctx)
        : this.deckCards(ctx, filter?.packs, filter?.include?.custom !== false);
    return all.filter((c) => eligible(c, filter, ctx) && !this.isOwnBottle(c.id, filter));
  }

  /** A bottle this member wrote, in a deal that asks for the partner's only. */
  private isOwnBottle(id: string, filter: DealFilter | undefined): boolean {
    return filter?.include?.custom === 'partner' && isBottleId(id) && this.bottles().get(id)?.c.authorId === this.host.me;
  }

  // ---- loading --------------------------------------------------------------------------------------------------

  /** The packs whose files are needed. Heat packs only while they are in play, whatever the reason to load. */
  private packsNeeded(scope: 'active' | 'any', inputs: EngineInputs): PackDef<P>[] {
    const ctx = this.context(undefined, inputs);
    return this.def.packs.filter((p) => packActive(p, ctx) || (scope === 'any' && !isHeatPack(p)));
  }

  private get usesWildcards(): boolean { return this.def.spacing?.wildcardEvery !== undefined; }

  /** Loads every collection once: the cache first, then the server if it answers. */
  loadDocs(): Promise<void> {
    this.loading ??= Promise.allSettled(DECK_COLLECTIONS.map((c) => this.db.load(c))) // offline the cache has to do
      .then(() => whenCached(this.db, DECK_COLLECTIONS))
      .then(() => {
        this.settled = true;
        for (const cb of [...this.watchers]) cb();
      });
    return this.loading;
  }

  /** Imports the packs the current state calls for. Idempotent; called after every change. */
  ensure(inputs: EngineInputs = this.host.inputs(), scope: 'active' | 'any' = 'active'): void {
    if (this.loadingDocs()) return; // the pack switches are not known yet
    for (const p of this.packsNeeded(scope, inputs)) void loadPack(p).catch(() => {}); // shown as status 'error'
    if (this.usesWildcards) for (const p of wildcardDeck.def.packs) void loadPack(p).catch(() => {});
  }

  private loadingDocs(): boolean { return DECK_COLLECTIONS.some((c) => this.db.isLoading(c)); }

  status(inputs: EngineInputs = this.host.inputs(), scope: 'active' | 'any' = 'active'): 'loading' | 'ready' | 'error' {
    if (this.loadingDocs()) return 'loading';
    const states = this.packsNeeded(scope, inputs).map((p) => packStatus(p));
    // Wildcards are a garnish: a deck without them still deals.
    if (this.usesWildcards) for (const p of wildcardDeck.def.packs) if (packStatus(p) !== 'error') states.push(packStatus(p));
    if (states.includes('error')) return 'error';
    return states.some((s) => s !== 'ready') ? 'loading' : 'ready';
  }

  retry(): void {
    for (const p of this.def.packs) forgetFailed(p);
    for (const p of wildcardDeck.def.packs) forgetFailed(p);
    this.ensure();
  }

  /** Documents and packs in place. Waits for the server only briefly and only once, so a fresh device does not
   *  deal from an empty seen set; offline the cache answers at once. */
  private async ready(scope: 'active' | 'any', wilds: boolean): Promise<void> {
    if (!this.settled) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const patience = new Promise<void>((resolve) => { timer = setTimeout(resolve, SETTLE_MS); });
      await Promise.race([this.loadDocs(), patience]);
      clearTimeout(timer);
      await whenCached(this.db, DECK_COLLECTIONS);
    }
    await this.host.inputsReady?.();
    await this.passed.load();
    await Promise.all(this.packsNeeded(scope, this.host.inputs()).map((p) => loadPack(p)));
    if (wilds) for (const p of wildcardDeck.def.packs) await loadPack(p).catch(() => {}); // garnish, see status()
  }

  // ---- dealing --------------------------------------------------------------------------------------------------

  async deal(n: number, filter?: DealFilter): Promise<Dealt<P>[]> {
    if (!Number.isInteger(n) || n < 1 || n > DEAL_MAX) throw new RangeError(`deal(n): n must be 1 to ${DEAL_MAX}`);
    const marked = filter?.include?.ours === true || filter?.include?.saved === true;
    const wilds = !marked && this.usesWildcards && filter?.include?.wildcards !== false;
    await this.ready(marked ? 'any' : 'active', wilds);
    return inLine(this.db, () => this.dealNow(n, filter, wilds));
  }

  private async dealNow(n: number, filter: DealFilter | undefined, wilds: boolean): Promise<Dealt<P>[]> {
    const ctx = this.context(filter?.have);
    const pool = this.pool(filter, ctx);
    if (pool.length === 0) return [];
    if (filter?.include?.saved && !filter.include.ours) return this.dealSaved(pool.slice(0, n));

    const ours = filter?.include?.ours === true;
    const run = this.openRun(pool, ctx, ours);
    // Until the second partner has joined, what I wrote waits: it is meant for them, not for its author.
    const alone = this.host.inputs().memberIds.length < 2;
    const putBack = this.passed.in(run.key, run.cycle); // this member has had it in hand this tide
    const waiting = !ours && filter?.include?.custom !== false
      ? [...this.bottles().values()].filter(({ c, card }) => c.dealtAt === undefined
        && !(alone && c.authorId === this.host.me) && !putBack.has(card.id) && !this.isOwnBottle(card.id, filter)
        && eligible(card, undefined, ctx))
      : [];
    const wildRun = wilds ? this.wild.openWildRun(filter) : null;
    const every = wilds ? spacingOf(this.def).wildcardEvery : undefined;
    const rate = customRate(this.def);
    const extraOps: BatchOp[] = [];
    const out: Dealt<P>[] = [];

    for (let i = 0; i < n; i++) {
      const hadBottle = waiting.length > 0;
      let kind: SlotKind = ours ? 'card'
        : nextSlot(run.cadence, { seed: run.seed, wildcardEvery: every, bottles: true, rate, cycle: run.cycle }, hadBottle);
      if (kind === 'wild') {
        const drawn = wildRun?.pick();
        if (drawn) {
          this.dealt.set(drawn.card.id, { key: wildcardDeck.def.id, again: drawn.again });
          run.countOther(kind, hadBottle);
          out.push({ id: drawn.card.id, source: 'wildcard', card: drawn.card });
          continue;
        }
        kind = 'card';
      }
      if (kind === 'bottle') {
        const next = waiting.shift();
        if (next) {
          this.dealt.set(next.card.id, { key: run.key, again: false });
          const entry = run.record(next.card, 'bottle', hadBottle);
          extraOps.push(dealtOp(next.c.id, this.host.now(), entry));
          out.push({ id: next.card.id, source: 'custom', card: next.card, authorId: next.c.authorId });
          continue;
        }
      }
      const got = run.pick(hadBottle);
      if (!got) break;
      this.dealt.set(got.card.id, { key: run.key, again: got.again });
      out.push(this.asDealt(got.card, ours ? 'ours' : 'pack', got.again));
    }

    run.finish();
    wildRun?.finish();
    const ops = [...run.ops(), ...(wildRun?.ops() ?? []), ...extraOps];
    if (ops.length) await this.db.batch(ops);
    for (const [cycle, size] of run.finished) {
      if (!ours && this.def.ceremony !== false && size >= CEREMONY_MIN_CARDS) this.host.tideDone?.(this.def, cycle);
    }
    return out;
  }

  private asDealt(card: Card<P>, source: 'pack' | 'ours' | 'saved', again: boolean): Dealt<P> {
    if (isWildId(card.id)) return { id: card.id, source: 'wildcard', card: card as unknown as Card<Wildcard> };
    const authorId = isBottleId(card.id) ? this.bottles().get(card.id)?.c.authorId : undefined;
    return {
      id: card.id, source: source === 'pack' && authorId ? 'custom' : source, card,
      ...(authorId ? { authorId } : {}), ...(again ? { again: true } : {}),
    };
  }

  private async dealSaved(cards: Card<P>[]): Promise<Dealt<P>[]> {
    await this.db.batch(cards.map((c) => savedOp(this.def.id, c.id, false, this.host.now())));
    for (const c of cards) this.dealt.set(c.id, { key: this.def.id, again: true }); // in hand once already, when it was saved
    return cards.map((c) => this.asDealt(c, 'saved', false));
  }

  private openRun(pool: Card<P>[], ctx: Context, ours: boolean): Run<P> {
    const key = ours ? oursKey(this.def.id) : this.def.id;
    const all = ours ? pool : this.deckCards(ctx);
    return new Run<P>({
      db: this.db, now: () => this.host.now(), key, buckets: bucketsOf(this.def), quiet: ours || this.def.ceremony === false,
      seed: `${this.host.space.id}:${key}`, pool,
      universe: ours ? this.marked(oursOf(readMarks(this.db, this.def.id), this.host.inputs().memberIds), ctx)
        .filter((c) => c.depth <= 3 && eligible(c, undefined, ctx)) : tideUniverse(all, ctx),
      ids: all.map((c) => c.id), spacing: spacingOf(this.def), preferMood: ctx.tonight?.mood,
      order: (ids, seed, cycle, guard) => this.orderOf(ids, seed, cycle, guard), find: (id) => this.find(id),
      passed: (cycle) => this.passed.in(key, cycle),
    });
  }

  /** The wildcards' own little deal, inside the deal of another deck. */
  openWildRun(outer: DealFilter | undefined): Run<P> {
    const filter: DealFilter = { depth: [1, 2], minutesMax: outer?.minutesMax, have: outer?.have, include: { custom: false } };
    const ctx = this.context(filter.have);
    return this.openRun(this.pool(filter, ctx), ctx, false);
  }

  private orderOf(ids: string[], seed: string, cycle: number, guard: string[]): string[] {
    const { memberIds } = this.host.inputs();
    const sig = [seed, cycle, memberIds.join(), guard.join(), ids.join()].join('#');
    if (this.orderMemo?.sig !== sig) {
      this.orderMemo = { sig, order: orientFor(orderForCycle(ids, seed, cycle, guard), this.host.me, memberIds) };
    }
    return this.orderMemo.order;
  }

  // ---- counting ---------------------------------------------------------------------------------------------------

  remaining(filter?: DealFilter): number {
    if (this.loadingDocs()) return 0;
    const key = filter?.include?.ours ? oursKey(this.def.id) : this.def.id;
    const entries = readSeen(this.db, key, currentCycle(readCycle(this.db, key).done));
    return this.pool(filter, this.context(filter?.have)).filter((c) => {
      const v = entries.get(c.id);
      return v === undefined || seenState(v) === 2 || filter?.include?.saved === true;
    }).length;
  }

  available(filter?: DealFilter): number {
    return this.loadingDocs() ? 0 : this.pool(filter, this.context(filter?.have)).length;
  }

  view(inputs: EngineInputs): DeckView {
    const { id, ceremony, packs } = this.def;
    const status = this.status(inputs);
    const ctx = this.context(undefined, inputs);
    const doc = readCycle(this.db, id);
    const cycle = currentCycle(doc.done);
    const total = packs.reduce((n, p) => n + (packActive(p, ctx) ? p.count : 0), 0);
    const progress = status === 'ready' ? tideProgress(tideUniverse(this.deckCards(ctx), ctx), readSeen(this.db, id, cycle)) : 0;
    const marks = readMarks(this.db, id);
    const mine = new Set<string>();
    for (const [card, who] of marks.hearts) if (who.includes(this.host.me)) mine.add(card);
    return {
      status, total, progress, cycle, seen: shownSeen(total, progress),
      hearts: { mine, ours: new Set(oursOf(marks, inputs.memberIds)) },
      saved: new Set(marks.saved),
      justCompletedCycle: ceremony !== false && cycle - 1 > (doc.saw?.[this.host.me] ?? 0),
    };
  }

  // ---- stored ids back into cards ------------------------------------------------------------------------------------

  /** What resolve needs in memory for these ids. */
  resolvable(ids: readonly string[], inputs: EngineInputs): 'loading' | 'ready' | 'error' {
    // A pack that is slow or cannot be fetched only matters to the cards that are in it.
    if (!this.loadingDocs() && ids.every((id) => this.holds(id))) return 'ready';
    const deck = this.status(inputs, 'any');
    // On a cold start a bottle may simply not have arrived yet; it must not flash up as resting.
    if (!this.settled && ids.some((id) => isBottleId(id) && !this.find(id))) return 'loading';
    if (deck !== 'ready' || !ids.some(isWildId)) return deck;
    return this.wild === (this as unknown) ? deck : this.wild.status(inputs, 'any');
  }

  ensureResolvable(ids: readonly string[], inputs: EngineInputs): void {
    this.ensure(inputs, 'any');
    if (ids.some(isWildId) && this.wild !== (this as unknown)) this.wild.ensure(inputs, 'any');
  }

  private holds(id: string): boolean { return (isWildId(id) ? this.wild.find(id) : this.find(id)) !== undefined; }

  async resolve(ids: readonly string[]): Promise<Dealt<P>[]> {
    try {
      await this.ready('any', false);
      if (ids.some(isWildId) && this.wild !== (this as unknown)) await this.wild.ready('any', false);
    } catch (e) {
      if (!ids.every((id) => this.holds(id))) throw e;
    }
    return this.resolveNow(ids, this.host.inputs());
  }

  resolveNow(ids: readonly string[], inputs: EngineInputs): Dealt<P>[] {
    const ctx = this.context(undefined, inputs);
    const st = this.standingContext(ctx);
    const inactiveHeat = this.def.packs.some((p) => isHeatPack(p) && packStatus(p) !== 'ready');
    return ids.map((id): Dealt<P> => {
      if (isWildId(id)) return this.wild.resolveWild(id, inputs);
      const card = this.find(id);
      if (!card) {
        // A heat pack that is not in play may well hold it: that is never told apart. Without one, this phone's
        // bundle is simply older than the dealer's. A missing bottle was removed by its author.
        return { id, source: 'resting', ...(isBottleId(id) || inactiveHeat ? {} : { stale: true }) };
      }
      // A heat pack that is not in play rests as a whole, also on a phone that still has its file in memory.
      if (!standing(card, st) || !this.mayShowPackOf(id, ctx)) return { id, source: 'resting' };
      return this.asDealt(card, 'pack', false);
    });
  }

  private resolveWild(id: string, inputs: EngineInputs): Dealt<never> {
    const card = this.find(id) as Card<Wildcard> | undefined;
    if (!card) return { id, source: 'resting', stale: true };
    return standing(card, this.standingContext(this.context(undefined, inputs))) ? { id, source: 'wildcard', card } : { id, source: 'resting' };
  }

  // ---- marks -------------------------------------------------------------------------------------------------------------

  /** Wildcards keep their marks in the wildcard deck, whichever game they turned up in. */
  ownerOf(cardId: string): string { return isWildId(cardId) ? wildcardDeck.def.id : this.def.id; }

  heart(cardId: string, on: boolean): Promise<void> {
    return this.db.batch([heartOp(this.ownerOf(cardId), cardId, this.host.me, on)]);
  }
  saveForLater(cardId: string, on: boolean): Promise<void> {
    return this.db.batch([savedOp(this.ownerOf(cardId), cardId, on, this.host.now())]);
  }
  retire(cardId: string, on = true): Promise<void> {
    return this.db.batch([retiredOp(this.ownerOf(cardId), cardId, on)]);
  }

  async skip(cardId: string, opts?: { quiet?: boolean }): Promise<void> {
    void this.loadDocs();
    await whenCached(this.db, DECK_COLLECTIONS); // right after a cold start nothing would be found, and nothing put back
    if (opts?.quiet) return inLine(this.db, () => this.putBack(cardId));
    const { key, cycle, v, buckets } = this.placeOf(cardId);
    if (v === undefined || seenState(v) !== 1) return;
    await this.db.batch(seenOps(key, cycle, buckets, new Map([[cardId, encodeSeen(seenAt(v), 2)]])));
  }

  /** Undoes what dealing a card wrote about it, as far as it can be read: the counters move on, but they name no card.
   *  What had its turn before stays as it was, and so does a card put back twice in a tide, or the tide could not end. */
  private async putBack(cardId: string): Promise<void> {
    await this.passed.load();
    const { key, cycle, v, buckets } = this.placeOf(cardId);
    const ops: BatchOp[] = [];
    const last = readCycle(this.db, key).last ?? [];
    if (last.includes(cardId)) ops.push({ op: 'merge', coll: CYCLES, id: key, patch: { last: last.filter((id) => id !== cardId) } });
    if (v !== undefined && seenState(v) === 1 && !this.dealt.get(cardId)?.again && !this.passed.in(key, cycle).has(cardId)) {
      ops.push(...seenOps(key, cycle, buckets, new Map([[cardId, null]])));
      // Only the deal that found a bottle can be undone. One from the Ours pile or a later turn was found long before.
      const bottle = this.bottles().get(cardId)?.c;
      if (bottle && key === this.def.id && bottle.dealtNo === v) ops.push(undealtOp(bottle.id));
    }
    this.passed.add(key, cycle, cardId);
    if (ops.length) await this.db.batch(ops);
  }

  /** Where a card was dealt: the pile, its running tide and the entry there. */
  private placeOf(cardId: string): { key: string; cycle: number; v: number | undefined; buckets: number } {
    const deckId = this.ownerOf(cardId);
    // The Ours pile keeps its own state. A card another phone dealt, or this one before a restart, is taken to come from
    // the pile where it sits closest to the end of the trail; at the same place from Ours, which it reached later.
    const keys = [deckId, oursKey(deckId)].map((key) => {
      const last = readCycle(this.db, key).last ?? [];
      const at = last.lastIndexOf(cardId);
      return { key, back: at < 0 ? Infinity : last.length - at };
    });
    const { key } = this.dealt.get(cardId) ?? (keys[1].back < Infinity && keys[1].back <= keys[0].back ? keys[1] : keys[0]);
    const cycle = currentCycle(readCycle(this.db, key).done);
    return { key, cycle, v: readSeen(this.db, key, cycle).get(cardId),
      buckets: isWildId(cardId) ? bucketsOf(wildcardDeck.def) : bucketsOf(this.def) };
  }

  /** This member has seen the ceremony of the last finished tide. */
  async closeCeremony(): Promise<void> {
    const finished = currentCycle(readCycle(this.db, this.def.id).done) - 1;
    if (finished < 1) return;
    await this.db.batch([{ op: 'merge', coll: CYCLES, id: this.def.id, patch: { saw: { [this.host.me]: finished } } }]);
  }

  isOurs(cardId: string, memberIds: readonly string[]): boolean {
    return oursOf(readMarks(this.db, this.ownerOf(cardId)), memberIds).includes(cardId);
  }

  revOf(cardId: string): number { return (isWildId(cardId) ? this.wild.find(cardId) : this.find(cardId))?.rev ?? 1; }
}

// ---- one deal in progress ----------------------------------------------------------------------------------------------------

interface RunInit<P> {
  db: Db; now(): number; key: string; buckets: number; quiet: boolean; seed: string;
  pool: Card<P>[]; universe: Card<P>[]; ids: string[];
  spacing: DeckDef<P>['spacing']; preferMood?: Mood;
  order(ids: string[], seed: string, cycle: number, guard: string[]): string[];
  find(id: string): Card<P> | undefined;
  /** What this phone's member put back quietly in a tide. */
  passed(cycle: number): ReadonlySet<string>;
}

/** A working copy of a deck's dealing state: read once, changed in memory, written back as one batch. */
class Run<P> {
  readonly seed: string;
  readonly key: string;
  cycle: number;
  cadence: Cadence;
  /** Tides finished during this deal: [tide number, how many cards it held]. */
  readonly finished: [number, number][] = [];

  private entries: Map<string, number>;
  private prev: ReadonlyMap<string, number>;
  private last: string[];
  private prevCard: Card<P> | undefined;
  private left: Card<P>[];
  private readonly poolIds: ReadonlySet<string>;
  private readonly n: number;
  /** What pickDeal needs of the running tide, kept in step with `entries` instead of rebuilt for every slot. */
  private seen = new Set<string>();
  private skipped = new Set<string>();
  private prevSeen: ReadonlySet<string> | undefined;
  private order: string[] = [];
  private count = 0;
  private touched = new Map<number, Map<string, number>>();

  constructor(private readonly init: RunInit<P>) {
    const doc: CycleDoc = readCycle(init.db, init.key);
    this.seed = init.seed;
    this.key = init.key;
    this.cycle = currentCycle(doc.done);
    this.cadence = cadenceOf(doc);
    this.n = doc.n ?? 0;
    this.last = [...(doc.last ?? [])];
    this.entries = new Map(readSeen(init.db, init.key, this.cycle));
    this.prev = this.cycle > 1 ? readSeen(init.db, init.key, this.cycle - 1) : new Map();
    this.left = init.pool.slice();
    this.poolIds = new Set(init.pool.map((c) => c.id));
    const lastId = this.last.at(-1);
    this.prevCard = lastId === undefined ? undefined : init.find(lastId);
    this.openTide();
  }

  private openTide(): void {
    this.seen = new Set();
    this.skipped = new Set();
    for (const [id, v] of this.entries) (seenState(v) === 2 ? this.skipped : this.seen).add(id);
    // For the member who put it back such a card waits like a skipped one; for the other it is simply fresh.
    for (const id of this.init.passed(this.cycle)) if (!this.entries.has(id)) this.skipped.add(id);
    this.prevSeen = this.cycle > 1 ? new Set(this.prev.keys()) : undefined;
    this.order = this.init.order(this.init.ids, this.seed, this.cycle, guardFrom(this.prev));
  }

  /** The next ordinary card, recorded as seen; null when nothing may be dealt any more. */
  pick(bottleWaiting = false): { card: Card<P>; again: boolean } | null {
    let card = this.choose(false);
    if (!card && this.rollIfDone()) card = this.choose(false);
    card ??= this.choose(true, new Set(this.last));
    // A pool of twenty or fewer can sit entirely inside the trail. A short round is worse than an early repeat.
    card ??= this.choose(true, this.shortTrail());
    if (!card) return null;
    const before = this.entries.get(card.id);
    const again = before !== undefined && seenState(before) !== 2;
    this.record(card, isBottleId(card.id) ? 'bottle' : 'card', bottleWaiting, true);
    return { card, again };
  }

  /** The most recent half of what this pool can deal. It moves along with every card, so a small pool still goes
   *  all the way round: a card returns only after at least half of the others. */
  private shortTrail(): ReadonlySet<string> {
    const recent = this.last.filter((id) => this.poolIds.has(id));
    return new Set(recent.slice(Math.max(0, recent.length - (this.poolIds.size >> 1))));
  }

  /** Records a card as dealt and returns its entry. `recycled` bottles count as ordinary cards for the cadence. */
  record(card: Card<P>, kind: SlotKind, bottleWaiting: boolean, recycled = false): number {
    const value = encodeSeen(this.n + this.count, dealtState(this.entries.get(card.id)));
    this.entries.set(card.id, value);
    this.seen.add(card.id);
    this.skipped.delete(card.id);
    let touched = this.touched.get(this.cycle);
    if (!touched) this.touched.set(this.cycle, (touched = new Map()));
    touched.set(card.id, value);
    this.last = [...this.last.filter((id) => id !== card.id), card.id].slice(-TRAIL);
    this.left = this.left.filter((c) => c.id !== card.id);
    this.prevCard = card;
    this.count++;
    this.cadence = { ...advance(this.cadence, recycled ? 'card' : kind, bottleWaiting), tail: kind };
    return value;
  }

  /** A wildcard took the slot: the cadence moves on, the deck's own cards do not. */
  countOther(kind: SlotKind, bottleWaiting: boolean): void {
    this.cadence = advance(this.cadence, kind, bottleWaiting);
    this.count++;
  }

  finish(): void { this.rollIfDone(); }

  ops(): BatchOp[] {
    if (this.count === 0 && this.finished.length === 0) return [];
    const { db, key, buckets, quiet } = this.init;
    const ops: BatchOp[] = [];
    for (const [cycle, entries] of this.touched) ops.push(...seenOps(key, cycle, buckets, entries));
    ops.push({
      op: 'merge', coll: CYCLES, id: key,
      patch: {
        last: this.last, sinceWild: this.cadence.sinceWild, wilds: this.cadence.wilds,
        sinceBottle: this.cadence.sinceBottle, bottles: this.cadence.bottles, tail: this.cadence.tail,
        ...(quiet ? { quiet: true } : {}),
        ...(this.finished.length ? { done: Object.fromEntries(this.finished.map(([c]) => [String(c), this.init.now()])) } : {}),
      },
    });
    if (this.count) ops.push({ op: 'inc', coll: CYCLES, id: key, field: 'n', by: this.count });
    const lastFinished = this.finished.at(-1);
    if (lastFinished) ops.push(...sweepOps(db, key, lastFinished[0]));
    return ops;
  }

  private choose(repeats: boolean, trail?: ReadonlySet<string>): Card<P> | null {
    return pickDeal(this.left, this.seen, this.order, 1, this.init.spacing, this.prevCard ? [this.prevCard] : [], {
      skipped: this.skipped, trail, repeats, preferMood: this.init.preferMood, prevSeen: this.prevSeen,
      age: (id) => seenAt(this.entries.get(id) ?? 0),
    })[0] ?? null;
  }

  private rollIfDone(): boolean {
    if (!tideComplete(this.init.universe, this.entries)) return false;
    this.finished.push([this.cycle, this.init.universe.length]);
    this.prev = this.entries;
    this.entries = new Map();
    this.cycle++;
    this.openTide();
    return true;
  }
}
