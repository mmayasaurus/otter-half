// The battle driver without React. Two phones may both run it for one fight: whoever sees both plans first writes the
// exchange with compare-and-set, and the other one throws its own result away.
import { ConflictError, OfflineError } from '@/core/sdk';
import type { BatchOp } from '@/core/sdk';
import { ENGINE_V, echoAction, isLegal, resolveRound, startBattle, stateHash } from '@/kits/rpg-engine';
import type { Action, BattleEvent, BattleState, ContentIndex, Id, MemberId, Tempo } from '@/kits/rpg-engine';
import { CONFLICT_WAIT_MS, DOC_V, FRAY_ID, RESOLVE_YIELD_MS } from './constants';
import type { CollectionKey } from './constants';
import { loadContent, myId } from './ctx';
import type { Ctx } from './ctx';
import type { PlayedMarks } from './device';
import { RpgError } from './errors';
import { DEFAULT_ORDERS } from './party';
import { isBattle } from './runs';
import { sealCtx } from './sealCtx';
import type { Seals, SealView } from './seals';
import { asRpgError } from './store';
import type { AssistsDoc, BattleDriver, ExpeditionDoc, HeroDoc, PlanPayload, ReceiptDoc, RunBattle, RunDoc, SealDoc, Seat } from './types';

const SEATS: readonly Seat[] = ['a', 'b'];
const other = (s: Seat): Seat => (s === 'a' ? 'b' : 'a');
const FOLLOWS: readonly CollectionKey[] = ['runs', 'seals', 'orders', 'assists', 'campaign', 'heroes', 'stations', 'expeditions'];

export type DriverView = Omit<BattleDriver, 'plan'> & { plan: SealView<PlanPayload> };

export interface ExchangeInput {
  state: BattleState;
  /** One entry per seat; `null` payload: Fray holds this end. */
  plans: Record<Seat, PlanPayload | null>;
  memberOf: Record<Seat, MemberId>;
  orders: Record<Seat, Parameters<typeof echoAction>[2]>;
  tokens: Record<Seat, AssistsDoc['tokens']>;
  seedKey: string;
}
export interface Exchange {
  state: BattleState; events: BattleEvent[]; rounds: number;
  used: { memberId: MemberId; tokenId: string }[];
  /** Plans that no longer fitted and became a Guard. */
  swapped: { seat: Seat; round: number; action: Action }[];
}

/** Pure: plays as many rounds as the shorter real plan has actions, one at a time. */
export function playExchange(i: ExchangeInput, c: ContentIndex): Exchange {
  const real = SEATS.filter((s) => i.plans[s] !== null);
  const k = Math.min(3, Math.max(1, Math.min(...real.map((s) => i.plans[s]!.actions.length))));
  let state = i.state;
  const events: BattleEvent[] = [];
  const used: Exchange['used'] = [];
  const swapped: Exchange['swapped'] = [];
  let rounds = 0;
  for (let n = 0; n < k && !state.outcome; n++) {
    const acts = {} as Record<Seat, Action>;
    for (const s of SEATS) {
      const mine = i.plans[s];
      const theirs = i.plans[other(s)];
      let act: Action | undefined;
      if (mine) act = mine.actions[n];
      else {
        const ask = theirs?.assist?.round === n ? theirs.assist : undefined;
        const token = ask && !used.length ? i.tokens[s].find((t) => t.id === ask.tokenId) : undefined;
        if (token && ask) {
          const assist: Action = { use: token.skillId, targets: ask.targets, assistOf: i.memberOf[s] };
          if (isLegal(state, s, assist, c)) {
            act = assist;
            used.push({ memberId: i.memberOf[s], tokenId: token.id });
          }
        }
        act ??= echoAction(state, s, i.orders[s], c, i.seedKey, {
          ...(theirs?.actions[n] ? { partnerAction: theirs.actions[n] } : {}), ...(theirs?.signal ? { partnerSignal: theirs.signal } : {}),
        }).action;
      }
      if (!act || !isLegal(state, s, act, c)) {
        if (act) swapped.push({ seat: s, round: n, action: act });
        act = { use: 'guard', targets: [s] };
      }
      acts[s] = act;
    }
    const next = resolveRound(state, acts, c, i.seedKey);
    state = next.state;
    events.push(...next.events);
    rounds += 1;
  }
  return { state, events, rounds, used, swapped };
}

type Work = 'starting' | 'resolving' | 'fray';
const MAX_FAILURES = 3;

export type DriverCore = ReturnType<typeof createDriver>;

export function createDriver(x: Ctx, seals: Seals, played: PlayedMarks, runId: string) {
  const { store, env, read, here } = x;
  const ctx = sealCtx('plan', runId);
  const listeners = new Set<() => void>();
  let stops: (() => void)[] = [];
  let version = 0;
  let cached: { version: number; view: DriverView } | null = null;
  /** The newest version of the run the server has confirmed: an exchange still on its way is never shown. */
  let shown: RunDoc | undefined;
  let seenExchanges: number | null = null;
  let frayMode = false;
  let busy: Work | null = null;
  /** Unknown errors in a row: after a few the fight counts as one that cannot go on here. */
  let failures = 0;
  let waitingOffline = false;
  let content: ContentIndex | undefined;
  let cancelWait: (() => void) | null = null;
  let waitFor = '';
  let cancelGate: (() => void) | null = null;

  function changed(): void {
    version += 1;
    for (const cb of [...listeners]) cb();
  }

  const memberOf = (b: RunBattle | undefined, seat: Seat): MemberId | undefined =>
    b?.state.units.find((u) => u.uid === seat)?.memberId;
  const mySeat = (b: RunBattle | undefined): Seat | null => SEATS.find((s) => memberOf(b, s) === read.me()) ?? null;
  /** Whoever holds the other end in this fight: it keeps the party it started with. */
  const otherEnd = (b: RunBattle | undefined): MemberId => {
    const seat = mySeat(b);
    return (seat && memberOf(b, other(seat))) || seals.otherEnd();
  };
  const planOpts = (b: RunBattle | undefined): { epoch: number; runId: string; open: boolean } =>
    ({ epoch: b?.round ?? 1, runId, open: read.settings().openTable });

  function lockedPlan(b: RunBattle, seat: Seat): SealDoc<PlanPayload> | undefined {
    const id = memberOf(b, seat);
    const seal = id ? seals.stored<PlanPayload>(ctx, id) : undefined;
    return seal?.locked && seal.epoch === b.round ? seal : undefined;
  }
  const byFray = (s: SealDoc | undefined): boolean => s?.by === FRAY_ID;

  function canFrayNow(run: RunDoc | undefined): boolean {
    const b = run?.battle;
    if (!run || !b || run.status !== 'open' || b.phase !== 'plan' || !mySeat(b)) return false;
    const theirs = lockedPlan(b, other(mySeat(b)!));
    if (theirs && !byFray(theirs)) return false;
    if (otherEnd(b) === FRAY_ID) return true;
    const gate = read.gateOf(run).state;
    return !here.partnerInRun(runId) && (gate === 'open' || gate === 'released');
  }
  const holdsByFray = (b: RunBattle | undefined): boolean => {
    const seat = mySeat(b);
    return otherEnd(b) === FRAY_ID || frayMode || Boolean(b && seat && byFray(lockedPlan(b, other(seat))));
  };
  const tempoNow = (b: RunBattle | undefined): Tempo => (here.partnerInRun(runId) ? 'live' : holdsByFray(b) ? 'echo' : 'relay');

  // ---------------------------------------------------------------------------------------------- start

  async function begin(): Promise<void> {
    const c = content!;
    const run = store.read<RunDoc>('runs', runId);
    if (!run || run.data.battle || run.data.status !== 'open') return;
    const o = run.data.origin;
    const expedition = 'expeditionId' in o ? store.get<ExpeditionDoc>('expeditions', o.expeditionId) : undefined;
    const party = read.snapshot(expedition?.id);
    if (!party) throw new RpgError('not-available', 'no party yet');
    const chapterId = expedition?.chapterId ?? read.campaign()?.chapterId;
    const conditionId: Id | undefined = expedition && chapterId && c.has('chapter', chapterId)
      ? c.region(c.chapter(chapterId).regionId).conditionId : undefined;
    // an old place played again off the path, or on the Far Lines, keeps up with the party
    const scaled = !expedition || expedition.kind === 'far';
    const state = startBattle(c.encounter(run.data.defId), party, c, run.data.seedKey, {
      ...(scaled ? { level: run.data.level } : {}), conditionIds: conditionId ? [conditionId] : [],
    });
    const battle: RunBattle = {
      engineV: ENGINE_V, round: 1, phase: 'plan', state, lastEvents: [], lastFrom: 0, exchanges: 0, resolvedBy: myId(x), tempo: 'live', real: [],
    };
    await env.db.batch([store.cas('runs', runId, { ...run.data, battle }, run)]);
  }

  // ---------------------------------------------------------------------------------------------- resolve

  async function resolve(): Promise<void> {
    const c = content!;
    const run = store.read<RunDoc>('runs', runId);
    const b = run?.data.battle;
    if (!run || !b || run.data.status !== 'open' || b.phase !== 'plan') return;
    const [lockA, lockB] = [lockedPlan(b, 'a'), lockedPlan(b, 'b')];
    if (!lockA || !lockB) return; // taken back while this phone waited its turn
    const locks = { a: lockA, b: lockB };
    const planOf = (s: Seat): PlanPayload | null => (byFray(locks[s]) ? null : locks[s].payload ?? null);
    const plans = { a: planOf('a'), b: planOf('b') };
    const members = { a: memberOf(b, 'a')!, b: memberOf(b, 'b')! };
    const tokens = { a: read.assists(members.a).tokens, b: read.assists(members.b).tokens };
    const ordersOf = (s: Seat): ExchangeInput['orders'][Seat] => {
      const own = read.orders(members[s]);
      if (own) return own;
      const unit = b.state.units.find((u) => u.uid === s);
      if (!unit?.calling) return DEFAULT_ORDERS;
      try {
        return env.content.defaultOrders(c, unit.calling, unit.level);
      } catch {
        return DEFAULT_ORDERS;
      }
    };
    const out = playExchange({ state: b.state, plans, memberOf: members, orders: { a: ordersOf('a'), b: ordersOf('b') }, tokens, seedKey: run.data.seedKey }, c);
    const real = SEATS.filter((s) => plans[s]).map((s) => members[s]);
    const battle: RunBattle = {
      engineV: ENGINE_V, round: b.round + out.rounds, phase: out.state.outcome ? 'done' : 'plan', state: out.state, lastEvents: out.events,
      lastFrom: b.round, exchanges: b.exchanges + 1, resolvedBy: myId(x),
      tempo: real.length > 1 ? (here.partnerInRun(runId) ? 'live' : 'relay') : 'echo',
      real: [...new Set([...b.real, ...real])], hash: stateHash(out.state),
    };
    const ops: BatchOp[] = [store.cas('runs', runId, { ...run.data, battle }, run)];
    for (const u of out.used) {
      const doc = store.read<AssistsDoc>('assists', u.memberId);
      if (doc) ops.push(store.cas('assists', u.memberId, { ...doc.data, tokens: doc.data.tokens.filter((t) => t.id !== u.tokenId) }, doc));
    }
    await env.db.batch(ops);
  }

  function later(ms: number, reason: string): void {
    if (cancelWait && waitFor === reason) return;
    cancelWait?.();
    waitFor = reason;
    cancelWait = env.after(ms, () => { cancelWait = null; tick(true); });
  }
  function stopWaiting(): void {
    cancelWait?.();
    cancelWait = null;
    waitFor = '';
  }

  function follow(): void {
    const snap = store.read<RunDoc>('runs', runId);
    if (snap && snap.pending && shown) return;
    if (snap?.pending && busy) return;
    shown = snap?.data;
    const now = shown?.battle?.exchanges;
    if (now === undefined) return;
    if (seenExchanges !== null && now > seenExchanges) {
      waitingOffline = false;
      x.emit({ t: 'round-resolved', runId, byMe: shown?.battle?.resolvedBy === read.me() });
      // "yours opens it" has been answered. The phone that resolved the round says so, before the next one can be sent;
      // an invitation to a Together moment stays until they come, or until it is over
      const note = store.get<ReceiptDoc>('receipts', `notice.${runId}`)?.notice;
      if (note?.open && note.kind === 'plan' && shown?.battle?.resolvedBy === read.me()) void x.moments.resolved(runId).catch(() => undefined);
    }
    seenExchanges = now;
  }

  /** A Together moment opens to Fray by the clock alone, so somebody has to look again then. */
  function watchGate(): void {
    cancelGate?.();
    const gate = shown?.status === 'open' ? read.gateOf(shown) : undefined;
    cancelGate = gate?.state === 'waiting' ? env.after(Math.max(1, gate.until! - env.now()), () => { cancelGate = null; tick(); }) : null;
  }

  /** Looks at the fight as it stands and does the one next thing, if there is one. */
  function tick(waited = false): void {
    if (!stops.length) return;
    follow();
    watchGate();
    changed();
    if (busy || !content || store.needsUpdate() || failures >= MAX_FAILURES) return;
    const run = store.read<RunDoc>('runs', runId);
    if (!run || run.pending || run.data.status !== 'open' || !isBattle(run.data)) { stopWaiting(); return; }
    const b = run.data.battle;
    if (!b) { act('starting', begin); return; }
    if (b.phase !== 'plan') { stopWaiting(); return; }
    const A = lockedPlan(b, 'a');
    const B = lockedPlan(b, 'b');
    const seat = mySeat(b);
    const [mine, theirs] = seat === 'b' ? [B, A] : [A, B];
    // my plan is in and Fray holds the other end: also after a plan that was sealed offline, or before a reload
    if (seat && mine && !byFray(mine) && !theirs && holdsByFray(b) && canFrayNow(run.data)) {
      act('fray', () => seals.frayLock(ctx, planOpts(b), otherEnd(b)));
      return;
    }
    if (!A || !B || (byFray(A) && byFray(B))) { stopWaiting(); waitingOffline = false; return; }
    // the phone that sealed last goes first; the other one steps in if nothing has happened 700 ms later
    const last: Seat = (B.lockedAt ?? 0) >= (A.lockedAt ?? 0) ? 'b' : 'a';
    const lastWriter = byFray(last === 'a' ? A : B) ? memberOf(b, other(last)) : memberOf(b, last);
    if (lastWriter !== read.me() && !waited && env.online()) { later(RESOLVE_YIELD_MS, `round ${b.round}`); return; }
    act('resolving', resolve);
  }

  function act(what: Work, run: () => Promise<void>): void {
    if (!env.online()) {
      if (!waitingOffline && what !== 'starting') { waitingOffline = true; changed(); }
      return; // the connection coming back ticks again
    }
    stopWaiting();
    busy = what;
    changed();
    let retryIn = 0;
    // Fray's lock is a transaction of its own and takes its own turn
    (what === 'fray' ? run() : store.exclusive(run)).then(
      () => { waitingOffline = false; failures = 0; },
      (err: unknown) => {
        // refused: whatever this phone worked out is gone, and the next look starts from what the winner wrote
        if (err instanceof ConflictError) retryIn = CONFLICT_WAIT_MS;
        else if (err instanceof OfflineError || (err instanceof RpgError && err.reason === 'offline')) {
          waitingOffline = what !== 'starting';
          if (env.online()) retryIn = CONFLICT_WAIT_MS * 4; // no answer, though the line looks open
        }
        else if (err instanceof RpgError && err.reason === 'stale') retryIn = CONFLICT_WAIT_MS;
        else {
          failures += 1;
          if (failures < MAX_FAILURES) retryIn = CONFLICT_WAIT_MS * 4;
          if (failures === 1) console.error('[rpg-save] the battle driver could not go on', err);
        }
      },
    ).then(() => {
      busy = null;
      if (!stops.length) return;
      if (retryIn) later(retryIn, 'again');
      follow();
      if (!retryIn) tick();
      else {
        changed();
        // a refusal has already brought the winner's version: look at once if it moved the fight on
        if (retryIn === CONFLICT_WAIT_MS) tick();
      }
    });
  }

  // ---------------------------------------------------------------------------------------------- the player's side

  const liveBattle = (): RunBattle | undefined => shown?.battle;

  async function continueWithFray(): Promise<void> {
    const b = liveBattle();
    if (!canFrayNow(shown) || !b) throw new RpgError('not-available', 'not right now');
    const end = otherEnd(b);
    if (!seals.view<PlanPayload>(ctx, planOpts(b), end).mine?.locked) throw new RpgError('invalid', 'seal your own plan first');
    await seals.frayLock(ctx, planOpts(b), end);
  }

  async function lock(p: PlanPayload): Promise<void> {
    const b = liveBattle();
    if (!b || shown?.status !== 'open' || b.phase !== 'plan' || !mySeat(b)) throw new RpgError('stale', 'nothing to plan right now');
    const max = maxActions();
    if (!p?.actions?.length || p.actions.length > max) throw new RpgError('invalid', `1 to ${max} actions`);
    await seals.lock(ctx, planOpts(b), p, otherEnd(b));
    tick(); // Fray takes the other end if it is theirs to hold; offline that waits for the connection
  }

  const maxActions = (): 1 | 3 => (tempoNow(liveBattle()) === 'live' ? 1 : 3);

  function view(): DriverView {
    if (cached && cached.version === version) return cached.view;
    const run = shown;
    const b = run?.battle;
    const mark = played.get(runId);
    const fresh = Boolean(b && b.exchanges > 0 && mark.round < b.round);
    const seat = mySeat(b);
    const partnerSeat = seat ? other(seat) : null;
    const end = otherEnd(b);
    const status: BattleDriver['status'] = store.needsUpdate() ? 'needs-update'
      : !run ? 'loading'
        : run.status === 'done' || b?.phase === 'done' ? 'done'
          : failures >= MAX_FAILURES ? 'failed'
            : !b ? (content ? 'starting' : 'loading')
              : busy === 'resolving' ? 'resolving' : 'plan';
    const v: DriverView = {
      run, status, tempo: tempoNow(b), maxActions: maxActions(),
      plan: seals.view<PlanPayload>(ctx, planOpts(b), end),
      canFray: canFrayNow(run), frayMode: frayMode || end === FRAY_ID,
      setFrayMode, continueWithFray, bankAssist, unbankAssist,
      partnerAssists: partnerSeat && end !== FRAY_ID && canFrayNow(run) ? read.assists(end).tokens.map(({ id, skillId }) => ({ id, skillId })) : [],
      eventsToPlay: fresh ? b!.lastEvents : [], playingFrom: b?.lastFrom ?? 0,
      missedExchanges: b ? Math.max(0, b.exchanges - mark.exchanges - 1) : 0,
      ackPlayed, waitingOffline,
    };
    cached = { version, view: v };
    return v;
  }

  function setFrayMode(on: boolean): void {
    frayMode = on;
    changed();
    tick(); // switched on after my plan was sealed: Fray can take the other end right away
  }

  function ackPlayed(round: number): void {
    const mark = played.get(runId);
    const b = liveBattle();
    if (round <= mark.round) return;
    // an older playback ending late must not count exchanges it never showed
    played.set(runId, { round, exchanges: b && round >= b.round ? b.exchanges : Math.max(mark.exchanges, (b?.exchanges ?? 1) - 1) });
    changed();
  }

  async function bankAssist(skillId: Id): Promise<void> {
    const me = myId(x);
    await store.tx<void>({
      derive: () => {
        const h = store.get<HeroDoc>('heroes', me);
        if (!h) throw new RpgError('not-available', 'a Tender first');
        if (!h.skillIds.includes(skillId)) throw new RpgError('invalid', 'one of the four equipped skills');
        const was = store.read<AssistsDoc>('assists', me);
        const { tokens, cap } = read.assists(me);
        if (tokens.length >= cap) throw new RpgError('full');
        const next: AssistsDoc = { v: DOC_V.assists, memberId: me, tokens: [...tokens, { id: env.newId(), skillId, bankedAt: env.now() }] };
        return { ops: [store.cas('assists', me, next, was)], result: undefined };
      },
    });
  }
  async function unbankAssist(tokenId: string): Promise<void> {
    const me = myId(x);
    await store.tx<void>({
      derive: () => {
        const was = store.read<AssistsDoc>('assists', me);
        if (!was?.data.tokens.some((t) => t.id === tokenId)) return { ops: [], result: undefined };
        return { ops: [store.cas('assists', me, { ...was.data, tokens: was.data.tokens.filter((t) => t.id !== tokenId) }, was)], result: undefined };
      },
    });
  }

  function start(): void {
    if (stops.length) return;
    failures = 0;
    const again = (): void => tick();
    stops = [store.subscribe(FOLLOWS, again), here.subscribe(again), env.onOnline(again), seals.subscribe(changed)];
    tick();
    fetchContent();
  }
  function fetchContent(): void {
    if (content || !stops.length) return;
    loadContent(x).then((c) => { content = c; tick(); }, (err: unknown) => {
      if (!(asRpgError(err) instanceof RpgError)) console.error('[rpg-save] content for this fight did not load', err);
      if (stops.length) env.after(CONFLICT_WAIT_MS * 4, fetchContent);
    });
  }
  function stop(): void {
    stopWaiting();
    cancelGate?.();
    cancelGate = null;
    for (const s of stops) s();
    stops = [];
    void seals.flushDrafts(ctx);
  }

  return {
    runId, start, stop, view, refresh: changed, lock, continueWithFray, setFrayMode, ackPlayed, bankAssist, unbankAssist,
    draft: (p: PlanPayload): void => seals.draft(ctx, planOpts(liveBattle()), p),
    unlock: (): Promise<void> => seals.unlock(ctx, planOpts(liveBattle()), otherEnd(liveBattle())),
    subscribe(cb: () => void): () => void { listeners.add(cb); return () => { listeners.delete(cb); }; },
  };
}
