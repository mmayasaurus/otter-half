import { describe, expect, it } from 'vitest';
import type { Action, Placement } from '../types';
import { PUT_BACK_MS, canPutBack, findBumped, liftReason, mayHop, planHop, planMove, type MoveContext } from './moves';
import { drawerPieces, laneCount, piecesIn, pieceDef } from './pieces';
import { ME, NOOKS, T0, YOU, den, type Fake } from './testkit';

const NOW = T0 + 60_000;
const ctx = (over: Partial<MoveContext> = {}): MoveContext => ({ me: ME, now: NOW, online: true, ...over });
const put = (to: 'west' | 'east' | 'commons', x = 4, depth: 0 | 1 = 0): Action => ({ do: 'put', to, spot: { zone: 'floor', x, depth } });
const run = (fake: Partial<Fake>, action: Action, over: Partial<MoveContext> = {}) => planMove(den([{ ...fake, id: 'p' }]), 'p', action, ctx(over));
/** 'plain' | 'claim:<rev>' | the refusal */
const mode = (r: ReturnType<typeof planMove>) => (r.ok ? (r.write.ifRev === undefined ? 'plain' : `claim:${r.write.ifRev}`) : r.reason);
const inNook = { at: 'west', spot: { x: 1, depth: 0 }, rev: 3 } as const;
const inTheirs = { at: 'east', spot: { x: 1, depth: 0 }, rev: 3 } as const;
const inCommons = { at: 'commons', spot: { x: 5, depth: 0 }, rev: 7 } as const;

describe('who may move what', () => {
  it.each<[string, Fake, Action, string]>([
    ['my free piece to my nook', { id: 'p' }, put('west'), 'plain'],
    ['my stowed piece to my nook', { id: 'p', at: 'stowed', rev: 4 }, put('west'), 'plain'],
    ['the Raft’s free piece to my nook', { id: 'p', owner: 'raft' }, put('west'), 'claim:0'],
    ['a partner’s free piece to my nook', { id: 'p', owner: YOU }, put('west'), 'not-yours'],
    ['my free piece to the commons', { id: 'p' }, put('commons'), 'claim:0'],
    ['the Raft’s free piece to the commons', { id: 'p', owner: 'raft' }, put('commons'), 'claim:0'],
    ['a partner’s free piece to the commons', { id: 'p', owner: YOU }, put('commons'), 'not-yours'],
    ['my piece about my nook', { id: 'p', ...inNook }, put('west'), 'plain'],
    ['the Raft’s piece about my nook', { id: 'p', owner: 'raft', ...inNook }, put('west'), 'plain'],
    ['my piece from my nook to the commons', { id: 'p', ...inNook }, put('commons'), 'claim:3'],
    ['the Raft’s piece from my nook to the commons', { id: 'p', owner: 'raft', ...inNook }, put('commons'), 'claim:3'],
    ['my piece from my nook to my drawer', { id: 'p', ...inNook }, { do: 'away' }, 'plain'],
    ['the Raft’s piece from my nook to the chest', { id: 'p', owner: 'raft', ...inNook }, { do: 'away' }, 'claim:3'],
    ['my piece about the commons', { id: 'p', ...inCommons }, put('commons'), 'claim:7'],
    ['a partner’s piece about the commons', { id: 'p', owner: YOU, ...inCommons }, put('commons'), 'claim:7'],
    ['the Raft’s piece about the commons', { id: 'p', owner: 'raft', ...inCommons }, put('commons'), 'claim:7'],
    ['a partner’s piece out of the commons', { id: 'p', owner: YOU, ...inCommons }, { do: 'away' }, 'claim:7'],
    ['my piece from the commons to my nook', { id: 'p', ...inCommons }, put('west'), 'claim:7'],
    ['the Raft’s piece from the commons to my nook', { id: 'p', owner: 'raft', ...inCommons }, put('west'), 'claim:7'],
    ['a partner’s piece from the commons to my nook', { id: 'p', owner: YOU, ...inCommons }, put('west'), 'not-yours'],
    ['my piece from the chest to my nook', { id: 'p', at: 'chest', rev: 2 }, put('west'), 'claim:2'],
    ['a partner’s piece from the chest to the commons', { id: 'p', owner: YOU, at: 'chest', rev: 2 }, put('commons'), 'claim:2'],
    ['a partner’s piece from the chest to my nook', { id: 'p', owner: YOU, at: 'chest', rev: 2 }, put('west'), 'not-yours'],
    ['my piece from the chest home', { id: 'p', at: 'chest', rev: 2 }, { do: 'home' }, 'claim:2'],
    ['a partner’s piece from the chest home', { id: 'p', owner: YOU, at: 'chest' }, { do: 'home' }, 'not-yours'],
    ['the Raft’s piece from the chest home', { id: 'p', owner: 'raft', at: 'chest' }, { do: 'home' }, 'not-yours'],
    ['anything into the partner’s nook', { id: 'p' }, put('east'), 'not-your-nook'],
    ['their piece about their nook', { id: 'p', owner: YOU, ...inTheirs }, put('commons'), 'not-your-nook'],
    ['the Raft’s piece out of their nook', { id: 'p', owner: 'raft', ...inTheirs }, { do: 'away' }, 'not-your-nook'],
  ])('%s', (_name, fake, action, expected) => {
    expect(mode(run(fake, action))).toBe(expected);
  });

  it('gives the partner the same rights in the commons and their own nook', () => {
    expect(mode(run({ id: 'p', ...inCommons }, put('commons'), { me: YOU }))).toBe('claim:7');
    expect(mode(run({ id: 'p', owner: YOU }, put('east'), { me: YOU }))).toBe('plain');
    expect(mode(run({ id: 'p', ...inNook }, put('commons'), { me: YOU }))).toBe('not-your-nook');
  });

  it('works at sea in my nook only', () => {
    expect(mode(run({ id: 'p' }, put('west'), { online: false }))).toBe('plain');
    expect(mode(run({ id: 'p', pending: true, ...inNook }, put('west'), { online: false }))).toBe('plain');
    expect(mode(run({ id: 'p' }, put('commons'), { online: false }))).toBe('offline-shared');
    expect(mode(run({ id: 'p', owner: 'raft', at: 'chest' }, put('west'), { online: false }))).toBe('offline-shared');
  });

  it('waits for an unanswered write and for a paw', () => {
    expect(mode(run({ id: 'p', pending: true, ...inCommons }, put('commons')))).toBe('pending');
    expect(mode(run({ id: 'p', ...inCommons }, put('commons'), { held: new Set(['p']) }))).toBe('held-by-partner');
    expect(mode(planMove(den([{ id: 'p', ...inNook }], { claims: new Set(['p']) }), 'p', put('west'), ctx()))).toBe('pending');
  });

  it('says so before anything is lifted', () => {
    const state = den([{ id: 'yours', owner: YOU, ...inTheirs }, { id: 'c', ...inCommons }]);
    expect(liftReason(state, 'yours', 'east', ctx())).toBe('not-your-nook');
    expect(liftReason(state, 'c', 'commons', ctx({ online: false }))).toBe('offline-shared');
    expect(liftReason(state, 'c', 'commons', ctx())).toBeNull();
  });
});

describe('what a move writes', () => {
  const next = (r: ReturnType<typeof planMove>): Placement => {
    if (!r.ok) throw new Error(r.reason);
    return r.write.next;
  };
  it('remembers the old spot only when it was in the commons', () => {
    expect(next(run({ id: 'p', ...inCommons }, put('commons', 8, 1)))).toEqual({
      itemId: 'item-p', room: 'commons', zone: 'floor', x: 8, depth: 1,
      moved: { by: ME, at: NOW, kind: 'move' }, prev: { room: 'commons', zone: 'floor', x: 5, depth: 0 },
    });
    expect(next(run({ id: 'p', ...inNook }, put('commons'))).prev).toBeNull();
    expect(next(run({ id: 'p' }, put('west'))).prev).toBeNull();
  });
  it('counts as an arrival only when the room changes', () => {
    expect(next(run({ id: 'p' }, put('commons'))).arrived).toEqual({ by: ME, at: NOW });
    expect(next(run({ id: 'p', ...inNook }, put('commons'))).arrived).toEqual({ by: ME, at: NOW });
    const old = { arrived: { by: YOU, at: 5 } };
    expect(next(run({ id: 'p', ...inCommons, extra: old }, put('commons', 9))).arrived).toEqual(old.arrived);
  });
  it('drops the position of anything put away, and sorts it by owner and room', () => {
    expect(next(run({ id: 'p', ...inNook }, { do: 'away' }))).toEqual({ itemId: 'item-p', room: 'stowed', moved: { by: ME, at: NOW, kind: 'away' }, prev: null });
    expect(next(run({ id: 'p', owner: 'raft', ...inNook }, { do: 'away' })).room).toBe('chest');
    const lifted = next(run({ id: 'p', ...inCommons }, { do: 'away' }));
    expect(lifted.room).toBe('chest');
    expect(lifted).not.toHaveProperty('zone');
    expect(lifted.prev).toEqual({ room: 'commons', zone: 'floor', x: 5, depth: 0 });
  });
  it('writes whose nook it is', () => {
    expect(next(run({ id: 'p' }, put('west')))).toMatchObject({ room: 'nook', nookOf: ME, moved: { kind: 'place' } });
  });
});

describe('caps', () => {
  const nook = Array.from({ length: 8 }, (_, i): Fake => (i < 6
    ? { id: `f${i}`, at: 'west', spot: { x: i, depth: 0 } } : { id: `w${i}`, zone: 'wall', at: 'west', spot: { x: i - 6, y: 4 } }));
  it('stops at eight in a nook and lets the eight move about', () => {
    const state = den([...nook, { id: 'p' }, { id: 'shell', zone: 'shelf' }]);
    expect(laneCount(state, 'west')).toBe(8);
    expect(mode(planMove(state, 'p', put('west', 2, 1), ctx()))).toBe('room-full');
    expect(mode(planMove(state, 'f0', put('west', 2, 1), ctx()))).toBe('plain');
    expect(mode(planMove(state, 'shell', { do: 'put', to: 'west', spot: { zone: 'shelf', slot: 'nook-shelf:0' } }, ctx()))).toBe('plain');
  });
  it('stops at eleven in the commons', () => {
    const eleven = Array.from({ length: 11 }, (_, i): Fake => ({ id: `c${i}`, at: 'commons', spot: { x: 3 + (i % 9), depth: i < 9 ? 0 : 1 } }));
    expect(mode(planMove(den([...eleven, { id: 'p' }]), 'p', put('commons', 8, 1), ctx()))).toBe('room-full');
    expect(mode(planMove(den([...eleven.slice(1), { id: 'p' }]), 'p', put('commons', 8, 1), ctx()))).toBe('claim:0');
  });
});

describe('putting back', () => {
  const prev = { room: 'commons', zone: 'floor', x: 9, depth: 1 } as const;
  const theirs = (over: Partial<Fake> = {}): Fake => ({ id: 'p', ...inCommons, moved: { by: YOU, at: NOW - 1000, kind: 'move' }, extra: { prev, arrived: { by: YOU, at: 9 } }, ...over });
  const can = (fake: Fake, now = NOW) => canPutBack(den([fake]).pieces.get('p')!, ME, now);

  it('is offered for a partner’s move in shared space, for a day', () => {
    expect(can(theirs())).toBe(true);
    expect(can(theirs({ at: 'chest' }))).toBe(true);
    expect(can(theirs(), NOW - 1000 + PUT_BACK_MS - 60_000)).toBe(true);
    expect(can(theirs(), NOW - 1000 + PUT_BACK_MS)).toBe(false);
  });
  it('is not offered for my own move, after an undo, or inside a nook', () => {
    expect(can(theirs({ moved: { by: ME, at: NOW } }))).toBe(false);
    expect(can(theirs({ moved: { by: YOU, at: NOW, kind: 'undo' } }))).toBe(false);
    expect(can(theirs({ at: 'east' }))).toBe(false);
    expect(can(theirs({ extra: { prev: null } }))).toBe(false);
  });
  it('restores the exact spot, once, without a flag', () => {
    const r = planMove(den([theirs()]), 'p', { do: 'undo' }, ctx());
    expect(r).toEqual({ ok: true, write: { id: 'p', ifRev: 7, next: { itemId: 'item-p', room: 'commons', zone: 'floor', x: 9, depth: 1, arrived: { by: YOU, at: 9 }, moved: { by: ME, at: NOW, kind: 'undo' }, prev: null } } });
    expect(mode(planMove(den([theirs({ moved: { by: ME, at: NOW, kind: 'undo' }, extra: { prev: null } })]), 'p', { do: 'undo' }, ctx({ me: YOU })))).toBe('nothing-to-undo');
  });
  it('settles nearby when somebody sat down there', () => {
    const r = planMove(den([theirs(), { id: 'q', at: 'commons', spot: { x: 9, depth: 1 } }]), 'p', { do: 'undo' }, ctx());
    expect(r.ok && r.write.next).toMatchObject({ x: 9, depth: 0 });
  });
  it('admits when there is no room', () => {
    const blanket = theirs({ zone: 'rack', at: 'chest', extra: { prev: { room: 'commons', zone: 'rack', slot: 'rack:0' } } });
    const rail = [0, 1, 2].map((i): Fake => ({ id: `b${i}`, zone: 'rack', at: 'commons', spot: { slot: `rack:${i}` } }));
    expect(mode(planMove(den([blanket, ...rail]), 'p', { do: 'undo' }, ctx()))).toBe('no-room-back');
  });
});

describe('two pieces on one spot', () => {
  const on = (id: string, at: number, x = 5, by = ME): Fake => ({ id, at: 'commons', spot: { x, depth: 0 }, moved: { by, at } });
  const ids = (fakes: Fake[]) => findBumped(den(fakes), 'commons').map((p) => p.id);
  it('bumps the later one, then the greater id', () => {
    expect(ids([on('a', 2), on('b', 1, 6)])).toEqual([]);
    expect(ids([on('a', 2), on('b', 1)])).toEqual(['a']);
    expect(ids([on('a', 1), on('b', 1)])).toEqual(['b']);
  });
  it('keeps one of three on a slot', () => {
    const slot = (id: string, at: number): Fake => ({ id, zone: 'shelf', at: 'commons', spot: { slot: 'shelf-a:1' }, moved: { by: ME, at } });
    expect(ids([slot('a', 3), slot('b', 1), slot('c', 2)])).toEqual(['c', 'a']);
  });
  it('hops to the nearest free spot without raising a flag or losing the way back', () => {
    const prev = { room: 'commons', zone: 'floor', x: 11, depth: 0 } as const;
    const state = den([on('a', 1), { ...on('b', 2), extra: { prev, arrived: { by: YOU, at: 2 } } }]);
    const [bumped] = findBumped(state, 'commons');
    const r = planHop(state, bumped!, ctx());
    expect(r.ok && r.write).toMatchObject({ id: 'b', ifRev: 1, next: { x: 5, depth: 1, prev, arrived: { by: YOU, at: 2 }, moved: { by: ME, at: NOW, kind: 'move' } } });
  });
  it('steps aside entirely when nothing fits', () => {
    const rail = [0, 1, 2, 2].map((s, i): Fake => ({ id: `b${i}`, owner: 'raft', zone: 'rack', at: 'commons', spot: { slot: `rack:${s}` }, moved: { by: ME, at: i } }));
    const state = den(rail);
    const r = planHop(state, findBumped(state, 'commons')[0]!, ctx());
    expect(r.ok && r.write).toMatchObject({ id: 'b3', next: { room: 'chest' } });
  });
  it('lets the phone that dropped it go first', () => {
    const piece = piecesIn(den([on('a', NOW, 5, YOU)]), 'commons')[0]!;
    expect([mayHop(piece, YOU, NOW + 1_400), mayHop(piece, YOU, NOW + 1_500), mayHop(piece, ME, NOW + 14_000), mayHop(piece, ME, NOW + 15_000)])
      .toEqual([false, true, false, true]);
  });
});

describe('where things effectively are', () => {
  it('ignores a placement whose piece is gone', () => {
    expect(den([]).pieces.size).toBe(0);
  });
  it('frees a personal piece found in a nook that is not its owner’s', () => {
    const state = den([{ id: 'p', owner: ME, ...inTheirs }]);
    expect(state.pieces.get('p')?.where).toBe('free');
    expect(drawerPieces(state, 'mine', ME).map((p) => p.id)).toEqual(['p']);
    expect(drawerPieces(state, 'mine', YOU)).toEqual([]);
  });
  it('frees a piece on a slot that is not built, or in a nook nobody has', () => {
    const lost: Fake = { id: 'p', owner: 'raft', at: 'west', spot: { x: 0 }, extra: { nookOf: 'nobody' } };
    expect(den([lost]).pieces.get('p')?.where).toBe('free');
    expect(den([{ id: 'p', zone: 'shelf', at: 'commons', spot: { slot: 'shelf-b:0' } }]).pieces.get('p')?.where).toBe('free');
  });
  it('clamps a piece that outgrew its spot', () => {
    expect(den([{ id: 'p', w: 3, at: 'west', spot: { x: 5, depth: 0 } }]).pieces.get('p')?.spot).toEqual({ zone: 'floor', x: 3, depth: 0 });
  });
  it('sorts the drawer into mine and the shared chest', () => {
    const state = den([{ id: 'mine' }, { id: 'raft', owner: 'raft' }, { id: 'lifted', owner: YOU, at: 'chest' }, { id: 'theirs', owner: YOU }, { id: 'up', ...inNook }]);
    expect(drawerPieces(state, 'mine', ME).map((p) => p.id)).toEqual(['mine']);
    expect(drawerPieces(state, 'chest', ME).map((p) => p.id).sort()).toEqual(['lifted', 'raft']);
  });
  it('works before the partner has joined', () => {
    expect(piecesIn(den([{ id: 'p', ...inNook }], { nooks: [NOOKS[0], null] }), 'east')).toEqual([]);
  });
  it('leaves out what the den cannot show', () => {
    const item = { id: 'x', name: 'X', blurb: '', rarity: 'common' as const, sources: [] };
    expect(pieceDef({ ...item, kind: 'decor', decor: { zone: 'floor', w: 6, h: 1 } })).toBeNull();
    expect(pieceDef({ ...item, kind: 'wearable' })).toBeNull();
    expect(pieceDef(undefined)).toBeNull();
    expect(pieceDef({ ...item, kind: 'keepsake' })).toMatchObject({ zone: 'shelf', w: 1, h: 1 });
    expect(pieceDef({ ...item, kind: 'blanket' })).toMatchObject({ zone: 'rack' });
  });
});

describe('undoing my own "put away"', () => {
  const old = { by: YOU, at: T0 - 5_000 };
  const back: Action = { do: 'put', to: 'commons', spot: { zone: 'floor', x: 5, depth: 0 }, restore: true };
  it('is not an arrival: the earlier one stays, whoever made it', () => {
    const r = run({ at: 'chest', owner: 'raft', extra: { arrived: old } }, back);
    expect(r.ok && r.write.next).toMatchObject({ room: 'commons', x: 5, arrived: old });
  });
  it('does not invent one either', () => {
    const r = run({ at: 'chest', owner: 'raft' }, back);
    expect(r.ok && 'arrived' in r.write.next).toBe(false);
  });
});
