// What fishing owes the rest of the Adventure, done quietly and in its own time: parcels, joint acts, the codex.
// Every step is safe to repeat; whatever cannot be done now is tried again at the next occasion.
import type { Id, MemberId } from '@/kits/rpg-engine';
import type { RpgApi, RpgMomentsApi } from '@/kits/rpg-save';
import type { BatchOp, Json } from '@/core/sdk';
import { crateId, jointSpots, landedBy, readAll, readCrate, readRecord, shelve, type Row } from '../logic/book';
import { KEEP_CRATES_DAYS, PARCELS } from '../logic/tuning';
import { CRATES, RECORDS } from '../model';

export interface Deck {
  rpg: Pick<RpgApi, 'grant' | 'discover'>;
  moments: Pick<RpgMomentsApi, 'dayDone' | 'firstTry' | 'jointAct'>;
  db: { list(coll: string): readonly Row[]; batch(ops: BatchOp[]): Promise<unknown> };
  online(): boolean;
  today(): string;
  /** Whole days from `day` until today. */
  daysSince(day: string): number;
  me: MemberId;
  /** Both people, once there are two. */
  members(): readonly MemberId[];
  /** Is this joint act on record? Only then is there nothing left to ask for. */
  noted(key: string): boolean;
  codex(): Readonly<Record<Id, unknown>>;
  /** What this phone has already seen through. */
  done: { has(mark: string): boolean; add(mark: string): void };
  onJoint?(spotId: Id): void;
}
export interface Chores { run(): Promise<void>; repairCodex(): void }

export const MODULE = 'rpg-fishing';

export function createChores(d: Deck): Chores {
  let running: Promise<void> | null = null;
  let again = false;
  const mine = <T extends { by: MemberId }>(list: T[]): T[] => list.filter((x) => x.by === d.me);

  /** False: there is no point in going on right now. */
  async function settleCrates(): Promise<boolean> {
    for (const crate of mine(readAll(d.db.list(CRATES), readCrate)).toSorted((a, b) => (a.day < b.day ? -1 : 1))) {
      const id = crateId(crate.day, d.me);
      for (const { k } of PARCELS) {
        const parcel = crate.parcels[k];
        if (!parcel || crate.settled[k]) continue;
        try {
          await d.rpg.grant({ mats: parcel.mats, ...(parcel.xp ? { xp: parcel.xp } : {}) }, `fish.${crate.day}.${d.me}.${k}`, { to: 'each' });
          // the day's first parcel stands for a finished scene; if that call does not get through, both are asked again
          if (k === '1' && crate.day === d.today()) await d.moments.dayDone(MODULE);
        } catch {
          return false;
        }
        await d.db.batch([{ op: 'merge', coll: CRATES, id, patch: { settled: { [k]: true } } as Json }]);
      }
    }
    return true;
  }
  /** Mine only, long over, and nothing left in them. */
  async function clearCrates(): Promise<void> {
    const old = mine(readAll(d.db.list(CRATES), readCrate)).filter((c) => d.daysSince(c.day) > KEEP_CRATES_DAYS && PARCELS.every(({ k }) => !c.parcels[k] || c.settled[k]));
    if (old.length) await d.db.batch(old.map((c): BatchOp => ({ op: 'del', coll: CRATES, id: crateId(c.day, d.me) })));
  }
  async function claimJointActs(): Promise<void> {
    const members = d.members();
    if (members.length < 2) return;
    for (const spot of jointSpots(shelve(readAll(d.db.list(RECORDS), readRecord)), members)) {
      const mark = `joint.${spot.id}`;
      if (d.done.has(mark)) continue;
      const paid = await d.moments.jointAct(`fishing.${spot.id}`, MODULE);
      if (!d.noted(`joint.fishing.${spot.id}`)) return; // it did not get through: another time
      d.done.add(mark);
      if (!paid.duplicate) d.onJoint?.(spot.id);
    }
  }
  async function firstTry(): Promise<void> {
    if (d.done.has('first-try') || !mine(readAll(d.db.list(RECORDS), readRecord)).length) return;
    await d.moments.firstTry(MODULE);
    d.done.add('first-try');
  }
  async function round(): Promise<void> {
    if (!d.online()) return;
    try {
      if (!await settleCrates()) return;
      await firstTry();
      await claimJointActs();
      await clearCrates();
    } catch { /* the next landing, visit or signal tries again */ }
  }

  return {
    run() {
      if (running) { again = true; return running; }
      running = (async () => {
        do { again = false; await round(); } while (again);
      })().finally(() => { running = null; });
      return running;
    },
    repairCodex() {
      const known = d.codex();
      for (const id of landedBy(shelve(readAll(d.db.list(RECORDS), readRecord)), d.me)) {
        if (!known[id]) void d.rpg.discover('fish', id, d.me).catch(() => undefined);
      }
    },
  };
}

