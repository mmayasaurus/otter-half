// What a finished evening tells the Raft, and what is written about cards (spec sections 4.10, 4.11 and 7).
import { beforeEach, describe, expect, it, vi } from 'vitest';

const seen = vi.hoisted(() => ({ moments: [] as { name: string; opts: Record<string, unknown> }[], writes: [] as unknown[][], marked: [] as unknown[][], clock: 0 }));
vi.mock('@/core/sdk', async (real) => ({
  ...(await real<object>()),
  now: () => seen.clock,
  db: {
    get: (coll: string, id: string) => (coll === 'us-decks.progress' && id === 'deck-low-tide' ? { data: { v: 1, talked: { 'lt-001': 1 } } } : undefined),
    set: async (...args: unknown[]) => void seen.writes.push(['set', ...args]),
    merge: async (...args: unknown[]) => void seen.writes.push(['merge', ...args]),
    inc: async (...args: unknown[]) => void seen.writes.push(['inc', ...args]),
    del: async (...args: unknown[]) => void seen.writes.push(['del', ...args]),
  },
}));
vi.mock('@/core/services', async (real) => ({ ...(await real<object>()), day: { today: () => '2026-12-26' } }));
vi.mock('@/kits/us-common-kit', async (real) => ({
  ...(await real<object>()),
  moment: (name: string, opts: Record<string, unknown>) => void seen.moments.push({ name, opts }),
  hasMoment: (name: string, key: string) => seen.moments.some((m) => m.name === name && m.opts.key === key),
}));
vi.mock('@/kits/us-prompt-kit', async (real) => ({ ...(await real<object>()), markSeen: (...args: unknown[]) => void seen.marked.push(args) }));

import type { CardSnap, SessionDoc } from './session';
import { announceEnd, closeTalk, finishSession, recordTalked, startSession } from './store';

const T0 = Date.UTC(2026, 11, 26, 20);
const snap = (id: string): CardSnap => ({ id, text: id, depth: 1, source: 'pack', pack: 'deck-low-tide', at: T0 } as unknown as CardSnap);
const evening = (more: Partial<SessionDoc> = {}): SessionDoc => ({
  v: 1, sid: '20261226-aaaaaa', day: '2026-12-26', n: 'aaaaaa', host: 'ann', mode: 'one-phone', phase: 'live',
  deck: 'deck-low-tide', deckTitle: 'Low Tide', deckEmoji: '🐚',
  opts: { packs: ['deck-low-tide'], minutes: 5, dive: false, setting: 'together', forms: ['text'] },
  quiet: false, firstUp: 'ann', startedAt: T0, at: 2, count: 3, endedAt: T0 + 10 * 60_000, endedHow: 'finished', together: true,
  cards: { c0: snap('lt-001'), c1: snap('lt-002'), c2: snap('lt-003') }, ...more,
}) as SessionDoc;

beforeEach(() => {
  Object.assign(seen, { moments: [], writes: [], marked: [], clock: T0 });
});

describe('announceEnd', () => {
  it('tells of an evening and of being together, and celebrates once a day', () => {
    expect(announceEnd(evening())).toBe(true);
    expect(seen.moments.map((m) => m.name)).toEqual(['deck.session', 'deck.session-together']);
    expect(seen.moments[1]!.opts).toMatchObject({ key: '2026-12-26', quiet: false });
    expect(announceEnd(evening({ sid: '20261226-bbbbbb' }))).toBe(false);
  });
  it('keeps a deep evening quiet', () => {
    expect(announceEnd(evening({ quiet: true }))).toBe(false);
    expect(seen.moments.map((m) => m.opts.quiet)).toEqual([true, true]);
  });
  it('leaves out "together" when it was not', () => {
    expect(announceEnd(evening({ together: false }))).toBe(false);
    expect(seen.moments.map((m) => m.name)).toEqual(['deck.session']);
  });
  it('says nothing about a session under two minutes', () => {
    expect(announceEnd(evening({ endedAt: T0 + 119_000 }))).toBe(false);
    expect(seen.moments).toEqual([]);
  });
});

describe('writes', () => {
  it('starts with the flame over the other partner than last time', () => {
    const start = (sessions: SessionDoc[]) => {
      startSession({ day: '2026-12-27', n: 'cccccc', me: 'ann', partner: 'ben', sessions, deck: { key: 'surprise', title: 'Surprise us', emoji: '🎏' }, packs: ['deck-low-tide'], minutes: 5, dive: false, setting: 'any' });
      return (seen.writes.at(-1) as [string, string, string, SessionDoc])[3];
    };
    expect(start([evening({ firstUp: 'ann' })]).firstUp).toBe('ben');
    expect(start([evening({ firstUp: 'ben' })]).firstUp).toBe('ann');
  });
  it('gives unreached cards back a moment after the end, not before', () => {
    vi.useFakeTimers();
    finishSession('s', { together: false, count: 3, unreachedIds: ['lt-008', 'lt-009'] });
    expect(seen.marked).toEqual([]);
    vi.advanceTimersByTime(1500);
    expect(seen.marked).toEqual([['lt-008', 'us-decks', 'passed'], ['lt-009', 'us-decks', 'passed']]);
    vi.useRealTimers();
  });
  it('adds the time spent talking and closes the overlay', () => {
    seen.clock = T0 + 90_000;
    closeTalk('s', T0);
    expect(seen.writes).toEqual([['inc', 'us-decks.sessions', 's', 'talkMs', 90_000], ['merge', 'us-decks.sessions', 's', { talk: null }]]);
  });
  it('counts a card once, and only cards from a pack', () => {
    recordTalked({ id: 'lt-001', pack: 'deck-low-tide' }, 'pack');
    recordTalked({ id: 'cu.x', pack: 'custom' }, 'custom');
    expect(seen.writes).toEqual([]);
    recordTalked({ id: 'lt-002', pack: 'deck-low-tide' }, 'pack');
    expect(seen.writes).toEqual([['merge', 'us-decks.progress', 'deck-low-tide', { v: 1, talked: { 'lt-002': T0 } }]]);
  });
});
