import { describe, expect, it, vi } from 'vitest';
import type { ScoreSpec } from '../types';
import {
  LOBBY_STALE_MS, READY_FRESH_MS, canPickUp, canStart, finishRound, freshLink, linkStatus, publicRounds, resumeRound, roundWinner,
  seriesView, seriesWinner, setReady, setUnready, startRound, versionsDiffer, voidRound,
} from './link';
import type { BestOf, LinkDoc, LinkRound } from './link';
import { MAX_PENDING, RESEND_MS, createReliable } from './reliable';

const spec: ScoreSpec = { unit: 'points', better: 'higher' };
const T = 1_000_000;
const lobby = (bestOf: BestOf = 3): LinkDoc => setReady(setReady(undefined, 'me', T, 1, bestOf), 'you', T, 1, bestOf);
const playing = (bestOf: BestOf = 3): LinkDoc => startRound(lobby(bestOf), 'ep', T + 3500, T);
const both = (doc: LinkDoc, mine: number, theirs: number): LinkDoc => {
  const one = finishRound(doc, doc.round, 'me', 'you', { score: mine, survived: true }, spec, T, T + 9000);
  return finishRound(one, doc.round, 'you', 'me', { score: theirs, survived: true }, spec, T, T + 9000);
};

describe('reliable events', () => {
  it('delivers once, in order, through loss, duplication and reordering', () => {
    const a = createReliable<string>();
    const b = createReliable<string>();
    const [m1, m2, m3] = ['x', 'y', 'z'].map((d) => a.push(d, 0)) as [ReturnType<typeof a.push>, ReturnType<typeof a.push>, ReturnType<typeof a.push>];
    expect(b.receive(m3)).toEqual([]);
    expect(b.receive(m1)).toEqual(['x']);
    expect(b.receive(m1)).toEqual([]);
    expect(b.ack()).toBe(1);
    a.acked(b.ack());
    expect(a.due(RESEND_MS - 1)).toEqual([]);
    expect(a.due(RESEND_MS).map((m) => m.n)).toEqual([2, 3]);
    expect(b.receive(m2)).toEqual(['y', 'z']);
    a.acked(b.ack());
    expect(a.pending()).toBe(0);
  });

  it('drops the oldest past the limit and does not leave the partner waiting for them', () => {
    const warn = vi.fn();
    const a = createReliable<number>(warn);
    const b = createReliable<number>();
    for (let i = 1; i <= MAX_PENDING + 2; i++) a.push(i, 0);
    expect(warn).toHaveBeenCalled();
    const got = a.due(RESEND_MS).flatMap((m) => b.receive(m));
    expect(got[0]).toBe(3);
    expect(got).toHaveLength(MAX_PENDING);
  });

  it('survives a lossy line', () => {
    const a = createReliable<number>();
    const b = createReliable<number>();
    const got: number[] = [];
    let n = 7;
    const lost = () => (n = (n * 1103515245 + 12345) % 2147483648) % 10 < 4;
    for (let t = 0; t < 40_000; t += 100) {
      const wire = t < 10_000 ? [a.push(t / 100, t)] : [];
      for (const m of [...wire, ...a.due(t)]) if (!lost()) got.push(...b.receive(m));
      if (!lost()) a.acked(b.ack());
    }
    expect(got).toEqual(Array.from({ length: 100 }, (_, i) => i));
    expect(a.pending()).toBe(0);
  });
});

describe('ready check', () => {
  it('starts only with two fresh marks, the same rules and a partner who was heard', () => {
    expect(canStart(lobby(), 'me', 'you', T, true)).toBe(true);
    expect(canStart(lobby(), 'me', 'you', T, false)).toBe(false);
    expect(canStart(lobby(), 'me', 'you', T + READY_FRESH_MS, true)).toBe(false);
    expect(canStart(setUnready(lobby(), 'you', T), 'me', 'you', T, true)).toBe(false);
    const mixed = setReady(setReady(undefined, 'me', T, 1, 1), 'you', T, 2, 1);
    expect(versionsDiffer(mixed, 'me', 'you')).toBe(true);
    expect(canStart(mixed, 'me', 'you', T, true)).toBe(false);
  });

  it('gives both phones the same seed and start', () => {
    const doc = playing();
    expect(doc).toMatchObject({ phase: 'round', epoch: 'ep', startAt: T + 3500, results: {}, ready: {} });
    expect(doc.seed).toBe(playing().seed);
  });

  it('starts over after a stale lobby or a different series length, and keeps a half-played one', () => {
    const half = voidRound(both(playing(), 5, 3), 1, T, true);
    expect(canPickUp(half, T + 1000)).toBe(true);
    expect(canPickUp(half, T + LOBBY_STALE_MS + 1)).toBe(false);
    expect(setReady(half, 'me', T + 1000, 1, 3).rounds).toHaveLength(2);
    expect(setReady(half, 'me', T + 1000, 1, 3, true).rounds).toHaveLength(0);
    expect(setReady(half, 'me', T + 1000, 1, 1).rounds).toHaveLength(0);
    expect(setReady(half, 'me', T + LOBBY_STALE_MS + 1, 1, 3).rounds).toHaveLength(0);
  });
});

describe('rounds and series', () => {
  it('puts surviving before scoring', () => {
    const r = (score: number, survived: boolean) => ({ score, survived });
    expect(roundWinner(spec, 'me', r(1, true), 'you', r(99, false))).toBe('me');
    expect(roundWinner(spec, 'me', r(1, true), 'you', r(99, true))).toBe('you');
    expect(roundWinner(spec, 'me', r(5, false), 'you', r(5, false))).toBe('tie');
  });

  it('resolves on the second result and moves to the next round', () => {
    const next = both(playing(), 5, 3);
    expect(next).toMatchObject({ phase: 'round', round: 1, startAt: T + 9000, results: {} });
    expect(next.rounds).toEqual([{ winner: 'me', scores: { me: 5, you: 3 } }]);
    expect(next.seed).not.toBe(playing().seed);
    expect(finishRound(next, 0, 'me', 'you', { score: 1, survived: true }, spec, T, T)).toBe(next); // a late report
  });

  it('ends best of one, three and five when it is decided', () => {
    expect(both(playing(1), 5, 3)).toMatchObject({ phase: 'ended', winner: 'me' });
    expect(both(both(playing(3), 5, 3), 5, 3)).toMatchObject({ phase: 'ended', winner: 'me' });
    const w = (...ids: Array<string | null>): LinkRound[] => ids.map((winner) => (winner === null ? { winner, void: true } : { winner }));
    expect(seriesWinner(w('me', 'you', 'me'), 5, 'me', 'you')).toBeUndefined();
    expect(seriesWinner(w('me', 'you', 'me', 'me'), 5, 'me', 'you')).toBe('me');
    expect(seriesWinner(w('tie'), 1, 'me', 'you')).toBe('tie');
    expect(seriesWinner(w('tie', 'you', 'tie'), 3, 'me', 'you')).toBe('you');
    expect(seriesWinner(w(null, null, null, 'me'), 3, 'me', 'you')).toBeUndefined();
  });

  it('voids without a winner and goes back to the ready check', () => {
    const doc = voidRound(playing(), 0, T, true);
    expect(doc).toMatchObject({ phase: 'lobby', round: 1, savedAt: T });
    expect(publicRounds(doc)).toEqual([{ void: true }]);
    expect(seriesView(doc, 3, 'me', 'you')).toMatchObject({ myWins: 0, partnerWins: 0, need: 2 });
    expect(voidRound(doc, 0, T, true)).toBe(doc);
  });

  it('resumes once for whoever comes back first', () => {
    const doc = playing();
    const again = resumeRound(doc, 0, doc.startAt, T + 20_000, T);
    expect(again.startAt).toBe(T + 20_000);
    expect(resumeRound(again, 0, doc.startAt, T + 30_000, T)).toBe(again);
  });
});

it('derives the status', () => {
  const at = (doc: LinkDoc | undefined, over = {}) => linkStatus(doc, { me: 'me', now: T, left: false, away: false, ...over });
  expect(at(undefined)).toBe('idle');
  expect(at(freshLink(1, T))).toBe('idle');
  expect(at(lobby())).toBe('waiting');
  expect(at(playing())).toBe('countdown');
  expect(at(playing(), { now: T + 3500 })).toBe('playing');
  expect(at(playing(), { away: true })).toBe('partner-away');
  expect(at(playing(), { left: true })).toBe('ended');
  expect(at(both(playing(1), 1, 0))).toBe('ended');
});
