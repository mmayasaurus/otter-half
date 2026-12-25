import { describe, expect, it } from 'vitest';
import { lobbyBuckets, nextView, type LobbyInput, type LobbySession } from './flow';

describe('nextView', () => {
  const base = { steps: 3, mine: [] as number[], revealedAll: false, hiddenForMe: [] as number[] };
  it('walks the questions, then waits, then shows the result', () => {
    expect(nextView(base)).toEqual({ kind: 'question', step: 0 });
    expect(nextView({ ...base, mine: [0, 2] })).toEqual({ kind: 'question', step: 1 });
    expect(nextView({ ...base, mine: [0, 1, 2] })).toEqual({ kind: 'waiting' });
    expect(nextView({ ...base, mine: [0, 1, 2], revealedAll: true })).toEqual({ kind: 'result' });
  });
  it('steps over a question I sit out', () => {
    expect(nextView({ ...base, mine: [0], hiddenForMe: [1] })).toEqual({ kind: 'question', step: 2 });
  });
});

const dayNo = (d: string): number => Date.parse(`${d}T00:00:00Z`) / 86_400_000;
const s = (id: string, over: Partial<LobbySession> = {}): LobbySession => ({
  id, mode: id.startsWith('daily') ? 'daily' : 'duel', createdBy: 'me', createdAt: 1, mineDone: false, partnerDone: false,
  finished: false, ...(id.startsWith('daily') ? { day: id.slice(6) } : {}), ...over,
});
const run = (sessions: LobbySession[], over: Partial<LobbyInput> = {}): ReturnType<typeof lobbyBuckets> => lobbyBuckets({
  me: 'me', today: '2030-05-10', sessions, unseen: new Set(), touched: new Set(), diff: (a, b) => dayNo(b) - dayNo(a), ...over,
});

describe('lobbyBuckets', () => {
  it('describes today', () => {
    const today = 'daily-2030-05-10';
    expect(run([]).daily).toBe('new');
    expect(run([s(today)]).daily).toBe('new');
    expect(run([s(today)], { touched: new Set([today]) }).daily).toBe('started');
    expect(run([s(today, { mineDone: true })]).daily).toBe('mine-done');
    expect(run([s(today, { mineDone: true, partnerDone: true })]).daily).toBe('both-done');
    expect(run([s(today, { partnerDone: true })])).toMatchObject({ daily: 'new', dailyPartnerDone: true, rows: [] });
  });
  it('orders results first, then what is waiting for me, then what I left', () => {
    const out = run([
      s('mine', { createdAt: 1 }),
      s('leg', { createdBy: 'you', partnerDone: true, createdAt: 2 }),
      s('daily-2030-05-09', { createdBy: 'you', partnerDone: true, createdAt: 3 }),
      s('done', { mineDone: true, partnerDone: true, finished: true, createdAt: 4 }),
      s('seen', { mineDone: true, partnerDone: true, createdAt: 5 }),
    ], { unseen: new Set(['done']) });
    expect(out.rows.map((r) => [r.kind, r.id])).toEqual([
      ['pop', 'done'], ['theirs', 'leg'], ['theirs', 'daily-2030-05-09'], ['resume', 'mine'],
    ]);
    expect(out.myLegs).toEqual(['mine']);
  });
  it('a floating leg holds the leg slot and shows no row', () => {
    const out = run([s('leg', { mineDone: true })]);
    expect(out.myLegs).toEqual(['leg']);
    expect(out.rows).toEqual([]);
  });
  it('closes past dailies: mine alone is finalised, an untouched one withdrawn, a missed one dropped', () => {
    const out = run([
      s('daily-2030-05-08', { mineDone: true }),
      s('daily-2030-05-07'),
      s('daily-2030-05-06', { createdBy: 'you', partnerDone: true }),
      s('daily-2030-05-05', { mineDone: true, finished: true }),
    ]);
    expect(out.toFinalise).toEqual(['daily-2030-05-08']);
    expect(out.toWithdraw).toEqual(['daily-2030-05-07']);
    expect(out.rows).toEqual([]);
  });
});
