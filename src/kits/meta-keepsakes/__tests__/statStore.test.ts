import { describe, expect, it } from 'vitest';
import type { CoreRecord } from '../kitdb';
import { FakeRaft } from '../dev/fakeRaft';

const record = (over: Partial<CoreRecord> = {}): CoreRecord => ({
  plays: {}, wins: {}, best: {}, vsWins: {}, draws: 0, together: 0, coop: 0, ...over,
});

describe('counters', () => {
  it('adds up both phones', () => {
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', []), raft.phone('bob', [])];
    a.book.bumpStat('word-dive.words', 7);
    b.book.bumpStat('word-dive.words', 5);
    b.book.bumpStat('word-dive.words', 1, { for: 'raft' });
    for (const p of [a, b]) expect(p.book.viewOf('word-dive.words', 'raft')).toBe(13);
    expect(a.book.viewOf('word-dive.words', 'mine')).toBe(7);
    expect(a.book.viewOf('word-dive.words', 'each')).toBe(5);
  });
  it('keeps private counters out of every shared view and off the other phone', async () => {
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', []), raft.phone('bob', [])];
    a.book.bumpStat('us-journal.pages', 2, { private: true });
    a.book.bumpStat('us-journal.pages', 1, { private: true });
    expect(a.book.viewOf('us-journal.pages', 'mine')).toBe(3);
    expect(a.book.viewOf('us-journal.pages', 'raft')).toBe(0);
    expect(a.book.readStat('meta.tried').u).toBe(0);
    expect(JSON.stringify([...b.view].map(([, table]) => [...table.keys()]))).not.toContain('us-journal');
  });
  it('never lets a best fall', async () => {
    const raft = new FakeRaft();
    const a = raft.phone('ann', []);
    await a.book.core.load();
    for (const n of [40, 25, 41, 41]) a.book.maxStat('arcade-hop.best', n);
    expect(a.book.readStat('arcade-hop.best').b).toEqual({ ann: 41 });
    expect(a.book.viewOf('meta.bests', 'mine')).toBe(2);
  });
  it('refuses sloppy calls in development', () => {
    const { book } = new FakeRaft().phone('ann', []);
    expect(() => book.bumpStat('plays')).toThrow();
    expect(() => book.bumpStat('a.b', 0)).toThrow();
    expect(() => book.bumpStat('a.b', 1.5)).toThrow();
    expect(() => book.bumpStat('meta.plays')).toThrow();
    book.markOnce('a.places', 'pier');
    expect(() => book.bumpStat('a.places')).toThrow();
    book.bumpStat('a.b');
    expect(() => book.markOnce('a.b', 'x')).toThrow();
  });
});

describe('marks', () => {
  it('counts distinct things once, whoever did them', () => {
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', []), raft.phone('bob', [])];
    a.book.markOnce('us-map.places', 'The old pier!');
    a.book.markOnce('us-map.places', 'The old pier!');
    b.book.markOnce('us-map.places', 'The old pier!');
    b.book.markOnce('us-map.places', 'lighthouse');
    expect(a.book.viewOf('us-map.places', 'raft')).toBe(2);
    expect(a.book.viewOf('us-map.places', 'each')).toBe(1);
    expect(b.book.viewOf('us-map.places', 'mine')).toBe(2);
  });
});

describe('cross-app counters', () => {
  it('roll up standard suffixes', () => {
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', []), raft.phone('bob', [])];
    a.book.bumpStat('word-dive.plays', 2);
    b.book.bumpStat('arcade-hop.plays');
    b.book.bumpStat('word-dive.wins', 1, { for: 'ann' });
    a.book.bumpStat('word-dive.together', 1, { for: 'raft' });
    a.book.bumpStat('party-stack.coop', 1, { for: 'raft' });
    expect(a.book.viewOf('meta.plays', 'raft')).toBe(3);
    expect(a.book.viewOf('meta.plays', 'mine')).toBe(2);
    expect(b.book.readStat('meta.wins').m).toEqual({ ann: 1 });
    expect(b.book.viewOf('meta.together', 'raft')).toBe(2);
    expect(b.book.viewOf('meta.coop', 'raft')).toBe(1);
    expect(a.book.viewOf('meta.tried', 'raft')).toBe(3);
    expect(a.book.viewOf('meta.pillars', 'raft')).toBe(1);
    expect(a.book.viewOf('meta.shelves', 'raft')).toBe(3);
  });
  it('lists the modules either has tried, without kits and whole domains', () => {
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', []), raft.phone('bob', [])];
    a.book.keepsakes.tried('us-lists');
    b.book.bumpStat('word-dive.plays');
    b.book.bumpStat('meta-recap.kept');
    b.book.bumpStat('rpg.nodes');
    expect([...a.book.core.world()!.tried].sort()).toEqual(['us-lists', 'word-dive']);
  });
  it('reads the platform record too, without counting anything twice', () => {
    const a = new FakeRaft().phone('ann', [], {
      core: {
        'word-dive': record({ plays: { ann: 5, bob: 4 }, vsWins: { ann: 2, bob: 1 }, draws: 1, together: 4 }),
        'party-stack': record({ plays: { bob: 1 }, together: 1, coop: 1 }),
      },
    });
    a.book.bumpStat('word-dive.plays', 2);
    expect(a.book.readStat('meta.plays').m).toEqual({ ann: 5, bob: 5 });
    expect(a.book.viewOf('meta.wins', 'each')).toBe(1);
    expect(a.book.viewOf('meta.together', 'raft')).toBe(5);
    expect(a.book.viewOf('meta.coop', 'raft')).toBe(1);
    expect(a.book.viewOf('meta.tried', 'each')).toBe(1);
    expect(a.book.viewOf('word-dive.core.vs.played', 'raft')).toBe(4);
    expect(a.book.viewOf('word-dive.core.vs.eachWon', 'raft')).toBe(1);
  });
  it('counts whole days afloat', () => {
    expect(new FakeRaft().phone('ann', []).book.viewOf('meta.days-afloat', 'raft')).toBe(5);
  });
});
