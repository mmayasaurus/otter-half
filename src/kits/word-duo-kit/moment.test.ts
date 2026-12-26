import { describe, expect, it } from 'vitest';
import { createLedger } from './ledger';
import { planMoment, wordMomentCore } from './moment';
import { submitCore } from './sealed';
import { FakePhone, pair, solo } from './testing/fake-io';
import type { MomentPlan, WordEvent } from './types';

const M = 'word-tide-table';
const ctx = { meId: 'm_robin', hasPartner: true, title: 'Tide Table' };
const plan = (e: WordEvent, c = ctx): MomentPlan => planMoment(M, e, c);
const reasons = (p: MomentPlan): string[] => p.grants.map((g) => g.reason);
const finish = { reason: 'play.finish', shells: 5, pearls: 0, xp: 4, key: `${M}:fin:r1:m_robin` };
const win = { reason: 'play.win', shells: 5, pearls: 0, xp: 0, key: `${M}:win:r1:m_robin` };
const both = { reason: 'pair.play', shells: 0, pearls: 1, xp: 10, key: `${M}:tog:r1` };

describe('planMoment', () => {
  it('finished: win, loss, clear, miss and nothing in particular', () => {
    expect(plan({ type: 'finished', ref: 'r1', mode: 'versus', outcome: 'win', score: 12 })).toEqual({
      grants: [finish, win], stat: { result: 'win', score: 12, vs: 'partner', mode: 'versus' }, onceKey: `${M}|finished|r1|m_robin`,
    });
    expect(plan({ type: 'finished', ref: 'r1', mode: 'versus', outcome: 'loss' })).toEqual({
      grants: [finish], stat: { result: 'loss', vs: 'partner', mode: 'versus' }, onceKey: `${M}|finished|r1|m_robin`,
    });
    for (const outcome of ['clear', 'miss', undefined] as const) {
      expect(plan({ type: 'finished', ref: 'r1', mode: 'solo', outcome })).toEqual({
        grants: [finish], stat: { result: 'done', vs: 'solo', mode: 'solo' }, onceKey: `${M}|finished|r1|m_robin`,
      });
    }
    expect(plan({ type: 'finished', ref: 'r1', mode: 'solo', vsBot: true, outcome: 'win' }).stat).toEqual({ result: 'win', vs: 'ai', mode: 'solo' });
  });

  it('a draw is shared: the same Pearl, feed and tally keys from both phones', () => {
    const e: WordEvent = { type: 'finished', ref: 'r1', mode: 'versus', outcome: 'draw' };
    expect(plan(e)).toEqual({
      grants: [finish, win, both], stat: { result: 'draw', vs: 'partner', mode: 'versus' }, tally: true, onceKey: `${M}|finished|r1|m_robin`,
      feed: { text: 'finished dead level in Tide Table', together: true, key: `${M}:draw:r1` },
    });
    const sam = plan(e, { ...ctx, meId: 'm_sam' });
    expect(sam.grants[2].key).toBe(both.key);
    expect(sam.feed?.key).toBe(`${M}:draw:r1`);
  });

  it('a draw against the otter AI, or before the partner joined, is not', () => {
    expect(reasons(plan({ type: 'finished', ref: 'r1', mode: 'solo', vsBot: true, outcome: 'draw' }))).toEqual(['play.finish', 'play.win']);
    const alone = plan({ type: 'finished', ref: 'r1', mode: 'coop', outcome: 'clear' }, { ...ctx, hasPartner: false });
    expect(reasons(alone)).toEqual(['play.finish', 'play.win']);
    expect(alone.tally).toBeUndefined();
  });

  it('co-op never counts as a win or a loss', () => {
    expect(plan({ type: 'finished', ref: 'r1', mode: 'coop', outcome: 'clear' })).toEqual({
      grants: [finish, win, both], stat: { result: 'done', vs: 'partner', mode: 'coop' }, tally: true, onceKey: `${M}|finished|r1|m_robin`,
    });
    expect(plan({ type: 'finished', ref: 'r1', mode: 'coop', outcome: 'loss' }).stat?.result).toBe('done');
  });

  it('together, best and milestone', () => {
    expect(plan({ type: 'together', ref: 'r1', reason: 'both-played' })).toEqual({ grants: [both], tally: true, onceKey: `${M}|together|r1|m_robin` });
    expect(plan({ type: 'together', ref: 'r1', reason: 'both-played', feedText: 'solved it twice over.', link: '/f/x' }).feed).toEqual({
      text: 'solved it twice over', link: '/f/x', together: true, key: `${M}:togfeed:r1`,
    });
    expect(plan({ type: 'together', ref: 'r1', reason: 'x' }, { ...ctx, hasPartner: false }).grants).toEqual([]);
    expect(plan({ type: 'best', key: 'score', value: 42, higherIsBetter: true })).toEqual({
      grants: [{ reason: 'play.best', shells: 5, pearls: 0, xp: 0, key: `${M}:best:score:42:m_robin` }], onceKey: `${M}|best|score:42|m_robin`,
    });
    expect(plan({ type: 'milestone', key: 'king-tide', feedText: 'reached King Tide in Anemone', icon: '👑' })).toEqual({
      grants: [], feed: { text: 'reached King Tide in Anemone', icon: '👑', link: undefined, together: undefined, key: `${M}:ms:king-tide` },
      onceKey: `${M}|milestone|king-tide|m_robin`,
    });
  });
});

describe('wordMoment', () => {
  it('does everything once', async () => {
    const { robin } = pair();
    const e: WordEvent = { type: 'finished', ref: 'r1', mode: 'versus', outcome: 'draw', score: 7 };
    expect(await wordMomentCore(robin, M, e)).toEqual({ shells: 10, pearls: 1, xp: 14 });
    expect(await wordMomentCore(robin, M, e)).toEqual({ shells: 0, pearls: 0, xp: 0, skipped: 'duplicate' });
    expect(robin.platform.grants).toHaveLength(3);
    expect(robin.platform.stats).toEqual([{ moduleId: M, result: 'draw', score: 7, key: `${M}|finished|r1|m_robin` }]);
    expect(robin.platform.feed).toHaveLength(1);
    expect(robin.db.get(`${M}.tally`, 'y2026')?.data).toEqual({ d: { '12-25': 1 } });
  });

  it('a double tap still counts once', async () => {
    const { robin } = pair();
    const e: WordEvent = { type: 'finished', ref: 'r1', mode: 'solo' };
    await Promise.all([wordMomentCore(robin, M, e), wordMomentCore(robin, M, e)]);
    expect(robin.platform.stats).toHaveLength(1);
  });

  it('pays for a best only when one was beaten', async () => {
    const { robin } = pair();
    const best = (value: number) => wordMomentCore(robin, M, { type: 'best', key: 'score', value, higherIsBetter: true });
    expect(await best(10)).toEqual({ shells: 0, pearls: 0, xp: 0, improved: false });
    expect(await best(12)).toEqual({ shells: 5, pearls: 0, xp: 0, improved: true });
    expect(await best(12)).toMatchObject({ improved: false });
    expect(await best(11)).toMatchObject({ improved: false });
    expect(robin.platform.stats).toHaveLength(0);
  });

  it('together needs a partner, and is not used up before there is one', async () => {
    const { robin } = solo();
    const e: WordEvent = { type: 'together', ref: 'r1', reason: 'both-played' };
    expect(await wordMomentCore(robin, M, e)).toEqual({ shells: 0, pearls: 0, xp: 0, skipped: 'no-partner' });
    robin.partner = pair().sam.me;
    expect(await wordMomentCore(robin, M, e)).toMatchObject({ pearls: 1, xp: 10 });
  });

  describe('counts the day a round was completed', () => {
    const together: WordEvent = { type: 'together', ref: 'r1', reason: 'daily' };
    const days = (phone: FakePhone): unknown => phone.db.get<{ d: object }>(`${M}.tally`, 'y2026')?.data;
    const morningAfter = (raft: { clock: number }): void => {
      raft.clock += 20 * 3_600_000; // 08:00 the next day
    };

    it('when the first reveal is watched the next morning', async () => {
      const { raft, robin, sam } = pair();
      await submitCore(robin, M, 'r1', { n: 1 });
      raft.clock += 3_600_000;
      await submitCore(sam, M, 'r1', { n: 2 });
      morningAfter(raft);
      expect(await wordMomentCore(robin, M, together)).toMatchObject({ pearls: 1 });
      raft.clock += 86_400_000;
      expect(await wordMomentCore(sam, M, together)).toMatchObject({ pearls: 0 });
      expect(days(robin)).toEqual({ d: { '12-25': 1 } });
    });

    it('when the feature says when that was', async () => {
      const { raft, robin } = pair();
      const at = raft.clock;
      morningAfter(raft);
      await wordMomentCore(robin, M, { ...together, at });
      await wordMomentCore(robin, M, { type: 'finished', ref: 'r2', mode: 'versus', outcome: 'draw', at });
      expect(days(robin)).toEqual({ d: { '12-25': 1 } });
    });

    it('and without any time, only at the first report', async () => {
      const { raft, robin, sam } = pair();
      await wordMomentCore(sam, M, together);
      morningAfter(raft);
      await wordMomentCore(robin, M, together);
      const tablet = new FakePhone(raft, 'm_sam', 'Sam');
      tablet.partner = robin.me;
      tablet.pull();
      await wordMomentCore(tablet, M, together);
      expect(days(robin)).toEqual({ d: { '12-25': 1 } });
    });
  });

  it('survives a platform that fails', async () => {
    const { robin } = pair();
    robin.platform.failing = true;
    expect(await wordMomentCore(robin, M, { type: 'finished', ref: 'r1', mode: 'coop', outcome: 'clear' })).toEqual({ shells: 0, pearls: 0, xp: 0 });
    expect(robin.db.get(`${M}.tally`, 'y2026')).toBeDefined();
  });

  describe('is remembered only once everything has gone through', () => {
    const e: WordEvent = { type: 'finished', ref: 'r1', mode: 'versus', outcome: 'draw' };

    it('so a moment cut off by closing the app is finished by the next call', async () => {
      const { robin } = pair();
      let stored: string[] = [];
      const reload = () => { robin.ledger = createLedger({ read: () => stored, write: (keys) => { stored = keys; } }); };
      reload();
      const { recordStat } = robin.platform;
      robin.platform.recordStat = () => new Promise<void>(() => undefined); // the app closes before the answer
      void wordMomentCore(robin, M, e);
      await new Promise((resolve) => setTimeout(resolve));
      robin.platform.recordStat = recordStat;
      reload();
      // The amounts were paid the first time, so only the missing play is added.
      expect(await wordMomentCore(robin, M, e)).toEqual({ shells: 0, pearls: 0, xp: 0 });
      expect(robin.platform.grants).toHaveLength(3);
      expect(robin.platform.stats).toHaveLength(1);
      expect(await wordMomentCore(robin, M, e)).toMatchObject({ skipped: 'duplicate' });
    });

    it('and the day is counted with the Pearl, whatever the slower jobs are doing', async () => {
      const { raft, robin } = pair();
      const { recordStat } = robin.platform;
      robin.platform.recordStat = () => new Promise<void>(() => undefined); // the app closes before the answer
      void wordMomentCore(robin, M, e);
      await new Promise((resolve) => setTimeout(resolve));
      robin.platform.recordStat = recordStat;
      raft.clock += 86_400_000;
      robin.ledger = createLedger({ read: () => [], write: () => undefined }); // the next start, which remembers nothing
      expect(await wordMomentCore(robin, M, e)).toEqual({ shells: 0, pearls: 0, xp: 0 });
      expect(robin.db.get(`${M}.tally`, 'y2026')?.data).toEqual({ d: { '12-25': 1 } });
    });

    it('and one that failed is sent again, without counting a second day', async () => {
      const { raft, robin } = pair();
      robin.platform.failing = true;
      await wordMomentCore(robin, M, e);
      robin.platform.failing = false;
      raft.clock += 86_400_000;
      expect(await wordMomentCore(robin, M, e)).toEqual({ shells: 10, pearls: 1, xp: 14 });
      expect(await wordMomentCore(robin, M, e)).toMatchObject({ skipped: 'duplicate' });
      expect(robin.db.get(`${M}.tally`, 'y2026')?.data).toEqual({ d: { '12-25': 1 } });
    });

    it('while a call that is still busy turns a second one away', async () => {
      const { robin } = pair();
      const first = wordMomentCore(robin, M, e);
      expect(await wordMomentCore(robin, M, e)).toEqual({ shells: 0, pearls: 0, xp: 0, skipped: 'duplicate' });
      expect(await first).toMatchObject({ pearls: 1 });
    });
  });
});
