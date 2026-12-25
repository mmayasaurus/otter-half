import { describe, expect, it } from 'vitest';
import { isIllegalMove } from '@/core/match/game';
import { replay } from '@/core/match/testing';
import { activityPost, rewardGrants } from '@/core/match/logic';
import { checkCopy } from '@/kits/party-play-kit';
import {
  ANSWER_MAX, LOG_KEEP, MESSAGES, NOTE_MAX, applyMove, cleanNote, cleanText, game, newState,
  type DoneMove, type DsMove, type DsState, type Seat,
} from './game';

const at = { now: 5_000 };
const open = (over: Partial<DsState> = {}): DsState => ({ ...newState({ warm: false, cap: null }), ...over });
const share = (over: Partial<DoneMove> = {}): DoneMove =>
  ({ t: 'done', kind: 'share', cardId: 'dss-0001', bottle: false, setting: 'together', how: 'aloud', ...over });
const dare = (over: Partial<DoneMove> = {}): DoneMove =>
  ({ t: 'done', kind: 'dare', cardId: 'dsd-0001', bottle: false, setting: 'together', how: 'did', ...over });
const refusal = (state: DsState, move: DsMove, seat: Seat = 0): string => {
  try { applyMove(state, move, seat, at); } catch (e) { if (isIllegalMove(e)) return e.message; throw e; }
  return 'accepted';
};

describe('applyMove', () => {
  it('alternates seats and counts cards, dares and bottles per seat', () => {
    let s = open();
    s = applyMove(s, dare({ bottle: true, cardId: 'btl_x', authorId: 'm-b' }), 0, at);
    s = applyMove(s, share(), 1, at);
    s = applyMove(s, share({ how: 'typed', text: ' yes ' }), 0, at);
    expect(s).toMatchObject({ n: 3, next: 1, count: [2, 1], dares: [1, 0], bottles: [1, 0], over: null });
    expect(s.log.map((e) => [e.n, e.seat, e.kind])).toEqual([[1, 0, 'dare'], [2, 1, 'share'], [3, 0, 'share']]);
    expect(s.log[0]).toEqual({ n: 1, seat: 0, at: 5_000, kind: 'dare', cardId: 'btl_x', bottle: true, authorId: 'm-b', setting: 'together', how: 'did' });
    expect(s.log[2]?.text).toBe('yes');
  });

  it('keeps the newest forty turns of forty-five and still counts them all', () => {
    let s = open();
    for (let i = 0; i < 45; i++) s = applyMove(s, i % 3 ? share() : dare(), (i % 2) as Seat, at);
    expect(s.log).toHaveLength(LOG_KEEP);
    expect(s.n).toBe(45);
    expect(s.log[0]?.n).toBe(6);
    expect(s.count).toEqual([23, 22]);
    expect(s.dares[0] + s.dares[1]).toBe(15);
  });

  it('never changes its input and gives the same answer twice', () => {
    const s = open({ log: [] });
    const before = structuredClone(s);
    const move = share();
    expect(applyMove(s, move, 0, at)).toEqual(applyMove(s, move, 0, at));
    expect(s).toEqual(before);
  });

  it('refuses the wrong seat and anything after the end', () => {
    expect(refusal(open(), share(), 1)).toBe(MESSAGES.turn);
    expect(refusal(open(), { t: 'enough' }, 1)).toBe(MESSAGES.turn);
    const over = applyMove(open(), { t: 'enough' }, 0, at);
    expect(over.over).toEqual({ reason: 'enough', at: 5_000 });
    expect(refusal(over, share())).toBe(MESSAGES.over);
    expect(refusal(over, { t: 'enough' })).toBe(MESSAGES.over);
  });

  it.each([
    ['an unknown kind', share({ kind: 'truth' as never })],
    ['an inherited property as a kind', share({ kind: 'toString' as never })],
    ['a bad card id', share({ cardId: 'no spaces' })],
    ['an empty card id', share({ cardId: '' })],
    ['a bad setting', share({ setting: 'moon' as never })],
    ['a bottle that is not a boolean', share({ bottle: 1 as never })],
    ['an empty author', share({ bottle: true, authorId: '' })],
    ['an endless author', share({ bottle: true, authorId: 'x'.repeat(81) })],
    ['a share done like a dare', share({ how: 'did' })],
    ['a dare done like a share', dare({ how: 'typed', text: 'hi' })],
    ['text on a spoken share', share({ text: 'psst' })],
    ['text on a plain done', dare({ text: 'psst' })],
    ['text on a photo', dare({ how: 'photo', blobId: 'b1', text: 'psst' })],
    ['a photo without a photo', dare({ how: 'photo' })],
    ['a photo with a bad id', dare({ how: 'photo', blobId: '../x' })],
    ['a photo id on something else', dare({ blobId: 'b1' })],
    ['an unknown move', { t: 'pass' } as never],
  ])('refuses %s', (_, move) => { expect(refusal(open(), move)).toBe(MESSAGES.cannot); });

  it('holds typed answers to 1 to 280 characters', () => {
    expect(refusal(open(), share({ how: 'typed' }))).toBe(MESSAGES.empty);
    expect(refusal(open(), dare({ how: 'text', text: ' \n\t ' }))).toBe(MESSAGES.empty);
    expect(refusal(open(), share({ how: 'typed', text: 'x'.repeat(ANSWER_MAX) }))).toBe('accepted');
    expect(refusal(open(), share({ how: 'typed', text: 'x'.repeat(ANSWER_MAX + 1) }))).toBe(MESSAGES.long);
    expect(refusal(open(), share({ how: 'typed', text: '🦦'.repeat(ANSWER_MAX) }))).toBe('accepted');
  });

  it('keeps a report to one optional line of 80', () => {
    const done = (text?: string) => applyMove(open(), dare({ how: 'report', ...(text === undefined ? {} : { text }) }), 0, at).log[0];
    expect(done()).not.toHaveProperty('text');
    expect(done('  ')).not.toHaveProperty('text');
    expect(done('two\nlines')?.text).toBe('two lines');
    expect(refusal(open(), dare({ how: 'report', text: 'x'.repeat(NOTE_MAX + 1) }))).toBe(MESSAGES.longNote);
  });

  it('takes a photo, except in a Warm game', () => {
    expect(applyMove(open(), dare({ how: 'photo', blobId: 'b1' }), 0, at).log[0]?.blobId).toBe('b1');
    expect(refusal(open({ warm: true }), dare({ how: 'photo', blobId: 'b1' }))).toBe(MESSAGES.warmPhoto);
  });

  it('ends a capped game on the last card', () => {
    let s = open({ cap: 2 });
    s = applyMove(s, share(), 0, at);
    expect(s.over).toBeNull();
    s = applyMove(s, share(), 1, at);
    expect(s.over).toEqual({ reason: 'cap', at: 5_000 });
    expect(game.turn(s)).toBeNull();
  });

  it('says everything in words the house allows', () => {
    for (const text of Object.values(MESSAGES)) expect(checkCopy(text)).toEqual([]);
  });
});

describe('cleanText', () => {
  it('tidies spaces, control characters and blank lines', () => {
    expect(cleanText('  a \t  b \u0007\r\n\n\n\n c ')).toBe('a b\n\nc');
    expect(cleanText('1\n2\n3\n4\n5\n6\n7')).toBe('1\n2\n3\n4\n5\n6');
    expect(cleanText('\n\n hi')).toBe('hi');
    expect(cleanNote('a\n\nb')).toBe('a b');
  });
});

describe('the game definition', () => {
  it('pays nothing, posts nothing and gives nothing away in a notice', () => {
    expect(game.rewardRules).toEqual({ finish: 0, win: 0, aiFinish: 0, aiWin: { easy: 0, medium: 0, hard: 0 }, coopWinPearls: 0, xp: 0 });
    expect(game.stats).toBe(false);
    expect(game.ai).toBeUndefined();
    expect(game.summary).toBeUndefined();
    expect(game.coop).toBe(true);
    const moves = Array.from({ length: 12 }, (_, i): [Seat, DsMove] => [(i % 2) as Seat, i % 2 ? dare() : share()]);
    const match = replay(game, [...moves, [0, { t: 'enough' }]]);
    expect(match).toMatchObject({ status: 'finished', result: { winner: 'both', reason: 'enough' } });
    for (const seat of [0, 1] as const) {
      expect(rewardGrants(game, 'm1', match, seat)).toEqual([]);
      expect(activityPost(game, 'm1', match, seat, 'Sam')).toBeNull();
    }
    expect(match.history).toHaveLength(1);
  });

  it('copies warm and cap from the config', () => {
    const match = replay(game, [[0, share()]], { config: { warm: true, cap: 6 } });
    expect(match.state).toMatchObject({ warm: true, cap: 6, n: 1 });
  });
});
