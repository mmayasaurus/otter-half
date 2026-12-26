import { describe, expect, it } from 'vitest';
import { cardDocId, checkCard, groupOf, listCards, togetherMilestones } from '../cards';
import type { KeepsakeCard } from '../types';
import { FakeRaft } from '../dev/fakeRaft';

const card = (over: Partial<KeepsakeCard> = {}): KeepsakeCard => ({
  kind: 'tide-report', id: '2027-W01', title: 'Tide Report, week 1', day: '2027-01-10', lines: ['Four Together Days'], art: '🌊', ...over,
});

describe('card rules', () => {
  it('has one id per kind and key', () => {
    expect(cardDocId(card())).toBe('tide-report.2027-W01');
    expect(cardDocId(card({ id: undefined }))).toBe('tide-report.2027-01-10');
    const long = cardDocId(card({ id: `a/b:${'x'.repeat(120)}` }));
    expect(long.length).toBeLessThanOrEqual(80);
    expect(long).toMatch(/^[A-Za-z0-9.-]+$/);
    expect(long).not.toBe(cardDocId(card({ id: `a/b:${'x'.repeat(121)}` })));
  });
  it('refuses what does not fit', () => {
    const bad: Partial<KeepsakeCard>[] = [
      { title: 'x'.repeat(49) }, { title: ' ' }, { lines: [] }, { lines: Array(7).fill('x') as string[] },
      { lines: ['x'.repeat(97)] }, { data: 'x'.repeat(5000) }, { kind: 'Tide Report' }, { day: 'today' },
    ];
    for (const over of bad) expect(() => checkCard(card(over))).toThrow('does not fit');
    expect(() => checkCard(card())).not.toThrow();
  });
  it('sorts kinds into groups', () => {
    expect(['raft-day', 'recap.week', 'bond-level', 'recap.first-season', 'rpg.chapter'].map(groupOf))
      .toEqual(['recaps', 'recaps', 'milestones', 'milestones', 'more']);
  });
  it('knows the Together Days that get a page', () => {
    expect(togetherMilestones(9)).toEqual([]);
    expect(togetherMilestones(26)).toEqual([10, 25]);
    expect(togetherMilestones(1100)).toEqual([10, 25, 50, 100, 200, 365, 730, 1095]);
  });
});

describe('keeping cards', () => {
  it('makes one page when both keep it', async () => {
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', []), raft.phone('bob', [])];
    const ids = await Promise.all([a.book.keepsakes.saveCard(card()), b.book.keepsakes.saveCard(card())]);
    expect(ids).toEqual(['tide-report.2027-W01', 'tide-report.2027-W01']);
    const list = listCards(a.book.core.world()!);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ by: 'ann', pinned: false, tucked: false });
    expect(a.book.readStat('meta.cards-kept').m).toEqual({ ann: 1 });
  });
  it('leaves a kept page alone, apart from its own data', async () => {
    const a = new FakeRaft().phone('ann', []);
    const id = await a.book.keepsakes.saveCard(card({ data: { v: 1, reactions: { ann: 'a', old: 'b' } } }));
    await a.book.keepsakes.pinCard(id, true);
    const { writes } = a;
    await a.book.keepsakes.saveCard(card({ title: 'Another title', data: { v: 1, reactions: { ann: 'a', old: 'b' } } }));
    expect(a.writes).toBe(writes);
    await a.book.keepsakes.saveCard(card({ title: 'Another title', data: { v: 1, reactions: { ann: 'a', bob: 'c' } } }));
    expect(listCards(a.book.core.world()!)[0]).toMatchObject({
      title: 'Tide Report, week 1', pinned: true, data: { v: 1, reactions: { ann: 'a', bob: 'c' } },
    });
  });
  it('fits three on the cover and tucks pages away and back', async () => {
    const a = new FakeRaft().phone('ann', []);
    const ids: string[] = [];
    for (let i = 1; i <= 4; i++) ids.push(await a.book.keepsakes.saveCard(card({ id: `w${i}` })));
    const pins: boolean[] = [];
    for (const id of ids) pins.push(await a.book.keepsakes.pinCard(id, true));
    expect(pins).toEqual([true, true, true, false]);
    await a.book.keepsakes.tuckCard(ids[0]!, true);
    expect(listCards(a.book.core.world()!).map((c) => c.docId)).not.toContain(ids[0]);
    expect(listCards(a.book.core.world()!, { includeTucked: true })).toHaveLength(4);
    expect(await a.book.keepsakes.pinCard(ids[3]!, true)).toBe(true);
    await a.book.keepsakes.tuckCard(ids[0]!, false);
    expect(listCards(a.book.core.world()!)).toHaveLength(4);
    expect(await a.book.keepsakes.pinCard('nope', true)).toBe(false);
  });
  it('settles on three when both phones pin at once, and lets one be swapped', async () => {
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', []), raft.phone('bob', [])];
    const ids: string[] = [];
    for (let i = 1; i <= 5; i++) ids.push(await a.book.keepsakes.saveCard(card({ id: `w${i}` })));
    const [one, two, three, four, five] = ids as [string, string, string, string, string];
    for (const id of [one, two]) {
      await a.book.keepsakes.pinCard(id, true);
      raft.clock += 1000;
    }
    for (const p of [a, b]) p.goOffline();
    expect(await a.book.keepsakes.pinCard(three, true)).toBe(true);
    raft.clock += 1000;
    expect(await b.book.keepsakes.pinCard(four, true)).toBe(true);
    for (const p of [a, b]) p.goOnline();
    const pins = (p: typeof a): string[] => listCards(p.book.core.world()!).filter((c) => c.pinned).map((c) => c.docId).sort();
    expect(pins(a)).toEqual([two, three, four]);
    expect(pins(b)).toEqual(pins(a));
    expect(await a.book.keepsakes.pinCard(five, true)).toBe(false);
    expect(await a.book.cards.swapPin(two, five)).toBe(true);
    expect(pins(b)).toEqual([three, four, five]);
    // The page that had slipped off does not come back when a place becomes free.
    await b.book.keepsakes.pinCard(four, false);
    expect(pins(a)).toEqual([three, five]);
    expect(await b.book.keepsakes.pinCard(one, true)).toBe(true);
    expect(pins(a)).toEqual([one, three, five]);
  });
  it('keeps a page for each milestone it jumps past, and says so once', async () => {
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', []), raft.phone('bob', [])];
    for (const p of [a, b]) p.ambient({ togetherDays: 51, bondLevel: 52, open: { sets: true, keystones: true, firstSeason: true } });
    for (const p of [a, b, a]) await p.book.engine.run();
    expect(listCards(a.book.core.world()!).map((c) => c.docId).sort()).toEqual([
      'bond-level.51', 'bond-level.52', 'first-season.raft', 'together-days.10', 'together-days.25', 'together-days.50',
    ]);
    expect(raft.feed.size).toBe(1);
    expect(a.book.viewOf('meta.cards-kept', 'mine')).toBe(0);
    await b.book.keepsakes.saveCard(card({ kind: 'recap.first-season', id: undefined }));
    expect(listCards(a.book.core.world()!).filter((c) => c.kind.includes('first-season'))).toHaveLength(1);
  });
});
