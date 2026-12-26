import { beforeEach, describe, expect, it, vi } from 'vitest';
import { dayDocs } from './helpers';
import { DAY, Server, boot } from './two-phones';
import { addDays, dayRange } from '../daykey';
import { isoWeekOf } from '../isoweek';

const TODAY = '2026-03-10'; // a Tuesday, 12:00 UTC on the fake server clock
vi.setConfig({ testTimeout: 30_000 }); // the first boot also compiles the kit
let server: Server;
const raft = () => server.data('meta-rhythm.state', 'raft');
const paw = () => server.data('meta-rhythm.state', 'paw');
beforeEach(() => {
  server = new Server();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

/** Days on which both were in, written straight to the server. */
const seedBoth = (days: string[], over = {}) => dayDocs(server, days, { stamps: { a: true, b: true }, ...over });

describe('Together Days on two phones', () => {
  it('lights the day once whoever is second, pays one pair, and celebrates once on each phone', async () => {
    const a = await boot(server, 'a');
    const b = await boot(server, 'b');
    await a.kit.stampDay('care', 'pet-home');
    await a.kit.reconcileNow();
    expect(raft()).toBeUndefined();
    await b.kit.stampDay('play', 'arcade-kelp');
    await Promise.all([a.kit.reconcileNow(), b.kit.reconcileNow()]);
    await Promise.all([a.kit.reconcileNow(), b.kit.reconcileNow()]);
    expect(raft()).toMatchObject({ togetherDays: 1, firstBothDay: TODAY, lastBothDay: TODAY });
    expect(server.pairsPaid).toEqual([`day:${TODAY}`]);
    for (const phone of [a, b]) {
      expect(phone.events.filter((e) => e.type === 'both-in')).toEqual([expect.objectContaining({ day: TODAY, togetherDays: 1 })]);
      expect(phone.toasts).toEqual(['A Together Day']);
    }
    // Only the phone that finished the pair has something to show for it.
    expect(a.events.find((e) => e.type === 'both-in')?.receipt).toBeUndefined();
    expect(b.events.find((e) => e.type === 'both-in')?.receipt).toMatchObject({ pearls: 1, pair: 'complete' });
    // The day document says that each was in, never what they did.
    expect(JSON.stringify(server.data('meta-rhythm.days', TODAY))).not.toMatch(/care|play|pet-home|arcade/);
  });

  it('stamps once however often it is called, and keeps a finished game', async () => {
    const a = await boot(server, 'a');
    for (let i = 0; i < 5; i++) await a.kit.stampDay('care', 'pet-home');
    await a.kit.stampDay('play', 'table-reef', { together: true });
    await a.kit.stampDay('play', 'table-reef', { together: true });
    expect(server.data('meta-rhythm.days', TODAY)).toEqual({ day: TODAY, stamps: { a: true }, game: true });
    expect(a.events.filter((e) => e.type === 'stamp' && e.first)).toHaveLength(1);
    expect(a.kit.myDaysSinceLastStamp()).toBe(0);
  });

  it('counts a race of both phones over many days exactly once, with each milestone granted once', async () => {
    seedBoth(dayRange(addDays(TODAY, -26), addDays(TODAY, -1)));
    const [a, b] = [await boot(server, 'a'), await boot(server, 'b')];
    await a.kit.stampDay('care', 'x');
    await b.kit.stampDay('care', 'x');
    await Promise.all([a.kit.reconcileNow(), b.kit.reconcileNow(), a.kit.reconcileNow()]);
    expect(raft().togetherDays).toBe(27);
    expect(server.grants.map((g) => g.key).sort()).toEqual(['milestone.days.10', 'milestone.days.25']);
    expect(raft().milestones['10'].paid).toBe(true);
    expect([...server.feed.keys()].filter((k) => k.startsWith('rhythm.milestone')).sort()).toEqual(['rhythm.milestone:10', 'rhythm.milestone:25']);
  });

  it('counts a day whose second stamp arrives late from an offline phone', async () => {
    const a = await boot(server, 'a');
    const b = await boot(server, 'b');
    await a.kit.stampDay('care', 'x');
    b.setOnline(false);
    await b.kit.stampDay('care', 'x');
    await b.kit.reconcileNow();
    expect(raft()).toBeUndefined();
    server.nowMs += 2 * DAY;
    await a.kit.reconcileNow();
    b.setOnline(true);
    await b.kit.reconcileNow();
    expect(raft().togetherDays).toBe(1);
    expect(raft().lastBothDay).toBe(TODAY);
    // Two days on is no longer news.
    await a.kit.reconcileNow();
    expect(a.toasts).toEqual([]);
    expect(a.events.filter((e) => e.type === 'both-in')).toHaveLength(1);
  });

  it('counts nothing on a solo float and pairs up once the partner is aboard', async () => {
    server.aboard = ['a'];
    const a = await boot(server, 'a');
    await a.kit.stampDay('care', 'x');
    await a.kit.reconcileNow();
    expect(raft()).toBeUndefined();
    server.aboard = ['a', 'b'];
    a.refreshSession();
    const b = await boot(server, 'b');
    await b.kit.stampDay('care', 'x');
    await b.kit.reconcileNow();
    expect(raft().togetherDays).toBe(1);
  });

  it('meets on the same date across time zones', async () => {
    const tokyo = await boot(server, 'a', { zone: 'Asia/Tokyo' });
    const york = await boot(server, 'b', { zone: 'America/New_York' });
    server.nowMs = Date.parse('2026-03-10T01:00:00Z'); // 10:00 on the 10th in Tokyo, 21:00 on the 9th in New York
    await tokyo.kit.stampDay('care', 'x');
    await york.kit.stampDay('care', 'x');
    await tokyo.kit.reconcileNow();
    expect(raft()).toBeUndefined();
    expect(tokyo.kit.localDay('b')).toBe('2026-03-09');
    expect(york.kit.localDay('a')).toBe('2026-03-10');
    server.nowMs = Date.parse('2026-03-10T14:00:00Z'); // still the 10th in Tokyo; morning of the 10th in New York
    await york.kit.stampDay('care', 'x');
    await york.kit.reconcileNow();
    expect(raft()).toMatchObject({ togetherDays: 1, lastBothDay: '2026-03-10' });
  });

  it('can stamp and tuck in again after a write that was turned down', async () => {
    const a = await boot(server, 'a');
    server.refuse = 1;
    await expect(a.kit.stampDay('care', 'x')).rejects.toThrow('refused');
    await a.kit.stampDay('care', 'x');
    server.refuse = 1;
    await expect(a.kit.tuckIn()).rejects.toThrow('refused');
    await a.kit.tuckIn();
    expect(server.data('meta-rhythm.days', TODAY)).toMatchObject({ stamps: { a: true }, tucked: { a: true } });
  });

  it('sends the half of a stamp whose app closed at once', async () => {
    const [a, b] = [await boot(server, 'a'), await boot(server, 'b')];
    await a.kit.stampDay('care', 'x');
    dayDocs(server, [TODAY], { stamps: { a: true, b: true } }); // B's stamp got out, B's half did not
    server.nowMs += DAY;
    const again = await boot(server, 'b', { prefs: b.prefs });
    expect(server.pairsPaid).toEqual([`day:${TODAY}`]);
    const asked = server.halfCalls;
    await again.kit.reconcileNow();
    expect(server.halfCalls).toBe(asked); // sent once, then remembered
  });

  it('pays a milestone that was counted just before the app closed', async () => {
    seedBoth(dayRange(addDays(TODAY, -9), TODAY));
    await boot(server, 'a');
    const doc = raft();
    delete doc.milestones['10'].paid;
    server.grants = [];
    await boot(server, 'b');
    await boot(server, 'a');
    expect(server.grants.map((g) => `${g.key} ${g.sourceId}`)).toEqual(['milestone.days.10 10']);
    expect(raft().milestones['10'].paid).toBe(true);
  });

  it('fills a new phone silently and never celebrates the past', async () => {
    seedBoth(dayRange(addDays(TODAY, -9), TODAY));
    const a = await boot(server, 'a');
    expect(raft().togetherDays).toBe(10);
    const fresh = await boot(server, 'a');
    await fresh.kit.reconcileNow();
    expect(fresh.toasts).toEqual([]);
    expect(fresh.events.filter((e) => e.type !== 'stamp')).toEqual([]);
    expect(a.toasts).toEqual([]);
  });
});

describe('a phone that starts without a connection', () => {
  it('takes the past as seen once the server answers, instead of celebrating it', async () => {
    seedBoth(dayRange(addDays(TODAY, -11), TODAY));
    await boot(server, 'b');
    const a = await boot(server, 'a', { offline: true });
    a.setOnline(true);
    await a.kit.reconcileNow(); // the data is here, but the phone does not know yet that this is all of it
    await a.store.markCaughtUp();
    await a.kit.reconcileNow();
    expect(a.toasts).toEqual([]);
    expect(a.events).toEqual([]);
  });
});

describe('Paw Hold on two phones', () => {
  it('joins across a night, tells the other phone, and pays the pair once', async () => {
    const a = await boot(server, 'a');
    const b = await boot(server, 'b');
    await a.kit.pressPaw();
    expect(server.notices).toEqual([expect.objectContaining({ by: 'a', title: 'Robin left a paw print' })]);
    server.nowMs += DAY;
    await b.kit.pressPaw();
    await a.kit.reconcileNow();
    await b.kit.reconcileNow();
    expect(paw()).toMatchObject({ holds: 1, waiting: null, last: { live: false, days: { a: TODAY, b: addDays(TODAY, 1) } } });
    expect(server.pairsPaid).toEqual([`paw:a:${TODAY}`]);
    expect(server.notices.map((n) => n.title)).toEqual(['Paws held']); // the first notice was cleared
    expect(a.events.filter((e) => e.type === 'paw-complete')).toHaveLength(1);
    expect(b.events.filter((e) => e.type === 'paw-complete')).toHaveLength(1);
    expect(server.data('meta-rhythm.days', addDays(TODAY, 1)).pawHold).toMatchObject({ live: false });
  });

  it('settles two holds at the same instant as one live hold', async () => {
    const [a, b] = [await boot(server, 'a'), await boot(server, 'b')];
    await Promise.all([a.kit.pressPaw(), b.kit.pressPaw(), a.kit.pressPaw()]);
    await Promise.all([a.kit.reconcileNow(), b.kit.reconcileNow()]);
    expect(paw()).toMatchObject({ holds: 1, waiting: null, last: { live: true } });
    expect(server.pairsPaid).toHaveLength(1);
    expect(server.data('meta-rhythm.state', 'counts')).toMatchObject({ pawHoldsLive: 1 });
  });

  it('keeps an offline hold through a restart and resolves it with its own time', async () => {
    const b = await boot(server, 'b');
    const a = await boot(server, 'a');
    a.setOnline(false);
    await a.kit.pressPaw();
    expect(a.kit.pendingHolds()).toHaveLength(1);
    expect(paw()).toBeUndefined();
    server.nowMs += 3 * 3_600_000;
    const again = await boot(server, 'a', { prefs: a.prefs });
    await again.kit.reconcileNow();
    expect(again.kit.pendingHolds()).toEqual([]);
    expect(paw().waiting).toMatchObject({ by: 'a', day: TODAY, at: Date.UTC(2026, 2, 10, 12) });
    await b.kit.pressPaw();
    expect(paw().holds).toBe(1);
  });

  it('heals the pair when the app closed right after the join', async () => {
    const a = await boot(server, 'a');
    await a.kit.pressPaw();
    server.halves.clear();
    server.pairsPaid = [];
    const b = await boot(server, 'b');
    await b.kit.pressPaw();
    server.halves.get(`paw:a:${TODAY}`)?.delete('b');
    const [a2, b2] = [await boot(server, 'a'), await boot(server, 'b')];
    await a2.kit.reconcileNow();
    await b2.kit.reconcileNow();
    expect(server.pairsPaid).toEqual([`paw:a:${TODAY}`]);
  });

  it('sends no print notice to a partner who is ashore', async () => {
    const [a, b] = [await boot(server, 'a'), await boot(server, 'b')];
    await b.kit.setAshore(3);
    await a.kit.pressPaw();
    expect(server.notices).toEqual([]);
  });
});

describe('Tide Goal on two phones', () => {
  const week = isoWeekOf(TODAY);
  it('raises each mark once and pays each once, also when both phones run at the same time', async () => {
    seedBoth([addDays(TODAY, -1), TODAY, addDays(TODAY, 1)]);
    const [a, b] = [await boot(server, 'a'), await boot(server, 'b')];
    for (const phone of [a, b]) phone.kit.setTideGate({ open: true, openedAt: server.nowMs - DAY });
    await Promise.all([a.kit.reconcileNow(), b.kit.reconcileNow()]);
    await Promise.all([a.kit.reconcileNow(), b.kit.reconcileNow()]);
    expect(server.data('meta-rhythm.weeks', week)).toMatchObject({ points: 9, reached: 2, raftPaid: { 1: true, 2: true } });
    expect(server.grants.filter((g) => g.key.startsWith('milestone.tide')).map((g) => `${g.key} ${g.sourceId}`).sort()).toEqual([
      `milestone.tide.t1 ${week}:t1`, `milestone.tide.t2 ${week}:t2`,
    ]);
    expect(server.data('meta-rhythm.state', 'counts')).toEqual({ tideMarks: 2 });
    // Two marks at once are one swell.
    expect(a.toasts.filter((x) => x === 'Tide mark')).toHaveLength(1);
    expect(a.events.filter((e) => e.type === 'tide-tier')).toHaveLength(2);
  });

  it('records and pays nothing while the goal is still closed, nor for weeks before it opened', async () => {
    seedBoth(dayRange(addDays(TODAY, -8), TODAY));
    const a = await boot(server, 'a');
    expect(server.data('meta-rhythm.weeks', week)).toBeUndefined();
    a.kit.setTideGate({ open: true, openedAt: server.nowMs });
    await a.kit.reconcileNow();
    expect(server.data('meta-rhythm.weeks', week)).toMatchObject({ reached: 1 });
    expect(server.data('meta-rhythm.weeks', '2026-W10')).toBeUndefined();
  });

  it('pays a mark later when the grant did not go through the first time', async () => {
    seedBoth([addDays(TODAY, -1), TODAY]);
    const a = await boot(server, 'a');
    a.kit.setTideGate({ open: true, openedAt: server.nowMs });
    a.setOnline(false);
    await a.kit.reconcileNow();
    expect(server.grants).toEqual([]);
    a.setOnline(true);
    await a.kit.reconcileNow();
    expect(server.grants).toHaveLength(1);
  });
});

describe('ashore', () => {
  it('marks every day of the period, pauses shared loops, and clears what a shorter one drops', async () => {
    const [a, b] = [await boot(server, 'a'), await boot(server, 'b')];
    await a.kit.setAshore(7);
    expect(server.data('meta-rhythm.away', 'a')).toMatchObject({ from: TODAY, until: addDays(TODAY, 6), untilMs: Date.UTC(2026, 2, 17, 4) });
    expect(b.kit.isAshore('a')).toBe(true);
    expect(b.kit.sharedLoopsPaused()).toBe(true);
    expect(b.kit.shouldHoldAppNotice('season.start')).toBe(true);
    expect(b.kit.shouldHoldAppNotice('turn')).toBe(false);
    expect(b.kit.marksFor([TODAY, addDays(TODAY, 6), addDays(TODAY, 7)])).toEqual(['ashore', 'ashore', 'none']);
    server.nowMs += 2 * DAY;
    await a.kit.setAshore(null);
    expect(a.kit.isAshore('a')).toBe(false);
    expect(b.kit.sharedLoopsPaused()).toBe(false);
    expect(b.kit.marksFor([addDays(TODAY, 1), addDays(TODAY, 3), addDays(TODAY, 6)])).toEqual(['ashore', 'none', 'none']);
    expect([...server.feed.values()].map((f) => f.text)).toEqual([expect.stringMatching(/^went ashore until .*16/), 'came back aboard']);
  });
  it('ends by itself', async () => {
    const a = await boot(server, 'a');
    await a.kit.setAshore(1);
    expect(a.kit.isAshore('a')).toBe(true);
    server.nowMs += DAY;
    expect(a.kit.isAshore('a')).toBe(false);
    await a.kit.setAshore(null);
    expect(server.feed.size).toBe(1);
  });
  it('still lights a day both were in', async () => {
    const [a, b] = [await boot(server, 'a'), await boot(server, 'b')];
    await a.kit.setAshore(3);
    await a.kit.stampDay('care', 'x');
    await b.kit.stampDay('care', 'x');
    await b.kit.reconcileNow();
    expect(b.kit.marksFor([TODAY])).toEqual(['both']);
    expect(raft().togetherDays).toBe(1);
  });
});

describe('a tally only ever grows', () => {
  it('keeps the earlier days when two scopes are bumped before the documents are read', async () => {
    const first = await boot(server, 'a');
    for (const day of [0, 1]) {
      server.nowMs = Date.UTC(2026, 2, 10 + day, 12);
      await first.kit.bumpTally('x.one');
      await first.kit.bumpTally('x.two');
    }
    server.nowMs += DAY;
    const slow = await boot(server, 'a', { slow: ['meta-rhythm.tally'] });
    const reading = slow.store.loadTallies();
    await Promise.all([slow.kit.bumpTally('x.one'), slow.kit.bumpTally('x.two')]);
    slow.finishLoading();
    await reading;
    for (const scope of ['x.one', 'x.two']) {
      expect(slow.kit.readTally(scope, 'raft')).toMatchObject({ total: 3, daysTakenPart: 3 });
      expect(slow.kit.readTally(scope, 'raft').last7.slice(-3)).toEqual(['one', 'one', 'one']);
    }
  });
  it('gives every caller the same reading, and it is over only when the documents are here', async () => {
    const a = await boot(server, 'a', { slow: ['meta-rhythm.tally'] });
    let done = 0;
    const both = [a.store.loadTallies(), a.store.loadTallies()].map((p) => p.then(() => void (done += 1)));
    for (let i = 0; i < 10; i++) await Promise.resolve();
    expect(done).toBe(0);
    a.finishLoading();
    await Promise.all(both);
    expect(done).toBe(2);
  });
  it('adds up days from two offline devices of one member', async () => {
    const [phone, tablet] = [await boot(server, 'a'), await boot(server, 'a')];
    phone.setOnline(false);
    tablet.setOnline(false);
    await phone.kit.bumpTally('x.one', 'me');
    server.nowMs += DAY;
    await tablet.kit.bumpTally('x.one', 'me');
    phone.setOnline(true);
    tablet.setOnline(true);
    expect(tablet.kit.readTally('x.one', 'me')).toMatchObject({ total: 2, daysTakenPart: 2 });
  });
});

describe('the line fits the day it is about', () => {
  it('does not say "today" the morning after', async () => {
    const [a, b] = [await boot(server, 'a'), await boot(server, 'b')];
    await a.kit.stampDay('care', 'x');
    await a.kit.pressPaw();
    server.nowMs += 9 * 3_600_000; // 21:00
    a.setOnline(false);
    await b.kit.stampDay('care', 'x');
    await b.kit.pressPaw();
    await b.kit.reconcileNow();
    expect(b.bodies.at(-1)).toBe('Your print found its pair today.');
    server.nowMs += 10 * 3_600_000; // 07:00
    a.kit.check();
    a.setOnline(true);
    await a.kit.reconcileNow();
    expect(a.toasts).toEqual(['A Together Day', 'Paws held']);
    expect(a.bodies[0]).toMatch(/yesterday/i);
    expect(a.bodies.join(' ')).not.toMatch(/today/i);
    expect(a.bodies[1]).toBe('Your print found its pair.');
  });
});

describe('a server that says no', () => {
  it('keeps the hold, does not throw, and sends it again by itself', async () => {
    const a = await boot(server, 'a');
    vi.useFakeTimers();
    try {
      server.refuseCas = 1;
      await a.kit.pressPaw();
      expect(a.kit.pendingHolds()).toHaveLength(1);
      expect(paw()).toBeUndefined();
      await vi.advanceTimersByTimeAsync(25_000);
      expect(a.kit.pendingHolds()).toEqual([]);
      expect(paw()).toMatchObject({ waiting: { by: 'a', day: TODAY } });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('private things stay private', () => {
  it('keeps pace, stamp kinds and own tallies from the partner', async () => {
    const [a, b] = [await boot(server, 'a'), await boot(server, 'b')];
    a.kit.setPace('lots');
    await a.kit.stampDay('quest', 'rpg-main');
    await a.kit.tuckIn();
    await a.kit.tuckIn('ceiling');
    await a.kit.bumpTally('us-walks', 'me', 2);
    await a.kit.bumpTally('us-walks', 'raft');
    await b.kit.bumpTally('us-walks', 'raft', 3);
    expect(server.docs.get('meta-rhythm.pace/a')).toMatchObject({ private: true, data: { pace: 'lots', kinds: { quest: 1 }, health: { days: 1, tucked: 1 } } });
    expect(server.docs.get('meta-rhythm.tally/us-walks.a')).toMatchObject({ private: true, data: { total: 2 } });
    expect(b.kit.currentPace()).toBe('regular');
    expect(b.kit.isTucked('a')).toBe(true);
    expect(b.kit.readTally('us-walks', 'raft')).toMatchObject({ total: 4, daysTakenPart: 1 });
    expect(b.kit.readTally('us-walks', 'raft').last7.at(-1)).toBe('both');
    expect(b.kit.readTally('us-walks', 'me').total).toBe(0);
  });
});
