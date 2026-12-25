import { afterEach, describe, expect, it, vi } from 'vitest';
import { LEXICON_LIMITS, assertRemovable, canAskAbout, diffEntries, planAsk, planDecide, readEntry } from './lexicon-core';
import { LEXICON_COLL, createLexiconStore } from './lexicon-store';
import { ROBIN, SAM, makePhone, makeServer } from './test-platform';
import { LexiconError } from './types';
import type { LexiconEntry, LexiconEvent } from './types';

const NOW = 1_700_000_000_000;
const DAY = LEXICON_LIMITS.reaskAfterMs;
const HALF_HOUR = LEXICON_LIMITS.notifyEveryMs;
const entry = (word: string, more: Partial<LexiconEntry> = {}): LexiconEntry => ({
  word, status: 'asked', askedBy: 'x', askedIn: 'word-tidepool', askedAt: NOW - DAY, asks: 1, ...more,
});
const declined = (word: string, decidedAt: number): LexiconEntry => entry(word, { status: 'declined', decidedBy: 'y', decidedAt });
const entriesOf = (...list: LexiconEntry[]): Map<string, LexiconEntry> => new Map(list.map((e) => [e.word, e]));
const ask = (raw: string, list: LexiconEntry[] = [], me = 'x') =>
  planAsk({ entries: entriesOf(...list), raw, me, moduleId: 'word-ring', now: NOW, inBase: (word) => word === 'tide' });
const code = (run: () => unknown): string => {
  try {
    run();
  } catch (error) {
    return error instanceof LexiconError ? error.code : String(error);
  }
  return 'allowed';
};

afterEach(() => vi.restoreAllMocks());

describe('asking', () => {
  it('creates a first ask', () => {
    expect(ask(' Yeet ')).toEqual({
      outcome: 'asked', notify: true, entry: { word: 'yeet', status: 'asked', askedBy: 'x', askedIn: 'word-ring', askedAt: NOW, asks: 1 },
    });
  });
  it('accepts 2 to 15 letters and nothing else', () => {
    for (const word of ['a', 'a'.repeat(16), 'two words', 'b4', '']) expect(code(() => ask(word)), word).toBe('invalid');
    for (const word of ['hm', 'a'.repeat(15)]) expect(code(() => ask(word)), word).toBe('allowed');
  });
  it('refuses words that already count', () => {
    expect(code(() => ask('tide'))).toBe('in-dictionary');
    expect(ask('yeet', [entry('yeet', { status: 'vouched' })])).toEqual({ outcome: 'already-vouched' });
    expect(ask('yeet', [entry('yeet', { askedBy: 'y' })])).toEqual({ outcome: 'already-asked' });
  });
  it('allows a second ask by anyone exactly one day after a decline', () => {
    expect(code(() => ask('yeet', [declined('yeet', NOW - DAY + 1)]))).toBe('cooling-off');
    expect(ask('yeet', [declined('yeet', NOW - DAY)], 'y')).toMatchObject({ entry: { asks: 2, askedBy: 'y', askedAt: NOW, status: 'asked' } });
    expect(ask('yeet', [declined('yeet', NOW - DAY)])).not.toHaveProperty('entry.decidedBy');
    expect(canAskAbout('yeet', declined('yeet', NOW - DAY + 1), NOW)).toBe(false);
    expect(canAskAbout('yeet', declined('yeet', NOW - DAY), NOW)).toBe(true);
    expect(canAskAbout('yeet', entry('yeet'), NOW)).toBe(false);
    expect(canAskAbout('y', undefined, NOW)).toBe(false);
  });
  it('stops at 20 pending asks of one member', () => {
    const words = 'abcdefghijklmnopqrst'.split('').map((ch) => `zz${ch}`);
    expect(code(() => ask('yeet', words.slice(1).map((w) => entry(w))))).toBe('allowed');
    expect(code(() => ask('yeet', words.map((w) => entry(w))))).toBe('too-many-pending');
    expect(code(() => ask('yeet', words.map((w) => entry(w, { askedBy: 'y' }))))).toBe('allowed');
  });
  it('stops at 2,000 entries, except for a word that has one already', () => {
    const letters = 'abcdefghijklmnopqrstuvwxyz';
    const many = Array.from({ length: LEXICON_LIMITS.maxEntries }, (_, i) =>
      entry(`q${letters[i % 26]}${letters[Math.floor(i / 26) % 26]}${letters[Math.floor(i / 676)]}`, { status: 'vouched' }));
    expect(new Set(many.map((e) => e.word)).size).toBe(2000);
    expect(code(() => ask('yeet', many))).toBe('full');
    expect(code(() => ask('yeet', [...many.slice(1), declined('yeet', 0)]))).toBe('allowed');
  });
  it('notifies unless another of my pending asks is younger than 30 minutes', () => {
    const notify = (list: LexiconEntry[]): boolean => {
      const plan = ask('yeet', list);
      return plan.outcome === 'asked' && plan.notify;
    };
    expect(notify([entry('zorp', { askedAt: NOW - HALF_HOUR + 1 })])).toBe(false);
    expect(notify([entry('zorp', { askedAt: NOW - HALF_HOUR })])).toBe(true);
    expect(notify([entry('zorp', { askedAt: NOW, askedBy: 'y' })])).toBe(true);
    expect(notify([entry('zorp', { askedAt: NOW, status: 'vouched' })])).toBe(true);
  });
});

describe('deciding and removing', () => {
  it('lets only the other partner decide a pending ask', () => {
    expect(planDecide(entry('yeet'), 'vouched', 'y', NOW)).toEqual(entry('yeet', { status: 'vouched', decidedBy: 'y', decidedAt: NOW }));
    expect(planDecide(entry('yeet'), 'declined', 'y', NOW)).toMatchObject({ status: 'declined', decidedBy: 'y', decidedAt: NOW });
    expect(code(() => planDecide(entry('yeet'), 'vouched', 'x', NOW))).toBe('own-ask');
    expect(code(() => planDecide(entry('yeet'), 'declined', 'x', NOW))).toBe('own-ask');
    expect(code(() => planDecide(undefined, 'vouched', 'y', NOW))).toBe('not-found');
  });
  it('lets the decliner change their mind, and nobody else', () => {
    expect(planDecide(declined('yeet', NOW - 5), 'vouched', 'y', NOW)).toMatchObject({ status: 'vouched', decidedAt: NOW });
    expect(code(() => planDecide(declined('yeet', NOW - 5), 'vouched', 'x', NOW))).toBe('own-ask');
  });
  it('treats a repeated decision as done and never turns a vouch into a decline', () => {
    const vouched = entry('yeet', { status: 'vouched', decidedBy: 'y', decidedAt: 1 });
    expect(planDecide(vouched, 'vouched', 'y', NOW)).toBeNull();
    expect(planDecide(declined('yeet', 1), 'declined', 'y', NOW)).toBeNull();
    expect(code(() => planDecide(vouched, 'declined', 'y', NOW))).toBe('invalid');
  });
  it('lets anyone remove a settled word, but only the asker withdraw an ask', () => {
    expect(code(() => assertRemovable(entry('yeet'), 'x'))).toBe('allowed');
    expect(code(() => assertRemovable(entry('yeet'), 'y'))).toBe('invalid');
    for (const me of ['x', 'y']) {
      expect(code(() => assertRemovable(declined('yeet', 1), me))).toBe('allowed');
      expect(code(() => assertRemovable(entry('yeet', { status: 'vouched' }), me))).toBe('allowed');
    }
  });
});

describe('reading and comparing', () => {
  it('reads documents defensively', () => {
    expect(readEntry('yeet', entry('yeet'))).toEqual(entry('yeet'));
    expect(readEntry('yeet', { status: 'asked', askedBy: 'x' })).toEqual({
      word: 'yeet', status: 'asked', askedBy: 'x', askedIn: '', askedAt: 0, asks: 1,
    });
    for (const data of [null, 'x', {}, { status: 'maybe', askedBy: 'x' }, { status: 'asked' }]) expect(readEntry('yeet', data)).toBeNull();
    expect(readEntry('Not a word', entry('yeet'))).toBeNull();
  });
  it('names every change once', () => {
    const before = entriesOf(entry('aa'), entry('bb'), entry('cc'));
    const after = entriesOf(entry('aa'), entry('bb', { status: 'vouched' }), entry('dd'));
    expect(diffEntries(before, after).map((c) => `${c.type} ${c.entry.word}`)).toEqual(['vouched bb', 'asked dd', 'removed cc']);
  });
});

describe('the store on two phones', () => {
  const setup = (paired = true) => {
    const server = makeServer(NOW);
    const a = makePhone(server, ROBIN, paired ? SAM : null);
    const b = makePhone(server, SAM, ROBIN);
    const inBase = (word: string): boolean => word === 'tide';
    return { server, a, b, robin: createLexiconStore(a.platform, inBase), sam: createLexiconStore(b.platform, inBase) };
  };
  const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

  it('takes a word from the ask to both dictionaries', async () => {
    const { a, b, robin, sam } = setup();
    const heardByRobin: LexiconEvent[] = [];
    const heardBySam: LexiconEvent[] = [];
    robin.onEvent((event) => heardByRobin.push(event));
    sam.onEvent((event) => heardBySam.push(event));
    await tick();

    expect(await robin.ask('Yeet', 'word-tidepool')).toBe('asked');
    expect(await robin.ask('zorp', 'word-tidepool')).toBe('asked');
    expect(await robin.ask('yeet', 'word-tidepool')).toBe('already-asked');
    await robin.settled();
    expect(a.notices).toEqual([{
      feature: 'word-tidepool', kind: 'nudge', key: 'word-kit:vouch:m-robin', title: 'Vouch for a word?',
      body: 'Robin thinks “yeet” should count.', link: expect.stringContaining('word-tidepool'),
    }]);
    expect(heardBySam.map((e) => [e.type, e.entry.word, e.byMe])).toEqual([['asked', 'yeet', false], ['asked', 'zorp', false]]);
    expect([robin.view.isVouched('yeet'), robin.view.stateOf('yeet'), robin.view.canAsk('yeet')]).toEqual([false, 'asked', false]);

    const rev = robin.snapshot().rev;
    await sam.decide('yeet', 'vouched');
    await sam.settled();
    expect(robin.view.isVouched('yeet')).toBe(true);
    expect(robin.snapshot().rev).toBe(rev + 1);
    expect(heardByRobin.at(-1)).toMatchObject({ type: 'vouched', byMe: false, entry: { word: 'yeet', decidedBy: 'm-sam' } });
    expect(heardBySam.at(-1)).toMatchObject({ type: 'vouched', byMe: true });
    expect(b.grants).toEqual([{ feature: 'word-tidepool', reason: expect.any(String), shells: 2, xp: 2, key: 'word-kit:vouched:yeet' }]);
    expect(b.posts).toHaveLength(1);
    expect(b.posts[0]).toMatchObject({ text: 'vouched for “yeet”. It is a word on this Raft now.', icon: '🤝', key: 'word-kit:vouched:yeet' });
    expect(b.cleared).toEqual([]); // zorp still waits

    await sam.decide('zorp', 'declined');
    await sam.settled();
    expect(b.cleared).toEqual(['word-kit:vouch:m-robin']);
    expect(b.grants).toHaveLength(1);
    expect(robin.view.stateOf('zorp')).toBe('declined');
    expect(robin.snapshot().rev).toBe(rev + 1);
  });

  it('refuses my own decision, and removes a word on both phones', async () => {
    const { robin, sam } = setup();
    await robin.ask('yeet', 'word-ring');
    await expect(robin.decide('yeet', 'vouched')).rejects.toMatchObject({ code: 'own-ask' });
    await expect(sam.decide('nope', 'vouched')).rejects.toMatchObject({ code: 'not-found' });
    await expect(sam.remove('yeet')).rejects.toMatchObject({ code: 'invalid' });
    await expect(robin.ask('tide', 'word-ring')).rejects.toMatchObject({ code: 'in-dictionary' });
    await sam.decide('yeet', 'vouched');
    const heard: LexiconEvent[] = [];
    robin.onEvent((event) => heard.push(event));
    await sam.remove('yeet');
    await sam.remove('yeet');
    expect(heard).toEqual([expect.objectContaining({ type: 'removed', byMe: false })]);
    expect(robin.view.isVouched('yeet')).toBe(false);
  });

  it('does not announce what was there before, and forgets it when the session ends', async () => {
    const { server, a, robin } = setup();
    server.docs.set('x', { coll: LEXICON_COLL, id: 'yeet', data: entry('yeet', { status: 'vouched' }), updatedBy: 'm-sam' } as never);
    const heard: LexiconEvent[] = [];
    robin.onEvent((event) => heard.push(event));
    await tick();
    expect(robin.view.isVouched('yeet')).toBe(true);
    expect(heard).toEqual([]);
    server.docs.clear();
    a.setSession({ status: 'signed-out', me: null, space: null });
    expect(robin.view.isVouched('yeet')).toBe(false);
    expect(heard).toEqual([]);
    await expect(robin.ask('yeet', 'word-ring')).rejects.toThrow();
  });

  it('works on an unpaired Raft without a notification', async () => {
    const { a, robin } = setup(false);
    expect(await robin.ask('yeet', 'word-ring')).toBe('asked');
    await robin.settled();
    expect(a.notices).toEqual([]);
    expect(robin.snapshot().entries.filter((e) => e.askedBy !== ROBIN.id)).toEqual([]);
  });

  it('keeps the vouch when a reward or a notice fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { b, robin, sam } = setup();
    b.platform.rewards.grant = () => Promise.reject(new Error('down'));
    await robin.ask('yeet', 'word-ring');
    await sam.decide('yeet', 'vouched');
    await sam.settled();
    expect(robin.view.isVouched('yeet')).toBe(true);
    expect(warn).toHaveBeenCalled();
  });
});
