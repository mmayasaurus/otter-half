import { describe, expect, it } from 'vitest';
import { ANSWER_VIEW_MS, DAY, DRIFT_KEEP_MS, HOUR, KIND_COOLDOWN_MS, RIPPLE_LIFE_MS, SEEN_KEEP_MS, SQUEEZE_KEEP_MS } from './constants';
import {
  arrivals, canAnswer, canTakeBack, coolingDown, driftedBundle, effectiveAt, forYouRows, laneOf, newestNoted, phaseOf,
  pinnedSeenKeys, pruneList, receivedLive, seenKey, seenPatch, sentOnWater, staleRippleLinks, visibleTo,
} from './ripples';
import type { PawPrint, Ripple, Row, SqueezeRecord, Win } from './types';

const T0 = 1_800_000_000_000;
const A = 'ari';
const B = 'sam';

function ripple(id: string, over: Partial<Ripple> = {}): Row<Ripple> {
  return {
    id,
    data: { from: A, to: B, kind: 'thinking', label: 'Thinking of you', emoji: '💭', anim: 'float-heart', at: T0, ...over },
  };
}
function win(id: string, over: Partial<Win> = {}): Row<Win> {
  return { id, data: { by: A, at: T0, day: '2027-01-15', text: 'I made the call.', size: 'minnow', trophy: 0, ...over } };
}
function print(id: string, over: Partial<PawPrint> = {}): Row<PawPrint> {
  return { id, data: { from: A, to: B, leftAt: T0, day: '2027-01-15', ...over } };
}

describe('lifecycle', () => {
  it('uses deliverAt when scheduled', () => {
    expect(effectiveAt({ at: T0 })).toBe(T0);
    expect(effectiveAt({ at: T0, deliverAt: T0 + HOUR })).toBe(T0 + HOUR);
  });
  it('is pending, live and drifted at the exact boundary milliseconds', () => {
    const r = { at: T0, deliverAt: T0 + HOUR };
    expect(phaseOf(r, T0 + HOUR - 1)).toBe('pending');
    expect(phaseOf(r, T0 + HOUR)).toBe('live');
    expect(phaseOf(r, T0 + HOUR + RIPPLE_LIFE_MS - 1)).toBe('live');
    expect(phaseOf(r, T0 + HOUR + RIPPLE_LIFE_MS)).toBe('drifted');
  });
  it('hides a scheduled ripple from the receiver but not from the sender', () => {
    const r = ripple('r1', { deliverAt: T0 + HOUR }).data;
    expect(visibleTo(r, A, T0)).toBe(true);
    expect(visibleTo(r, B, T0)).toBe(false);
    expect(visibleTo(r, B, T0 + HOUR)).toBe(true);
    expect(visibleTo(r, A, T0 + HOUR + RIPPLE_LIFE_MS)).toBe(false);
    expect(visibleTo(r, B, T0 + HOUR + RIPPLE_LIFE_MS)).toBe(false);
    expect(visibleTo(r, 'someone-else', T0 + HOUR)).toBe(false);
  });
  it('lists sent ripples (scheduled and live) and received live ripples', () => {
    const all = [
      ripple('a', { at: T0 }),
      ripple('b', { at: T0 + 10, deliverAt: T0 + 5 * HOUR }),
      ripple('c', { at: T0 - 2 * DAY }),
      ripple('d', { from: B, to: A, at: T0 + 20 }),
    ];
    expect(sentOnWater(all, A, T0 + 30).map((r) => r.id)).toEqual(['b', 'a']);
    expect(receivedLive(all, B, T0 + 30).map((r) => r.id)).toEqual(['a']);
    expect(receivedLive(all, A, T0 + 30).map((r) => r.id)).toEqual(['d']);
  });
  it('points the rolling note at the newest ripple that made a sound', () => {
    expect(newestNoted([], A)).toBeNull();
    const all = [
      ripple('old'), ripple('new', { at: T0 + 5 }), ripple('hushed', { at: T0 + 6, quiet: true }),
      ripple('later', { at: T0 + 7, deliverAt: T0 + HOUR }), ripple('theirs', { from: B, to: A, at: T0 + 8 }),
    ];
    expect(newestNoted(all, A)).toBe('new');
    expect(newestNoted(all, B)).toBe('theirs');
  });
  it('allows one answer by the receiver while live, and take-back only while unanswered', () => {
    const r = ripple('r').data;
    expect(canAnswer(r, B, T0 + 1)).toBe(true);
    expect(canAnswer(r, A, T0 + 1)).toBe(false);
    expect(canAnswer(r, B, T0 + RIPPLE_LIFE_MS)).toBe(false);
    expect(canTakeBack(r, A, T0 + 1)).toBe(true);
    const answered = { ...r, answer: { kind: 'wave' as const, at: T0 + 5 } };
    expect(canAnswer(answered, B, T0 + 6)).toBe(false);
    expect(canTakeBack(answered, A, T0 + 6)).toBe(false);
    expect(canTakeBack(r, B, T0 + 1)).toBe(false);
  });
});

describe('an answer after the ripple drifted', () => {
  const wavedAt = T0 + 3 * DAY;
  const r = ripple('r', { answer: { kind: 'wave', at: wavedAt } });
  it('can be opened by the sender for a day, and by nobody after that', () => {
    expect(visibleTo(r.data, A, wavedAt)).toBe(true);
    expect(visibleTo(r.data, A, wavedAt + ANSWER_VIEW_MS - 1)).toBe(true);
    expect(visibleTo(r.data, A, wavedAt + ANSWER_VIEW_MS)).toBe(false);
    expect(visibleTo(r.data, B, wavedAt)).toBe(false);
    expect(sentOnWater([r], A, wavedAt)).toEqual([]);
    expect(staleRippleLinks([{ key: 'k', link: '/f/us-ripples/ripple/r' }], [r], A, wavedAt)).toEqual([]);
  });
  it('is kept for a week after the answer', () => {
    const late = ripple('late', { answer: { kind: 'wave', at: T0 + 8 * DAY - 1 } });
    const prune = (now: number): string[] => pruneList({ ripples: [late], squeezes: [], prints: [] }, now).ripples;
    expect(prune(T0 + 8 * DAY)).toEqual([]);
    expect(prune(T0 + 8 * DAY - 1 + DRIFT_KEEP_MS)).toEqual(['late']);
  });
});

describe('a ripple that was taken back', () => {
  const at = T0 + 5;
  const gone = ripple('gone', { takenBack: at, answer: { kind: 'wave', at: T0 + 9 } });
  const open = ripple('open', { takenBack: at });
  it('is gone everywhere, also when an offline answer reaches it later', () => {
    const now = T0 + 10;
    for (const r of [gone, open]) {
      expect(visibleTo(r.data, A, now)).toBe(false);
      expect(visibleTo(r.data, B, now)).toBe(false);
      expect(canAnswer(r.data, B, now)).toBe(false);
      expect(canTakeBack(r.data, A, now)).toBe(false);
    }
    expect(sentOnWater([gone, open], A, now)).toEqual([]);
    expect(receivedLive([gone, open], B, now)).toEqual([]);
    expect(newestNoted([gone, open], A)).toBeNull();
    expect(coolingDown([gone, open], A, 'thinking', now)).toBe(false);
    expect(driftedBundle([gone, open], B, T0 + 2 * DAY, {})).toEqual([]);
    for (const me of [A, B]) {
      const state = { me, ripples: [gone, open], wins: [], prints: [], seen: {} };
      expect(arrivals(state, now)).toEqual([]);
      expect(forYouRows(state, now)).toEqual([]);
    }
  });
  it('is pruned a week later with its photo, and so is a document that never was a ripple', () => {
    const photo = ripple('photo', { kind: 'look', photo: { id: 'blob', w: 1, h: 1 }, takenBack: at });
    const junk = { id: 'junk', data: { answer: { kind: 'wave', at: T0 } } as unknown as Ripple };
    const prune = (now: number) => pruneList({ ripples: [photo, junk], squeezes: [], prints: [] }, now);
    expect(prune(at + DRIFT_KEEP_MS - 1)).toMatchObject({ ripples: ['junk'], blobs: [] });
    expect(prune(at + DRIFT_KEEP_MS)).toMatchObject({ ripples: ['junk', 'photo'], blobs: ['blob'] });
  });
});

describe('cooldown', () => {
  it('blocks the same lane for 20 seconds and no longer', () => {
    const all = [ripple('a', { at: T0 })];
    expect(coolingDown(all, A, 'thinking', T0 + KIND_COOLDOWN_MS - 1)).toBe(true);
    expect(coolingDown(all, A, 'thinking', T0 + KIND_COOLDOWN_MS)).toBe(false);
    expect(coolingDown(all, A, 'miss', T0 + 1)).toBe(false);
    expect(coolingDown(all, B, 'thinking', T0 + 1)).toBe(false);
    expect(coolingDown([], A, 'thinking', T0)).toBe(false);
  });
  it('gives each custom slot and each care reply its own lane', () => {
    expect(laneOf({ kind: 'custom', slot: 1 })).not.toBe(laneOf({ kind: 'custom', slot: 2 }));
    expect(laneOf({ kind: 'care', care: 'snack' })).toBe('care:snack');
    expect(laneOf({ kind: 'hug' })).toBe('hug');
  });
});

describe('drifted bundle', () => {
  const later = T0 + RIPPLE_LIFE_MS + 5;
  it('holds drifted ripples that never landed, newest first', () => {
    const all = [ripple('a', { at: T0 - 100 }), ripple('b', { at: T0 }), ripple('c', { at: T0 - 50 })];
    expect(driftedBundle(all, B, later, {}).map((r) => r.id)).toEqual(['b', 'c', 'a']);
    expect(driftedBundle(all, A, later, {})).toEqual([]);
  });
  it('leaves out anything that landed, anything live, and anything past the keep window', () => {
    const all = [ripple('a'), ripple('b', { at: T0 + HOUR }), ripple('old', { at: T0 - DRIFT_KEEP_MS })];
    const got = driftedBundle(all, B, later, { [seenKey.ripple('a')]: T0 + 1 });
    expect(got).toEqual([]);
  });
  it('caps at 12', () => {
    const all = Array.from({ length: 15 }, (_, i) => ripple(`r${String(i).padStart(2, '0')}`, { at: T0 + i }));
    const got = driftedBundle(all, B, T0 + RIPPLE_LIFE_MS + 100, {});
    expect(got).toHaveLength(12);
    expect(got[0].id).toBe('r14');
  });
});

describe('arrivals', () => {
  const base = { me: B, ripples: [] as Row<Ripple>[], wins: [] as Row<Win>[], prints: [] as Row<PawPrint>[], seen: {} };

  it('orders everything oldest first', () => {
    const state = {
      ...base,
      ripples: [
        ripple('r2', { at: T0 + 300 }),
        ripple('r1', { at: T0 + 100 }),
        ripple('mine', { from: B, to: A, at: T0, answer: { kind: 'wave', at: T0 + 200 } }),
      ],
      wins: [win('w1', { at: T0 + 250 })],
      prints: [print('p1', { from: B, to: A, pressedAt: T0 + 50, pressedBy: A })],
    };
    const got = arrivals(state, T0 + 1000);
    expect(got.map((a) => `${a.type}:${'id' in a ? a.id : ''}`)).toEqual([
      'press:p1', 'ripple:r1', 'answer:mine', 'win:w1', 'ripple:r2',
    ]);
  });
  it('never returns something that already landed', () => {
    const state = {
      ...base,
      ripples: [ripple('r1'), ripple('mine', { from: B, to: A, answer: { kind: 'omw', at: T0 + 5 } })],
      wins: [win('w1'), win('mineWin', { by: B, reply: { by: A, at: T0 + 9, cheer: 'tail-drum', asks: [] } })],
    };
    const first = arrivals(state, T0 + 10);
    expect(first).toHaveLength(4);
    const seen = Object.fromEntries(first.flatMap((a) => a.keys).map((k) => [k, T0 + 10]));
    expect(arrivals({ ...state, seen }, T0 + 20)).toEqual([]);
  });
  it('keeps scheduled ripples back until their time', () => {
    const state = { ...base, ripples: [ripple('am', { kind: 'morning', deliverAt: T0 + HOUR })] };
    expect(arrivals(state, T0 + HOUR - 1)).toEqual([]);
    expect(arrivals(state, T0 + HOUR).map((a) => a.type)).toEqual(['ripple']);
  });
  it('rolls drifted, never-landed ripples into one bundle that marks all of them', () => {
    const many = Array.from({ length: 14 }, (_, i) => ripple(`d${String(i).padStart(2, '0')}`, { at: T0 + i }));
    const got = arrivals({ ...base, ripples: many }, T0 + RIPPLE_LIFE_MS + 60);
    expect(got).toHaveLength(1);
    const bundle = got[0];
    expect(bundle.type).toBe('bundle');
    if (bundle.type === 'bundle') {
      expect(bundle.ids).toHaveLength(12);
      expect(bundle.keys).toHaveLength(14);
    }
    const seen = Object.fromEntries(bundle.keys.map((k) => [k, T0]));
    expect(arrivals({ ...base, ripples: many, seen }, T0 + RIPPLE_LIFE_MS + 61)).toEqual([]);
  });
  it('announces replies and the rest of the story to the right person', () => {
    const w = win('w1', {
      reply: { by: B, at: T0 + 10, cheer: 'victory-lap', asks: ['feel-1'] },
      more: { text: 'And then…', at: T0 + 20 },
    });
    expect(arrivals({ ...base, me: A, wins: [w] }, T0 + 30).map((a) => a.type)).toEqual(['win-reply']);
    expect(arrivals({ ...base, me: B, wins: [w] }, T0 + 30).map((a) => a.type)).toEqual(['win', 'win-more']);
  });
  it('ignores removed wins, and anything older than the landed map remembers', () => {
    const reply = { by: B, at: T0 - SEEN_KEEP_MS, cheer: 'tail-drum' as const, asks: [] };
    const cheered = win('cheered', { at: T0 - SEEN_KEEP_MS, reply });
    const opened = win('opened', { at: T0 - SEEN_KEEP_MS });
    const gone = win('gone', { deletedAt: T0 + 1 });
    const seen = { [seenKey.winOpened('opened')]: T0 - DAY };
    expect(arrivals({ ...base, seen, wins: [cheered, opened, gone] }, T0 + 5)).toEqual([]);
  });
  it('still lands wins nobody opened, however late, and lands the late ones together', () => {
    const state = { ...base, wins: [win('w1', { at: T0 - 20 * DAY }), win('w2', { at: T0 - 16 * DAY }), win('w3', { at: T0 - DAY })] };
    const got = arrivals(state, T0);
    expect(got).toEqual([
      { type: 'win', id: 'w2', at: T0 - 16 * DAY, keys: ['w:w1', 'w:w2'] },
      { type: 'win', id: 'w3', at: T0 - DAY, keys: ['w:w3'] },
    ]);
    // Three weeks on, another arrival sweeps the map: the wins stay where they are.
    const seen = Object.fromEntries(got.flatMap((a) => a.keys).map((k) => [k, T0]));
    const later = T0 + 21 * DAY;
    const patch = seenPatch(seen, ['r:new'], later, pinnedSeenKeys(state.wins, B));
    expect(patch).toEqual({ ids: { 'r:new': later } });
    expect(arrivals({ ...state, seen }, later)).toEqual([]);
    expect(forYouRows({ ...state, seen }, later).map((r) => r.id)).toEqual(['w3', 'w2', 'w1']);
  });
});

describe('for you', () => {
  it('orders prints, open ripples, wins, then answered ripples', () => {
    const state = {
      me: B,
      seen: {},
      ripples: [
        ripple('open', { at: T0 + 5 }),
        ripple('done', { at: T0 + 6, answer: { kind: 'wave', at: T0 + 7 } }),
        ripple('later', { deliverAt: T0 + DAY }),
      ],
      wins: [win('w1'), win('mine', { by: B, reply: { by: A, at: T0 + 3, cheer: 'tail-drum', asks: [] } })],
      prints: [print('p1'), print('pressed', { pressedAt: T0 + 1, pressedBy: B })],
    };
    expect(forYouRows(state, T0 + 10).map((r) => `${r.type}:${r.id}`)).toEqual([
      'print:p1', 'ripple:open', 'win:mine', 'win:w1', 'ripple:done',
    ]);
  });
  it('drops a win once opened, and brings it back when the story grows', () => {
    const w = win('w1');
    const opened = { [seenKey.winOpened('w1')]: T0 + 100 };
    const state = { me: B, ripples: [], prints: [], wins: [w], seen: opened };
    expect(forYouRows(state, T0 + 200)).toEqual([]);
    const grown = win('w1', { more: { text: 'more', at: T0 + 300 } });
    expect(forYouRows({ ...state, wins: [grown] }, T0 + 400)).toMatchObject([{ type: 'win', what: 'more' }]);
  });
  it('drops a reply row once the sharer has opened the win', () => {
    const w = win('w1', { by: B, reply: { by: A, at: T0 + 3, cheer: 'tail-drum', asks: [] } });
    const state = { me: B, ripples: [], prints: [], wins: [w], seen: { [seenKey.winOpened('w1')]: T0 + 4 } };
    expect(forYouRows(state, T0 + 5)).toEqual([]);
  });
});

describe('the landed map', () => {
  it('stamps new keys and sweeps 14-day-old ones in the same patch', () => {
    const current = { 'r:old': T0 - SEEN_KEEP_MS, 'r:recent': T0 - DAY };
    expect(seenPatch(current, ['r:new'], T0)).toEqual({ ids: { 'r:new': T0, 'r:old': null } });
  });
  it('writes nothing when every key already landed', () => {
    expect(seenPatch({ 'r:a': T0 - 5 }, ['r:a'], T0)).toBeNull();
    expect(seenPatch({}, [], T0)).toBeNull();
  });
  it('restamps when asked, and keeps pinned keys however old', () => {
    const current = { 'wo:w1': T0 - 20 * DAY, 'wo:w2': T0 - 20 * DAY };
    expect(seenPatch(current, ['wo:w3'], T0, new Set(['wo:w1']))).toEqual({ ids: { 'wo:w3': T0, 'wo:w2': null } });
    expect(seenPatch({ 'wo:w1': T0 - 5 }, ['wo:w1'], T0, new Set(), true)).toEqual({ ids: { 'wo:w1': T0 } });
  });
  it('pins opened markers of partner wins that have no cheer yet', () => {
    const wins = [
      win('theirs'),
      win('cheered', { reply: { by: B, at: T0, cheer: 'tail-drum', asks: [] } }),
      win('mine', { by: B }),
      win('gone', { deletedAt: T0 }),
    ];
    expect([...pinnedSeenKeys(wins, B)]).toEqual(['w:theirs', 'wo:theirs']);
  });
});

describe('prune', () => {
  const squeezes: Row<SqueezeRecord>[] = [];
  it('deletes ripples 7 days after they drift, and their photos unless kept', () => {
    const due = T0 + RIPPLE_LIFE_MS + DRIFT_KEEP_MS;
    const all = [
      ripple('plain'),
      ripple('photo', { kind: 'look', photo: { id: 'blob1', w: 10, h: 10 } }),
      ripple('kept', { kind: 'look', photo: { id: 'blob2', w: 10, h: 10 }, kept: true }),
      ripple('young', { at: T0 + 1 }),
    ];
    expect(pruneList({ ripples: all, squeezes, prints: [] }, due - 1).ripples).toEqual([]);
    const got = pruneList({ ripples: all, squeezes, prints: [] }, due);
    expect(got.ripples.sort()).toEqual(['kept', 'photo', 'plain']);
    expect(got.blobs).toEqual(['blob1']);
  });
  it('deletes old squeeze records and prints pressed a week ago, but never an unpressed print', () => {
    const got = pruneList(
      {
        ripples: [],
        squeezes: [
          { id: 'sq-1', data: { linkAt: T0 - SQUEEZE_KEEP_MS, day: 'd', secs: 3 } },
          { id: 'sq-2', data: { linkAt: T0 - DAY, day: 'd', secs: 3 } },
        ],
        prints: [
          print('pressed-old', { pressedAt: T0 - 7 * DAY, pressedBy: B }),
          print('pressed-new', { pressedAt: T0 - DAY, pressedBy: B }),
          print('ancient-unpressed', { leftAt: T0 - 400 * DAY }),
          print('washed-old', { takenBack: T0 - 7 * DAY }),
          print('washed-new', { takenBack: T0 - DAY }),
          { id: 'broken', data: { pressedAt: T0, pressedBy: B } as unknown as PawPrint },
        ],
      },
      T0,
    );
    expect(got.squeezes).toEqual(['sq-1']);
    expect(got.prints).toEqual(['pressed-old', 'washed-old', 'broken']);
  });
  it('takes at most 50 documents per pass, oldest first', () => {
    const many = Array.from({ length: 70 }, (_, i) => ripple(`r${String(i).padStart(2, '0')}`, { at: T0 - 30 * DAY + i }));
    const got = pruneList({ ripples: many, squeezes, prints: [] }, T0);
    expect(got.ripples).toHaveLength(50);
    expect(got.ripples[0]).toBe('r00');
  });
});

describe('inbox tidy', () => {
  it('finds items whose ripple is gone or drifted', () => {
    const items = [
      { key: 'k-live', link: '/f/us-ripples/ripple/live' },
      { key: 'k-drifted', link: '/f/us-ripples/ripple/old' },
      { key: 'k-missing', link: '/f/us-ripples/ripple/nope' },
      { key: 'k-win', link: '/f/us-ripples/win/w1' },
    ];
    const all = [ripple('live', { at: T0 }), ripple('old', { at: T0 - 2 * DAY })];
    expect(staleRippleLinks(items, all, B, T0 + 5)).toEqual(['k-drifted', 'k-missing']);
  });
});
