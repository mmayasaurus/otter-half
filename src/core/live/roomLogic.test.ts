import { describe, expect, it } from 'vitest';
import {
  advanceRound,
  allMarked,
  createRoom,
  hasMark,
  markPatch,
  markStamp,
  normalizeRoom,
  resetRoom,
  roundKey,
  sealedDocId,
  sealedRoundView,
  updateRoomState,
  withMark,
  type SealedDocLike,
} from './roomLogic';

interface S {
  scores: Record<string, number>;
  prompt: number;
}
const initial: S = { scores: {}, prompt: 0 };

describe('room reducers', () => {
  it('creates a room at round 1 of game 1', () => {
    expect(createRoom(initial)).toEqual({ v: 1, state: initial, round: 1, game: 1, marks: {} });
  });

  it('normalizes a missing, partial or damaged document', () => {
    expect(normalizeRoom(undefined, initial)).toEqual(createRoom(initial));
    expect(normalizeRoom(null, initial)).toEqual(createRoom(initial));
    expect(normalizeRoom('nonsense', initial)).toEqual(createRoom(initial));
    // A document that so far only holds a marker (the partner tapped "ready" before any state was written).
    const partial = normalizeRoom({ marks: { m1: { ready: 100_001 } } }, initial);
    expect(partial.state).toBe(initial);
    expect(partial.round).toBe(1);
    expect(hasMark(partial, 'm1', 'ready')).toBe(true);
    const damaged = normalizeRoom({ state: { scores: { a: 2 }, prompt: 4 }, round: -3, game: 'x', marks: { a: 7, b: { seen: 'yes' } } }, initial);
    expect(damaged.round).toBe(1);
    expect(damaged.game).toBe(1);
    expect(damaged.marks).toEqual({ b: {} });
    expect(damaged.state.prompt).toBe(4);
  });

  it('updates state immutably and keeps identity when nothing changed', () => {
    const room = createRoom(initial);
    const next = updateRoomState(room, (s) => ({ ...s, prompt: 3 }));
    expect(next.state.prompt).toBe(3);
    expect(room.state.prompt).toBe(0);
    expect(updateRoomState(room, (s) => s)).toBe(room);
  });

  it('advances a round once, even when both partners ask', () => {
    const room = createRoom(initial);
    const afterMine = advanceRound(room, 1, (s) => ({ ...s, prompt: s.prompt + 1 }));
    expect(afterMine.round).toBe(2);
    expect(afterMine.state.prompt).toBe(1);
    // The partner's "next" was computed against round 1 too; applied second it must be a no-op.
    const afterTheirs = advanceRound(afterMine, 1, (s) => ({ ...s, prompt: s.prompt + 1 }));
    expect(afterTheirs).toBe(afterMine);
  });

  it('markers belong to a round: moving on clears them without a write', () => {
    let room = createRoom(initial);
    room = withMark(room, 'a', 'ready', true);
    room = withMark(room, 'b', 'ready', true);
    room = withMark(room, 'a', 'seen', true);
    expect(allMarked(room, ['a', 'b'], 'ready')).toBe(true);
    expect(allMarked(room, ['a', 'b'], 'seen')).toBe(false);
    expect(allMarked(room, [], 'ready')).toBe(false);
    const next = advanceRound(room, 1);
    expect(hasMark(next, 'a', 'ready')).toBe(false);
    expect(hasMark(next, 'a', 'seen')).toBe(false);
    expect(hasMark(next, null, 'seen')).toBe(false);
    expect(hasMark(withMark(room, 'a', 'ready', false), 'a', 'ready')).toBe(false);
  });

  it('builds merge patches that match the local result', () => {
    const room = { ...createRoom(initial), round: 4, game: 2 };
    expect(markPatch(room, 'a', 'seen', true)).toEqual({ marks: { a: { seen: 200_004 } } });
    expect(markPatch(room, 'a', 'seen', false)).toEqual({ marks: { a: { seen: null } } });
    expect(withMark(room, 'a', 'seen', true).marks.a.seen).toBe(markStamp(room));
  });

  it('reset starts a new game: round 1, clean state, old markers and keys left behind', () => {
    let room = createRoom(initial);
    room = withMark(advanceRound(updateRoomState(room, (s) => ({ ...s, prompt: 9 })), 1), 'a', 'ready', true);
    const fresh = resetRoom(room, initial);
    expect(fresh).toEqual({ v: 1, state: initial, round: 1, game: 2, marks: {} });
    expect(roundKey('daily', fresh)).not.toBe(roundKey('daily', createRoom(initial)));
    // A stale marker merged in after the reset does not count.
    const stale = { ...fresh, marks: { a: { ready: markStamp(room) } } };
    expect(hasMark(stale, 'a', 'ready')).toBe(false);
  });

  it('makes id-safe round keys and sealed document ids', () => {
    const room = { round: 3, game: 1 };
    expect(roundKey('daily', room)).toBe('daily.g1.r3');
    expect(roundKey('my room/1', room)).toBe('my-room-1.g1.r3');
    expect(sealedDocId('daily.g1.r3', 'm_abc')).toBe('daily.g1.r3.m_abc');
    expect(sealedDocId('daily.g1.r3', 'weird id')).toMatch(/^[A-Za-z0-9._-]+$/);
  });
});

describe('sealed rounds', () => {
  const key = 'wave.g1.r2';
  const doc = (member: string, data: number | null, locked = false): SealedDocLike<number> => ({
    id: sealedDocId(key, member),
    data,
    locked,
    createdBy: member,
  });

  it('nobody has answered', () => {
    expect(sealedRoundView<number>([], key, 'me', 'them')).toEqual({ mine: null, theirs: null, iAnswered: false, theyAnswered: false, revealed: false });
  });

  it('I answered, they have not', () => {
    expect(sealedRoundView([doc('me', 7)], key, 'me', 'them')).toEqual({ mine: 7, theirs: null, iAnswered: true, theyAnswered: false, revealed: false });
  });

  it('they answered first: I can tell, but their answer stays hidden', () => {
    expect(sealedRoundView([doc('them', null, true)], key, 'me', 'them')).toEqual({ mine: null, theirs: null, iAnswered: false, theyAnswered: true, revealed: false });
  });

  it('both answered and the server opened the seal', () => {
    expect(sealedRoundView([doc('me', 7), doc('them', 4)], key, 'me', 'them')).toEqual({ mine: 7, theirs: 4, iAnswered: true, theyAnswered: true, revealed: true });
  });

  it('both answered locally but the seal has not opened yet (my write is still on its way)', () => {
    const view = sealedRoundView([doc('me', 7), doc('them', null, true)], key, 'me', 'them');
    expect(view).toMatchObject({ iAnswered: true, theyAnswered: true, revealed: false, theirs: null, mine: 7 });
  });

  it('ignores other rounds and works before a partner has joined', () => {
    const other: SealedDocLike<number> = { id: sealedDocId('wave.g1.r1', 'them'), data: 2, locked: false, createdBy: 'them' };
    expect(sealedRoundView([other, doc('me', 5)], key, 'me', 'them').theyAnswered).toBe(false);
    expect(sealedRoundView([doc('me', 5)], key, 'me', null)).toMatchObject({ iAnswered: true, theyAnswered: false, revealed: false });
  });
});
