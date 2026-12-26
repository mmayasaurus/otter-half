// The kit's view of its synced documents: starts loading on first use, tells hooks when something changed, and
// answers questions about the cached state. All reads are synchronous and safe while signed out or loading.
import { COLL, STATE_COUNTS, STATE_PAW, STATE_RAFT } from './config';
import { EMPTY_RAFT_STATE } from './docs';
import type { AwayDoc, DayDoc, MyRhythm, PawState, RaftRhythmState, RhythmCounts, TallyDoc, WeekDoc, ZoneDoc } from './docs';
import { deviceZone, isValidZone } from './daykey';
import { normalizePaw } from './paw';
import { atMost, crew, db, loadAll, onSession } from './platform';
import type { DayKey, MemberId } from './types';

const CORE = [COLL.days, COLL.state, COLL.weeks, COLL.away, COLL.pace, COLL.zones] as const;

const listeners = new Set<() => void>();
let version = 0;
let started = false;
let loadedFor: string | null = null;
let loading: Promise<void> = Promise.resolve();
let settled = false;
let caughtUp = false;
let tallies: Promise<void> | null = null;

function changed(): void {
  version += 1;
  for (const fn of [...listeners]) fn();
}

function onSessionChange(): void {
  const c = crew();
  const key = c ? `${c.raftId}/${c.me}` : null;
  if (key !== loadedFor) {
    loadedFor = key;
    settled = false;
    caughtUp = false;
    tallies = null;
    if (key) {
      loading = atMost(loadAll(CORE)).then(() => {
        if (loadedFor !== key) return;
        settled = true;
        changed();
      });
    }
  }
  changed();
}

/**
 * The connection is open and nothing is being fetched any more (RhythmHost watches it). `db.load` alone cannot say
 * so: offline it resolves with whatever the cache holds.
 */
export async function markCaughtUp(): Promise<void> {
  const key = loadedFor;
  if (key === null || caughtUp) return;
  await loading;
  if (loadedFor !== key || caughtUp) return;
  caughtUp = true;
  changed();
}

/** Begin watching. Idempotent; called by every entry point that needs data. */
export function start(): void {
  if (started) return;
  started = true;
  for (const coll of [...CORE, COLL.tally]) db.subscribe(coll, changed);
  onSession(onSessionChange);
  onSessionChange();
}

/** Resolves once the kit's collections have been read (from the server when it answers in time). */
export async function whenLoaded(): Promise<void> {
  start();
  await loading;
}

/** True once this phone has caught up with the server: only then is "new to this phone" a fact. */
export const isCaughtUp = (): boolean => caughtUp;

/** True until this phone knows what it has cached. */
export function isLoading(): boolean {
  return crew() !== null && !settled && CORE.some((coll) => db.isLoading(coll));
}

export function subscribe(cb: () => void): () => void {
  start();
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
/** Changes whenever any document of the kit, or the session, changed. */
export const getVersion = (): number => version;
/** For device-local state that hooks show next to the documents (pending presses, the clock). */
export const touch = changed;

// --- Documents ------------------------------------------------------------------------------------------

export const dayDoc = (day: DayKey): DayDoc | undefined => db.get<DayDoc>(COLL.days, day)?.data ?? undefined;
export const allDays = (): { id: DayKey; data: DayDoc }[] =>
  db.list<DayDoc>(COLL.days).flatMap((d) => (d.data ? [{ id: d.id, data: d.data }] : []));

export function raftState(): RaftRhythmState {
  const raw = db.get<Partial<RaftRhythmState>>(COLL.state, STATE_RAFT)?.data;
  return raw ? completeRaftState(raw) : EMPTY_RAFT_STATE;
}
/** A stored state with every field present (a merge of `milestones` alone may have created the document). */
export function completeRaftState(raw: Partial<RaftRhythmState> | undefined): RaftRhythmState {
  return { ...raw, togetherDays: raw?.togetherDays ?? 0, both: raw?.both ?? {}, milestones: raw?.milestones ?? {} };
}
export const pawState = (): PawState => normalizePaw(db.get<PawState>(COLL.state, STATE_PAW)?.data);
export const counts = (): RhythmCounts => db.get<RhythmCounts>(COLL.state, STATE_COUNTS)?.data ?? {};
export const weekDoc = (week: string): WeekDoc | undefined => db.get<WeekDoc>(COLL.weeks, week)?.data ?? undefined;
export const awayDoc = (id: MemberId): AwayDoc | undefined => db.get<AwayDoc>(COLL.away, id)?.data ?? undefined;
export function myRhythm(): MyRhythm {
  const c = crew();
  return (c ? db.get<MyRhythm>(COLL.pace, c.me)?.data : undefined) ?? {};
}

export const tallyDoc = (id: string): TallyDoc | undefined => db.get<TallyDoc>(COLL.tally, id)?.data ?? undefined;
/** Read the tallies once per session; every caller waits for the same reading. */
export function loadTallies(): Promise<void> {
  start();
  return (tallies ??= atMost(loadAll([COLL.tally])));
}

/** A member's IANA zone. Mine is this phone's; the partner's is what their phone last wrote, else mine. */
export function zoneOf(id?: MemberId): string {
  const c = crew();
  if (!id || !c || id === c.me) return deviceZone();
  const stored = db.get<ZoneDoc>(COLL.zones, id)?.data?.tz;
  return isValidZone(stored) ? stored : deviceZone();
}
/** Do the two partners live by different clocks? */
export function zonesDiffer(): boolean {
  const partner = crew()?.partner;
  return partner ? zoneOf(partner) !== deviceZone() : false;
}

