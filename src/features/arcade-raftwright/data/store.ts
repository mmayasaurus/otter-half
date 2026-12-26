// Everything Raftwright keeps: my private runs, the one Shared Deck (compare-and-set), emotes and the fleet.
import { useEffect, useState } from 'react';
import { ConflictError, OfflineError, db, now, session, useDoc, useMe } from '@/core/sdk';
import type { BatchOp, Doc, Json, Member } from '@/core/sdk';
import { activity, day, notify, stats, useMySetting } from '@/core/services';
import { link } from '@/core/nav';
import { newSeed, recordOutcome, rewardMoment, submitCoopRecord } from '@/kits/arcade-kit';
import type { ComfortLevel, RunContext } from '@/kits/arcade-kit';
import { copy } from '../content';
import { bundle } from '../logic/bundles';
import { fleetView, hasOpenLash, unclaimedMilestones } from '../logic/fleet';
import type { MarkOwner } from '../logic/marks';
import { RULES_VERSION, isCoreState, type PlaceInfo } from '../logic/rules';
import { countsAsJointWin, launchShared, launchedDeck, newSharedDeck, placeShared, undoShared } from '../logic/shared';
import type { FleetMilestonesDoc, FleetTotalDoc, LaunchedDeck, MarksDoc, RunDoc, Seat, SharedDeckDoc, Variant } from '../logic/types';

export const GAME_ID = 'arcade-raftwright';

const C = {
  runs: `${GAME_ID}.runs`,
  decks: `${GAME_ID}.decks`,
  marks: `${GAME_ID}.marks`,
  fleet: `${GAME_ID}.fleet`,
} as const;
const DECK_ID = 'shared';

const json = (value: unknown): Json => value as Json;

/** Side work that must never stop the game: a missing connection is expected, anything else is reported. */
function background(what: string, work: () => Promise<unknown>): void {
  work().catch((error: unknown) => {
    if (!(error instanceof OfflineError)) console.warn(`[raftwright] could not ${what}`, error);
  });
}

// ---------------------------------------------------------------- my runs

export type Slot = string;

/** One saved run per variant, one for the daily, one per challenge. */
export function slotFor(variant: Variant, context: RunContext): Slot {
  if (context.kind === 'daily') return 'daily';
  if (context.kind === 'challenge') return `c-${context.challengeId}`;
  return variant;
}

const isRunDoc = (value: unknown): value is RunDoc =>
  !!value && typeof value === 'object' && isCoreState((value as Partial<RunDoc>).core);

const ANSWER_LIMIT_MS = 4000;

/**
 * False while "nothing here" may only mean "not here yet": a new device or an emptied browser starts without a cache.
 * True once the server has answered, when we are offline, or after a few seconds of silence.
 */
function useAnswered(coll: string, limitMs = ANSWER_LIMIT_MS): boolean {
  const [answered, setAnswered] = useState(false);
  useEffect(() => {
    let live = true;
    const done = (): void => {
      if (live) setAnswered(true);
    };
    const timer = setTimeout(done, limitMs);
    db.load(coll).then(done, done);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [coll, limitMs]);
  return answered;
}

/** Where the services keep a member's own settings (docs/api/services.md, "Collections the services own"). */
const MY_SETTINGS = 'core.mysettings';
/** Long enough for a phone that has just been opened, short enough not to hold up a screen. */
const REMEMBER_LIMIT_MS = 1500;

/**
 * Something this partner has already seen. A plain setting reads as its fallback until it has been loaded, which would
 * show a "first time" again after every reload; `known` says when the value can be trusted. `none` must be a constant.
 */
export function useRemembered<T>(key: string, none: T): { value: T; known: boolean; remember: (value: T) => Promise<void> } {
  const [value, remember] = useMySetting<T>(`${GAME_ID}.${key}`, none);
  const answered = useAnswered(MY_SETTINGS, REMEMBER_LIMIT_MS);
  return { value, known: answered || value !== none, remember };
}

/** `loading` holds until a missing or finished run is known to be the last word, so a fresh deck never overwrites a kept one. */
export function useSavedRun(slot: Slot): { run: RunDoc | undefined; loading: boolean } {
  const me = useMe();
  const { data, loading } = useDoc<RunDoc>(C.runs, `${me.id}.${slot}`);
  const answered = useAnswered(C.runs);
  const run = isRunDoc(data) ? data : undefined;
  return { run, loading: loading || (!isResumable(run) && !answered) };
}

export function saveRun(memberId: string, slot: Slot, run: RunDoc): void {
  background('save the run', () => db.set(C.runs, `${memberId}.${slot}`, run, { private: true }));
}

/** A run that can still be continued (its rules are ours and "See how you did" has not been tapped). */
export function isResumable(run: RunDoc | undefined): run is RunDoc {
  return !!run && run.rulesVersion === RULES_VERSION && run.core.status !== 'over' && run.core.status !== 'finished';
}

const KEEP_CHALLENGE_RUNS_MS = 7 * 86_400_000;

/** Runs of challenges that were counted more than a week ago are of no use to anyone. */
export function tidyRuns(memberId: string): void {
  background('tidy old runs', async () => {
    const docs = await db.fetch<RunDoc>(C.runs);
    const old = docs.filter((d) => d.id.startsWith(`${memberId}.c-`) && d.data?.submitted && now() - d.updatedAt > KEEP_CHALLENGE_RUNS_MS);
    if (old.length > 0) await db.batch(old.slice(0, 50).map((d): BatchOp => ({ op: 'del', coll: C.runs, id: d.id })));
  });
}

// ---------------------------------------------------------------- the fleet

function sectionIncs(memberId: string, by: 1 | -1): BatchOp[] {
  return [
    { op: 'inc', coll: C.fleet, id: 'total', field: 'sections', by },
    { op: 'inc', coll: C.fleet, id: 'total', field: `by.${memberId}`, by },
  ];
}

/** Solo lashes: works offline and syncs later. */
export function bankSection(memberId: string, by: 1 | -1): void {
  background('bank a raft section', () => db.batch(sectionIncs(memberId, by)));
}

export function useFleet(): { total: FleetTotalDoc; loading: boolean } {
  const { data, loading } = useDoc<FleetTotalDoc>(C.fleet, 'total');
  return { total: data ?? {}, loading };
}

/** Sections nobody can take back any more. A milestone must never be paid for one that may still be undone. */
function settledSections(): number {
  const total = db.get<FleetTotalDoc>(C.fleet, 'total');
  const meId = session.get().me?.id;
  if (!total?.data || !meId) return 0;
  const deck = db.get<SharedDeckDoc>(C.decks, DECK_ID)?.data;
  const openDeck = isDeckDoc(deck) && hasOpenLash(deck);
  const openRuns = db.list<RunDoc>(C.runs).filter((d) => d.id.startsWith(`${meId}.`) && isRunDoc(d.data) && hasOpenLash(d.data)).length;
  // My partner's solo decks are private. When the newest section is theirs it may still be open there, so it is left
  // out here; their own phone celebrates it as soon as it is settled.
  const theirs = total.updatedBy !== meId && !(openDeck && deck.undo?.by === deck.seats.indexOf(total.updatedBy)) ? 1 : 0;
  return (total.data.sections ?? 0) - openRuns - (openDeck ? 1 : 0) - theirs;
}

/**
 * Celebrate raft counts reached for the first time. Only the phone whose claim is accepted grants and posts.
 */
export async function claimMilestones(): Promise<number[]> {
  await Promise.all([C.fleet, C.decks, C.runs].map((coll) => db.load(coll)));
  const seen = fleetView(settledSections()).rafts;
  const known = db.get<FleetMilestonesDoc>(C.fleet, 'milestones')?.data?.claimed ?? [];
  const won: number[] = [];
  for (const n of unclaimedMilestones(seen, known)) {
    let applied = false;
    await db.update<FleetMilestonesDoc>(C.fleet, 'milestones', (cur) => {
      const claimed = cur?.claimed ?? [];
      applied = !claimed.includes(n);
      return { claimed: applied ? [...claimed, n].sort((a, b) => a - b) : claimed };
    });
    if (!applied) continue;
    won.push(n);
    const key = `${GAME_ID}:fleet:${n}`;
    background('reward a fleet milestone', () => rewardMoment('coop.milestone', { gameId: GAME_ID, key, big: n >= 25 }));
    background('post a fleet milestone', () => activity.post({
      feature: GAME_ID, icon: '🛶', together: true, key, link: link(GAME_ID, '/fleet'), text: copy.fleet.milestoneFeed(n),
    }));
  }
  return won;
}

/** claimMilestones for places that cannot wait; `onWon` hears about new ones. */
export function checkMilestones(onWon: (rafts: number) => void): void {
  background('claim a fleet milestone', async () => {
    const won = await claimMilestones();
    if (won.length > 0) onWon(won.at(-1)!);
  });
}

// ---------------------------------------------------------------- the Shared Deck

export interface SharedView {
  doc: Doc<SharedDeckDoc> | undefined;
  deck: SharedDeckDoc | undefined;
  loading: boolean;
}

const isDeckDoc = (value: unknown): value is SharedDeckDoc =>
  !!value && typeof value === 'object' && isCoreState((value as Partial<SharedDeckDoc>).core)
  && Array.isArray((value as Partial<SharedDeckDoc>).seats);

export function useSharedDeck(): SharedView {
  const { doc, data, loading } = useDoc<SharedDeckDoc>(C.decks, DECK_ID);
  const answered = useAnswered(C.decks);
  return { doc, deck: isDeckDoc(data) ? data : undefined, loading: loading || (!doc && !answered) };
}

export type WriteResult = 'ok' | 'conflict' | 'offline';

/** Compare-and-set writes answer in one of three ways; anything else is a bug and is thrown. */
async function guarded(work: () => Promise<unknown>): Promise<WriteResult> {
  try {
    await work();
    return 'ok';
  } catch (error) {
    if (error instanceof ConflictError) return 'conflict';
    if (error instanceof OfflineError) return 'offline';
    throw error;
  }
}

const turnKey = (memberId: string): string => `${GAME_ID}:turn:${memberId}`;
const fullKey = (deckNo: number): string => `${GAME_ID}:full:${deckNo}`;
const deckKey = (deckNo: number): string => `${GAME_ID}:deck:${deckNo}`;
const sharedLink = (): string => link(GAME_ID, '/shared');

export async function startSharedDeck(opts: {
  current: SharedView; me: Member; partner: Member; comfort: ComfortLevel;
}): Promise<WriteResult> {
  const { current, me, partner, comfort } = opts;
  if (current.deck && current.deck.core.status !== 'finished') return 'conflict';
  const deck = newSharedDeck({
    deckNo: (current.deck?.deckNo ?? 0) + 1, seed: Number(newSeed()) >>> 0, seats: [me.id, partner.id], comfort, at: now(),
    ...(current.deck ? { prev: launchedDeck(current.deck) } : {}),
  });
  return guarded(() => db.set(C.decks, DECK_ID, deck, { ifRev: current.doc?.rev ?? 0 }));
}

/** The Raft day on which this phone last asked for the "first of the day" reward (the grant itself is keyed). */
let rewardedDay = '';

export async function placeOnShared(opts: {
  view: SharedView; me: Member; partner: Member; seat: Seat; slot: number; col: number; row: number; asCode?: number;
  marks: readonly MarkOwner[];
}): Promise<{ result: WriteResult; info?: PlaceInfo; next?: SharedDeckDoc }> {
  const { view, me, partner, seat, slot, col, row, asCode, marks } = opts;
  if (!view.doc || !view.deck) return { result: 'conflict' };
  const { doc: next, info } = placeShared(view.deck, seat, slot, col, row, { at: now(), asCode, marks });
  const { rev } = view.doc;
  const result = await guarded(() => db.batch([
    { op: 'set', coll: C.decks, id: DECK_ID, data: json(next), opts: { ifRev: rev } },
    ...(info.lash ? sectionIncs(me.id, 1) : []),
  ]));
  if (result !== 'ok') return { result };

  background('clear my turn notice', () => notify.clear(turnKey(me.id)));
  if (next.core.status === 'stuck') {
    background('say that the deck is full', () => notify.partner({
      feature: GAME_ID, kind: 'info', title: copy.notify.fullTitle, body: copy.notify.fullBody, link: sharedLink(), key: fullKey(next.deckNo),
    }));
  } else if (next.turn !== null && next.turn !== seat) {
    const waiting = next.core.tray.filter((s) => s?.owner === next.turn).length;
    background('pass the turn', () => notify.partner({
      feature: GAME_ID, kind: 'turn', title: copy.notify.turnTitle,
      body: copy.notify.turnBody(me.name, bundle(info.code).name, waiting), link: sharedLink(), key: turnKey(partner.id),
    }));
  }
  const today = day.today();
  if (rewardedDay !== today) {
    rewardedDay = today;
    background('reward the first bundle of the day', () => rewardMoment('run.first-of-day', { gameId: GAME_ID }));
  }
  return { result, info, next };
}

export async function undoOnShared(view: SharedView, me: Member, partner: Member | null, seat: Seat): Promise<WriteResult> {
  if (!view.doc || !view.deck) return 'conflict';
  const { doc: next, lashed } = undoShared(view.deck, seat, now());
  const { rev } = view.doc;
  const result = await guarded(() => db.batch([
    { op: 'set', coll: C.decks, id: DECK_ID, data: json(next), opts: { ifRev: rev } },
    ...(lashed ? sectionIncs(me.id, -1) : []),
  ]));
  if (result === 'ok') {
    if (partner) background('take the turn notice back', () => notify.clear(turnKey(partner.id)));
    background('take the full notice back', () => notify.clear(fullKey(next.deckNo)));
  }
  return result;
}

export async function launchSharedDeck(view: SharedView, jointBest: number | undefined): Promise<WriteResult> {
  if (!view.doc || !view.deck) return 'conflict';
  const { score, bestChain, lashes } = view.deck.core;
  const record = score > 0 && (jointBest === undefined || score > jointBest);
  const next = launchShared(view.deck, now(), record);
  const { rev } = view.doc;
  const result = await guarded(() => db.set(C.decks, DECK_ID, next, { ifRev: rev }));
  if (result === 'conflict') {
    // We both tapped "Launch": the deck is on its way, which is what was asked. The other phone does the rest.
    const theirs = db.get<SharedDeckDoc>(C.decks, DECK_ID)?.data;
    return theirs?.deckNo === next.deckNo && theirs.core.status === 'finished' ? 'ok' : result;
  }
  if (result !== 'ok') return result;

  // Only this phone gets here for this deck, so these run once.
  const key = deckKey(next.deckNo);
  background('keep the joint best', async () => {
    await submitCoopRecord(GAME_ID, 'shared-deck', score, 'higher');
    await submitCoopRecord(GAME_ID, 'shared-chain', bestChain, 'higher');
  });
  // The Shells are not among them: each partner's phone claims its own share (settleLaunches).
  if (countsAsJointWin(next)) background('count the launch', () => recordOutcome({ gameId: GAME_ID, kind: 'coop', key }));
  background('post the launch', () => activity.post({
    feature: GAME_ID, icon: '🛶', together: true, key, link: sharedLink(), text: copy.feed.launched(score, lashes, record),
  }));
  background('clear the full notice', () => notify.clear(fullKey(next.deckNo)));
  for (const memberId of next.seats) background('clear a turn notice', () => notify.clear(turnKey(memberId)));
  return result;
}

/**
 * My own share of launched decks: the launch Shells and my statistics. Both are keyed, so asking twice is harmless;
 * the caller remembers the newest deck number once `done` says it went through.
 */
export function settleLaunches(decks: readonly LaunchedDeck[], done: (deckNo: number) => void): void {
  background('settle a launched deck', async () => {
    for (const deck of decks) {
      if (deck.counts) {
        const key = deckKey(deck.deckNo);
        await rewardMoment('coop.win', { gameId: GAME_ID, key });
        await stats.record(GAME_ID, { result: 'done', score: deck.score, vs: 'partner', mode: 'shared', key });
      }
      done(deck.deckNo);
    }
  });
}

// ---------------------------------------------------------------- emotes

/** Both partners' emotes, in seat order (undefined while there is no deck). */
export function useMarks(deck: SharedDeckDoc | undefined): MarkOwner[] {
  const first = useDoc<MarksDoc>(C.marks, deck?.seats[0]).data;
  const second = useDoc<MarksDoc>(C.marks, deck?.seats[1]).data;
  return [{ seat: 0, doc: first }, { seat: 1, doc: second }];
}

export function saveMarks(memberId: string, marks: MarksDoc): void {
  background('save emotes', () => db.set(C.marks, memberId, marks));
}

