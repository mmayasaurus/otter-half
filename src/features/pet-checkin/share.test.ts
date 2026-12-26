import { describe, expect, it } from 'vitest';
import type { BatchOp } from '@/core/sdk';
import {
  COLL, KEPT_MAX, buildShared, dueForPrune, foldKept, keepPrivate, planDelete, planSetShare, planTakeDown, reconcile,
} from './share';
import { SKY_TTL_MS, skyFor } from './sky';
import type { Entry, EntryRow, ReactionRow, SharedRow } from './types';

const NOW = Date.UTC(2026, 2, 10, 12);
const HOUR = 3_600_000;
const ME = 'm_a';
const entry = (over: Partial<EntryRow> = {}): EntryRow => ({
  id: 'e1', v: 1, day: '2026-03-10', at: NOW - HOUR, x: 0.6, y: 0.6, state: 'sparkling', tags: ['made'], share: 'me', ...over,
});
const reaction = (id: string, over: Partial<ReactionRow> = {}): ReactionRow => ({
  id, v: 1, entryId: 'e1', from: 'm_b', kind: 'gesture', gesture: 'paw', at: NOW - 1000, ...over,
});
const shared = (over: Partial<SharedRow> = {}): SharedRow => ({
  id: 'e1', v: 1, by: ME, day: '2026-03-10', at: NOW - HOUR, state: 'sparkling', tags: [], wish: 'nothing', ...over,
});
const on = (ops: BatchOp[], coll: string): BatchOp[] => ops.filter((o) => o.coll === coll);
const dataOf = (op: BatchOp | undefined): Record<string, unknown> => (op && op.op === 'set' ? (op.data as Record<string, unknown>) : {});
const patchOf = (op: BatchOp | undefined): Record<string, unknown> => (op && op.op === 'merge' ? (op.patch as Record<string, unknown>) : {});

describe('buildShared', () => {
  const rich: Entry = {
    ...entry({ share: 'full', word: 'proud', note: 'a line', wish: 'one-thing', oneThing: 'the bins', intent: 'play' }),
    careId: 'c1', careTry: 3, editedAt: 5, kept: [{ kind: 'gesture', gesture: 'paw', at: 1 }], wordCustom: true, includeNote: true,
  };
  it('copies a strict whitelist and nothing else', () => {
    expect(Object.keys(buildShared(rich, ME)).sort()).toEqual(
      ['at', 'by', 'day', 'intent', 'note', 'oneThing', 'state', 'tags', 'v', 'wish', 'word'],
    );
  });
  it('leaves the note out when asked, and the one thing when another chip is set', () => {
    expect(buildShared({ ...rich, includeNote: false }, ME)).not.toHaveProperty('note');
    expect(buildShared({ ...rich, wish: 'listen' }, ME)).not.toHaveProperty('oneThing');
  });
  it('defaults the wish to nothing needed', () => {
    expect(buildShared({ ...rich, wish: undefined }, ME).wish).toBe('nothing');
  });
});

describe('planSetShare', () => {
  it('creates a private entry and nothing else at "me"', () => {
    const plan = planSetShare({ entry: entry(), next: { share: 'me' }, myRecent: [], reactions: [], now: NOW, me: ME, create: true });
    expect(plan.ops).toHaveLength(1);
    expect(plan.ops[0]).toMatchObject({ op: 'set', coll: COLL.entries('2026-03'), id: 'e1', opts: { private: true } });
    expect(dataOf(plan.ops[0])).not.toHaveProperty('id');
    expect(plan.notify).toBeUndefined();
    expect('sky' in plan).toBe(false);
  });
  it('a new "me" entry leaves an existing sky alone', () => {
    const old = entry({ id: 'e0', at: NOW - 2 * HOUR, share: 'sky' });
    const plan = planSetShare({
      entry: entry({ state: 'choppy' }), next: { share: 'me' }, myRecent: [old], reactions: [], now: NOW, me: ME,
      currentSky: skyFor([old], NOW), create: true,
    });
    expect(on(plan.ops, COLL.sky)).toHaveLength(0);
  });
  it('sky only publishes the icon and nothing more', () => {
    const plan = planSetShare({ entry: entry(), next: { share: 'sky' }, myRecent: [], reactions: [], now: NOW, me: ME, create: true });
    expect(dataOf(on(plan.ops, COLL.sky)[0])).toEqual({ v: 1, state: 'sparkling', at: NOW - HOUR, until: NOW - HOUR + SKY_TTL_MS });
    expect(on(plan.ops, COLL.shared)).toHaveLength(0);
    expect(plan.notify).toBeUndefined();
  });
  it('me to full: entry merge, shared set, sky set, one notification', () => {
    const e = entry();
    const plan = planSetShare({ entry: e, next: { share: 'full', wish: 'cheer' }, myRecent: [e], reactions: [], now: NOW, me: ME });
    expect(patchOf(plan.ops[0])).toEqual({ share: 'full', wish: 'cheer' });
    expect(on(plan.ops, COLL.shared)).toHaveLength(1);
    expect(on(plan.ops, COLL.sky)).toHaveLength(1);
    expect(plan.ops).toHaveLength(3);
    expect(plan.notify).toBe('share');
    expect(plan.clear).toEqual([]);
  });
  it('an edit while full rewrites the copy without a second notification', () => {
    const e = entry({ share: 'full', wish: 'cheer', word: 'proud' });
    const plan = planSetShare({
      entry: e, next: { share: 'full', edit: { word: 'giddy', note: 'hello', tags: ['work', 'made', 'work'] } }, myRecent: [e], reactions: [reaction('e1.g.paw')],
      now: NOW, me: ME, currentSky: skyFor([e], NOW),
    });
    expect(plan.notify).toBeUndefined();
    expect(dataOf(on(plan.ops, COLL.shared)[0])).toMatchObject({ word: 'giddy', note: 'hello', tags: ['made', 'work'], wish: 'cheer' });
    expect(patchOf(plan.ops[0]).editedAt).toBe(NOW);
    expect(on(plan.ops, COLL.sky)).toHaveLength(0);
    expect(on(plan.ops, COLL.reactions)).toHaveLength(0);
  });
  it('full to me: copy, every reaction and sky go; reactions fold into kept; keys are cleared', () => {
    const e = entry({ share: 'full', wish: 'cheer' });
    const reactions = [
      reaction('e1.g.paw', { at: 1 }), reaction('e1.g.cheer', { gesture: 'cheer', at: 2 }),
      reaction('e1.line', { kind: 'line', gesture: undefined, text: 'yay', at: 3 }),
      reaction('e1.ask', { kind: 'ask', gesture: undefined, contentId: 'ask-g1', at: 4 }),
      reaction('e1.g.proud', { gesture: 'proud', at: 5 }), reaction('zz.g.paw', { entryId: 'zz' }),
    ];
    const plan = planSetShare({ entry: e, next: { share: 'me' }, myRecent: [e], reactions, now: NOW, me: ME, currentSky: skyFor([e], NOW) });
    const patch = patchOf(plan.ops[0]);
    expect(patch).toMatchObject({ share: 'me', wish: null });
    expect((patch.kept as { at: number }[]).map((k) => k.at)).toEqual([5, 4, 3, 2]);
    expect(on(plan.ops, COLL.shared)).toEqual([{ op: 'del', coll: COLL.shared, id: 'e1' }]);
    expect(on(plan.ops, COLL.reactions).map((o) => o.id)).toEqual(['e1.g.paw', 'e1.g.cheer', 'e1.line', 'e1.ask', 'e1.g.proud']);
    expect(on(plan.ops, COLL.sky)).toEqual([{ op: 'del', coll: COLL.sky, id: ME }]);
    expect(plan.sky).toBeNull();
    expect(plan.clear).toEqual(expect.arrayContaining(['pet-checkin:share:e1', 'pet-checkin:react:e1']));
  });
  it('full to me falls back to the next shared entry for the sky', () => {
    const e = entry({ share: 'full', at: NOW - 1 });
    const older = entry({ id: 'e0', share: 'sky', state: 'still', at: NOW - 2 * HOUR });
    const plan = planSetShare({ entry: e, next: { share: 'me' }, myRecent: [e, older], reactions: [], now: NOW, me: ME, currentSky: skyFor([e, older], NOW) });
    expect(plan.sky).toMatchObject({ state: 'still' });
  });
  it('full to sky withdraws the copy but keeps the icon', () => {
    const e = entry({ share: 'full', wish: 'one-thing', oneThing: 'bins', includeNote: false });
    const plan = planSetShare({ entry: e, next: { share: 'sky' }, myRecent: [e], reactions: [], now: NOW, me: ME, currentSky: skyFor([e], NOW) });
    expect(patchOf(plan.ops[0])).toEqual({ share: 'sky', wish: null, oneThing: null, includeNote: null });
    expect(on(plan.ops, COLL.shared)).toHaveLength(1);
    expect(on(plan.ops, COLL.sky)).toHaveLength(0);
  });
});

describe('planDelete and planTakeDown', () => {
  it('deleting a full entry removes everything a partner could see', () => {
    const e = entry({ share: 'full' });
    const plan = planDelete({ entry: e, myRecent: [e], reactions: [reaction('e1.g.paw')], now: NOW, me: ME, currentSky: skyFor([e], NOW) });
    expect(plan.ops.map((o) => `${o.op} ${o.coll}`)).toEqual([
      `del ${COLL.shared}`, `del ${COLL.reactions}`, `del ${COLL.entries('2026-03')}`, `del ${COLL.sky}`,
    ]);
  });
  it('deleting a private entry touches only that entry', () => {
    const e = entry();
    expect(planDelete({ entry: e, myRecent: [e], reactions: [], now: NOW, me: ME }).ops).toHaveLength(1);
  });
  it('take it down lowers every entry behind the sky and counts the full ones', () => {
    const rows = [entry({ share: 'full' }), entry({ id: 'e2', share: 'sky', at: NOW - 5 }), entry({ id: 'e3', at: NOW - 3 }), entry({ id: 'e4', share: 'sky', at: NOW - 13 * HOUR })];
    const plan = planTakeDown({ myRecent: rows, reactions: [reaction('e1.g.paw')], now: NOW, me: ME, currentSky: skyFor(rows, NOW) });
    expect(plan.fullCount).toBe(1);
    expect(plan.ops.filter((o) => o.op === 'merge').map((o) => o.id)).toEqual(['e1', 'e2']);
    expect(on(plan.ops, COLL.sky)).toEqual([{ op: 'del', coll: COLL.sky, id: ME }]);
    expect(plan.sky).toBeNull();
  });
});

describe('foldKept', () => {
  it('keeps the newest four across old and new', () => {
    const kept = foldKept([{ kind: 'gesture', gesture: 'paw', at: 10 }], [1, 2, 3, 4].map((at) => reaction(`r${at}`, { at })));
    expect(kept).toHaveLength(KEPT_MAX);
    expect(kept.map((k) => k.at)).toEqual([10, 4, 3, 2]);
  });
});

describe('dueForPrune', () => {
  it('60 days stay, 61 days go, and only mine', () => {
    const rows = [shared({ id: 'a', day: '2026-01-09' }), shared({ id: 'b', day: '2026-01-08' }), shared({ id: 'c', day: '2025-11-01', by: 'm_b' })];
    expect(dueForPrune(rows, '2026-03-10', ME).map((s) => s.id)).toEqual(['b']);
  });
  it('takes at most twenty per open', () => {
    const rows = Array.from({ length: 30 }, (_, i) => shared({ id: `s${i}`, day: '2025-10-01', at: i }));
    expect(dueForPrune(rows, '2026-03-10', ME)).toHaveLength(20);
  });
});

describe('reconcile', () => {
  const base = { me: ME, loadedMonths: ['2026-03'], now: NOW };
  it('does nothing when all is well', () => {
    expect(reconcile({ ...base, myEntries: [entry({ share: 'full' })], shared: [shared()], reactions: [reaction('e1.g.paw', { at: 1 })] }).ops).toEqual([]);
  });
  it('only ever deletes shared things and lowers entries to me', () => {
    const { ops } = reconcile({
      ...base,
      myEntries: [entry({ id: 'low', share: 'me' }), entry({ id: 'alone', share: 'full' })],
      shared: [shared({ id: 'low' }), shared({ id: 'ghost' }), shared({ id: 'theirs', by: 'm_b' }), shared({ id: 'elsewhere', day: '2025-12-01' })],
      reactions: [reaction('low.g.paw', { entryId: 'low' }), reaction('nowhere.line', { entryId: 'nowhere', at: 1 })],
    });
    expect(ops.map((o) => `${o.op} ${o.id}`)).toEqual(['del low', 'del low.g.paw', 'del ghost', 'merge alone', 'del nowhere.line']);
    for (const op of ops) {
      if (op.op === 'merge') expect(patchOf(op)).toMatchObject({ share: 'me' });
      else expect(op.op).toBe('del');
    }
  });
  it('leaves fresh orphans and entries that just changed alone', () => {
    const { ops } = reconcile({
      ...base, myEntries: [entry({ share: 'full' })], shared: [shared({ id: 'x' })], settling: new Set(['e1', 'x']),
      reactions: [reaction('n.g.paw', { entryId: 'n', at: NOW - 10 })],
    });
    expect(ops).toEqual([]);
  });
});

describe('keepPrivate', () => {
  it('marks every write to an entry and nothing else', () => {
    const entries = COLL.entries('2026-06-01');
    const ops = keepPrivate([
      { op: 'merge', coll: entries, id: 'a', patch: { note: 'x' } },
      { op: 'set', coll: COLL.shared, id: 'a', data: {} },
      { op: 'del', coll: entries, id: 'a' },
    ]);
    expect(ops).toEqual([
      { op: 'merge', coll: entries, id: 'a', patch: { note: 'x' }, opts: { private: true } },
      { op: 'set', coll: COLL.shared, id: 'a', data: {} },
      { op: 'del', coll: entries, id: 'a' },
    ]);
  });
});
