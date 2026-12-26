import { beforeEach, describe, expect, it } from 'vitest';
import { ME, YOU, find, manyWords, note, pocketOf } from './logic/fixtures';
import { LETTERS } from './logic/facts';
import { claimOnce, dueMoments, runMoments } from './moments';
import type { MomentIO } from './moments';

let marks: Set<string>;
let log: string[];
let online: boolean;
let answer: 'created' | 'taken' | 'offline';
const io: MomentIO = {
  online: () => online,
  load: async () => {},
  marked: (id) => marks.has(id),
  pay: async ({ key, pearls }) => void log.push(`pay ${key} ${pearls}`),
  mark: async (id) => {
    if (answer === 'created') marks.add(id);
    log.push(`mark ${id} ${answer}`);
    return answer;
  },
  post: async ({ key, sub }) => void log.push(`post ${key} ${sub}`),
};
beforeEach(() => {
  marks = new Set();
  log = [];
  online = true;
  answer = 'created';
});

/** `n` words with a line of mine, `theirs` of them with one of theirs too. */
const wrote = (n: number, theirs: number) => {
  const words = manyWords(n);
  return pocketOf(words.map((word) => find(word)), words.map((word, i) =>
    note(word, { lines: { [ME]: { t: 'a', at: 1 }, ...(i < theirs ? { [YOU]: { t: 'b', at: 2 } } : {}) } })));
};

describe('claimOnce', () => {
  const claim = () => claimOnce(io, 'x', async () => void log.push('pay'), async () => void log.push('post'));
  it('pays, marks and posts, once', async () => {
    expect(await claim()).toBe('claimed');
    expect(await claim()).toBe('taken');
    expect(log).toEqual(['pay', 'mark x created', 'post']);
  });
  it('says nothing when the other phone was first', async () => {
    answer = 'taken';
    expect(await claim()).toBe('taken');
    expect(log).not.toContain('post');
  });
  it('leaves it for later without an answer, and does nothing offline', async () => {
    answer = 'offline';
    expect(await claim()).toBe('offline');
    expect(log).not.toContain('post');
    online = false;
    log = [];
    expect(await claim()).toBe('offline');
    expect(log).toEqual([]);
  });
});

describe('runMoments', () => {
  it('waits until both have written three lines', async () => {
    await runMoments(io, wrote(10, 2), [ME, YOU]);
    expect(log).toEqual([]);
    await runMoments(io, wrote(9, 9), [ME, YOU]);
    expect(log).toEqual([]);
    await runMoments(io, wrote(10, 3), [ME, YOU]);
    await runMoments(io, wrote(11, 3), [ME, YOU]);
    expect(log).toEqual(['pay word-pocket:lines-10 1', 'mark lines-10 created', 'post lines-10 /']);
  });
  it('pays every milestone it passed and announces the highest', async () => {
    await runMoments(io, wrote(100, 3), [ME, YOU]);
    expect(log.filter((line) => line.startsWith('pay'))).toEqual([10, 25, 50, 100].map((n) => `pay word-pocket:lines-${n} ${n < 100 ? 1 : 3}`));
    expect(log.filter((line) => line.startsWith('post'))).toEqual(['post lines-100 /']);
  });
  it('does nothing offline or alone', async () => {
    online = false;
    await runMoments(io, wrote(10, 3), [ME, YOU]);
    online = true;
    await runMoments(io, wrote(10, 3), [ME]);
    expect(log).toEqual([]);
  });
  it('stops at the first claim without an answer', async () => {
    answer = 'offline';
    await runMoments(io, wrote(50, 3), [ME, YOU]);
    expect(log).toEqual(['pay word-pocket:lines-10 1', 'mark lines-10 offline']);
  });
  it('fills the alphabet shelf only with finds of both', async () => {
    const all = (by: (i: number) => string) => pocketOf(LETTERS.map((letter, i) => find(`${letter}a`, 1, by(i))));
    expect(dueMoments(all(() => ME), [ME, YOU]).alphabet).toBe(false);
    await runMoments(io, all((i) => (i ? ME : YOU)), [ME, YOU]);
    expect(log).toEqual(['pay word-pocket:alphabet 3', 'mark alphabet created', 'post alphabet /league']);
  });
});
