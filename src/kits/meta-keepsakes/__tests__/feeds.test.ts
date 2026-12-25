// Where the numbers come from: pouches in the ledger, counted days, reactions, and the Numbers page.
import { describe, expect, it } from 'vitest';
import { countPouches } from '../ambient';
import { reactionsOf } from '../components';
import own from '../keepsakes';
import { linesOf, matchesOf } from '../screens/numbers.logic';
import { DAY, FakeRaft } from '../dev/fakeRaft';
import type { NumberDef } from '../types';
import { keystone } from './fixtures';

const pouch = { kind: 'pouch', state: 'done', by: 'ann', giftTo: 'bob', pouch: 'sent' } as const;

describe('pouches', () => {
  it('counts what was left and what was opened, and nothing that was undone or bought', () => {
    expect(countPouches([
      pouch, { ...pouch, pouch: 'opened' }, { ...pouch, by: 'bob', giftTo: 'ann', pouch: 'opened' },
      { ...pouch, undoneAt: 5 }, { ...pouch, state: 'void' }, { ...pouch, state: 'pending' }, { ...pouch, kind: 'gift' },
    ])).toEqual({ sent: { ann: 2, bob: 1 }, opened: { bob: 1, ann: 1 } });
  });
  it('raises the pouch Keystones from the ledger, and nobody can bump them', async () => {
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', [own]), raft.phone('bob', [own])];
    for (const p of [a, b]) p.ambient({ pouches: { sent: { ann: 1, bob: 1 }, opened: { ann: 1, bob: 1 } } });
    for (let i = 0; i < 3; i++) for (const p of [a, b]) await p.book.engine.run();
    const def = own.keystones!.find((k) => k.id.endsWith('tied-with-kelp'))!;
    expect(a.book.core.world()!.keystoneView(def).tier).toBeGreaterThan(0);
    expect(() => a.book.bumpStat('meta-economy.giftSent')).toThrow(/counted by the Logbook itself/);
  });
});

describe('a counter of days', () => {
  it('counts each day once, on any of my devices, and for me alone', async () => {
    const days = keystone({ id: 'word-dive.days', scope: 'member', source: { stat: 'word-dive.days' }, tiers: [7], pace: 4 });
    const raft = new FakeRaft();
    const [one, two, partner] = [raft.phone('ann', [{ keystones: [days] }]), raft.phone('ann', [{ keystones: [days] }]), raft.phone('bob', [{ keystones: [days] }])];
    await one.book.countDay('word-dive.days', '2027-01-01');
    await one.book.countDay('word-dive.days', '2027-01-01');
    await two.book.countDay('word-dive.days', '2027-01-01');
    await two.book.countDay('word-dive.days', '2027-01-04');
    await one.book.countDay('word-dive.days', '2027-01-02');
    expect([one, two, partner].map((p) => p.book.viewOf('word-dive.days', 'mine'))).toEqual([2, 2, 0]);
  });
});

describe('reactions on a page', () => {
  it('shows known ones in the order the members came aboard', () => {
    expect(reactionsOf({ data: { reactions: { bob: 'hug', ann: 'wow' } } }, ['ann', 'bob']).map((r) => r.by)).toEqual(['ann', 'bob']);
    expect(reactionsOf({ data: { reactions: { ann: 'shrug' } } }, ['ann', 'bob'])).toEqual([]);
    for (const data of [undefined, null, 'x', { reactions: 3 }]) expect(reactionsOf({ data }, ['ann'])).toEqual([]);
  });
});

describe('the Numbers page', () => {
  const words: NumberDef = { id: 'word-dive.n', moduleId: 'word-dive', label: 'Words', icon: '🔤', source: { stat: 'word-dive.words' } };
  const h2h: NumberDef = { ...words, id: 'word-dive.h', source: { h2h: 'word-dive' } };
  const none = { first: {}, top: {} };

  it('leaves out what is still zero, except the first two lines', async () => {
    const raft = new FakeRaft();
    const a = raft.phone('ann', [own]);
    await a.book.core.load();
    const lines = linesOf(a.book.core.world()!, own.numbers!, none);
    expect(lines.map((l) => ('stat' in l.def.source ? l.def.source.stat : ''))).toEqual(expect.arrayContaining(['meta.together-days', 'meta.days-afloat']));
    expect(lines).toHaveLength(2);
  });
  it('is the same on both phones and never steps back', async () => {
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', [own, { numbers: [words] }]), raft.phone('bob', [own, { numbers: [words] }])];
    await Promise.all([a, b].map((p) => p.book.core.load()));
    a.book.bumpStat('word-dive.words', 5);
    b.book.bumpStat('word-dive.words', 7);
    raft.clock += DAY;
    const read = (p: typeof a, shown = none) => linesOf(p.book.core.world()!, p.book.core.registry.numbers(), shown).map((l) => [l.def.id, l.value, l.from]);
    expect(read(a)).toEqual(read(b));
    expect(read(a)).toContainEqual([words.id, 12, 0]);
    expect(read(a, { first: { [words.id]: 10 }, top: {} })).toContainEqual([words.id, 12, 10]);
    expect(read(a, { first: { [words.id]: 20 }, top: {} })).toContainEqual([words.id, 20, 20]);
  });
  it('lists matches in the order the members came aboard, on both phones', async () => {
    const raft = new FakeRaft();
    const core = { 'word-dive': { plays: { ann: 3, bob: 3 }, wins: {}, best: {}, vsWins: { bob: 2, ann: 0 }, draws: 1, together: 3, coop: 0 } };
    const seen = ['ann', 'bob'].map((who) => {
      const p = raft.phone(who, [own], { core });
      return matchesOf(p.book.core.world()!, [words, h2h]);
    });
    expect(seen[0]).toEqual(seen[1]);
    expect(seen[0]).toEqual([expect.objectContaining({ played: 3, draws: 1, sides: [expect.objectContaining({ id: 'ann', wins: 0 }), expect.objectContaining({ id: 'bob', wins: 2 })] })]);
  });
});
