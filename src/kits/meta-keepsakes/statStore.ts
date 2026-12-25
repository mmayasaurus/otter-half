// Named counters, bests and marks (spec 4.2). All writers are optimistic, work at sea and return nothing.
import { COLL, MARK_MAX_KEYS } from './config';
import type { Core } from './core';
import { slug } from './hash';
import { MARK_KEY_MAX, MARK_NAME_MAX, STAT_NAME, STAT_NAME_MAX, moduleOf, viewStat, zeroStat } from './stats';
import { markId, privateId } from './world';
import type { CounterDoc, MarkDoc, MemberId, PrivateCounterDoc, StatValue, StatView } from './types';

export interface StatStore {
  bumpStat(name: string, by?: number, o?: { for?: MemberId | 'raft'; private?: boolean }): void;
  maxStat(name: string, value: number, o?: { for?: MemberId; private?: boolean }): void;
  markOnce(name: string, key: string, o?: { for?: MemberId }): void;
  readStat(name: string): StatValue;
  viewOf(name: string, view: StatView): number;
}

/** Counted by the Logbook itself; nobody bumps these. */
const DERIVED = new Set([
  'meta.together-days', 'meta.bond-level', 'meta.days-afloat', 'meta.pillars', 'meta.shelves', 'meta.plays', 'meta.wins',
  'meta.together', 'meta.coop', 'meta.items-found', 'meta.pairs-joined', 'meta.sets-complete', 'meta.raft-tiers',
  'meta.cards-kept', 'meta.same-day-finds', 'meta-economy.giftSent', 'meta-economy.giftOpened',
]);

export function createStatStore(core: Core): StatStore {
  const { db, ports } = core;

  /** false = do nothing. A programming mistake throws in development and is only reported in production. */
  function sound(ok: boolean, message: string): boolean {
    if (ok) return true;
    const error = new Error(`[keepsakes] ${message}`);
    if (ports.strict) throw error;
    ports.report(message, error);
    return false;
  }
  function goodName(name: string, max = STAT_NAME_MAX): boolean {
    return (
      sound(STAT_NAME.test(name) && name.length <= max, `"${name}" is not a stat name ('<module>.<counter>', at most ${max})`) &&
      sound(!DERIVED.has(name) && !name.includes('.core.'), `"${name}" is counted by the Logbook itself`)
    );
  }
  const isMarks = (name: string): boolean => {
    const v = core.world()?.read(name);
    return v?.u !== undefined;
  };

  function best(name: string, value: number, member: MemberId, secret: boolean): void {
    if (secret) {
      const id = privateId(name, member);
      const cur = db.get(COLL.private, id)?.data as PrivateCounterDoc | undefined;
      if (value > (cur?.b ?? -Infinity)) core.fire('a best', db.merge(COLL.private, id, { n: name, b: value }, { private: true }));
      return;
    }
    const cur = db.get(COLL.counters, name)?.data as CounterDoc | undefined;
    if (value <= (cur?.b?.[member] ?? -Infinity)) return;
    core.fire('a best', db.merge(COLL.counters, name, { b: { [member]: value } }));
    core.fire('a best', db.inc(COLL.counters, 'meta.bests', `m.${member}`, 1));
  }

  return {
    bumpStat(name, by = 1, o = {}) {
      if (!goodName(name) || !sound(Number.isInteger(by) && by > 0, `bumpStat("${name}") needs a positive whole number`)) return;
      const who = ports.who();
      if (!who) return;
      if (o.private) {
        if (!sound(o.for === undefined || o.for === who.me, 'a private counter is always my own')) return;
        const id = privateId(name, who.me);
        // Only the write that creates a document can make it private.
        core.fire('a private counter', db.merge(COLL.private, id, { n: name }, { private: true }));
        core.fire('a private counter', db.inc(COLL.private, id, 'v', by));
        return;
      }
      if (!sound(!isMarks(name), `"${name}" already holds marks`)) return;
      core.fire('a counter', db.inc(COLL.counters, name, o.for === 'raft' ? 'r' : `m.${o.for ?? who.me}`, by));
    },
    maxStat(name, value, o = {}) {
      if (!goodName(name) || !sound(Number.isFinite(value), `maxStat("${name}") needs a number`)) return;
      const who = ports.who();
      if (!who || !sound(!isMarks(name), `"${name}" already holds marks`)) return;
      const member = o.for ?? who.me;
      // Only once the stored best is known, so an old phone can never lower it.
      if (core.loaded()) best(name, value, member, o.private === true);
      else core.fire('a best', core.load().then(() => best(name, value, member, o.private === true)));
    },
    markOnce(name, key, o = {}) {
      if (!goodName(name, MARK_NAME_MAX) || !sound(key.trim() !== '', `markOnce("${name}") needs a key`)) return;
      const who = ports.who();
      if (!who || !sound(db.get(COLL.counters, name) === undefined, `"${name}" already holds a counter`)) return;
      const k = slug(key, MARK_KEY_MAX);
      const member = o.for ?? who.me;
      const id = markId(name, k);
      const known = db.get(COLL.marks, id)?.data as MarkDoc | undefined;
      if (known?.by?.[member]) return;
      core.fire('a mark', db.merge(COLL.marks, id, { n: name, k, by: { [member]: ports.now() } }));
      if (ports.strict && !known && (core.world()?.read(name).u ?? 0) > MARK_MAX_KEYS && moduleOf(name) !== 'meta') {
        console.warn(`[keepsakes] "${name}" has more than ${MARK_MAX_KEYS} marks; a counter may suit it better`);
      }
    },
    readStat: (name) => core.world()?.read(name) ?? zeroStat(),
    viewOf(name, view) {
      const world = core.world();
      if (!world) return 0;
      return viewStat(world.read(name), view, world.who.members, world.who.me, view === 'mine' ? world.readPrivate(name) : 0);
    },
  };
}
