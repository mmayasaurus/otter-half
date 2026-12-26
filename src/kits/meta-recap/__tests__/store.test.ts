import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FirstSeasonDoc, RaftDayDoc, RecapMeDoc, ReportDoc } from '../types';
import { COLL } from '../config';
import { EMPTY_LIVE, type Live } from '../port';
import { createRecapStore } from '../store';
import { createFakeRaft, noon, type FakeRaftOptions } from '../testing/fake';
import { addDays } from '../logic/dates';
import { ANA, BO } from './fixtures';

const LIVE: Live = { ...EMPTY_LIVE, ready: true, togetherDays: 7, bondLevel: 3 };
const START = '2026-12-01'; // a Tuesday; the first full window ends before Sunday 13 December

function setup(opts: FakeRaftOptions = {}) {
  const raft = createFakeRaft({ createdAt: noon(START), now: noon('2026-12-13'), ...opts });
  const phoneA = raft.phone(ANA);
  const phoneB = raft.phone(BO);
  const a = createRecapStore(phoneA.platform, phoneA.services);
  const b = createRecapStore(phoneB.platform, phoneB.services);
  a.setLive(LIVE);
  b.setLive(LIVE);
  const report = (week: string) => raft.doc<ReportDoc>(COLL.reports, week);
  const me = (id: string) => raft.doc<RecapMeDoc>(COLL.me, id);
  return { raft, phoneA, phoneB, a, b, report, me };
}

let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  errors = vi.spyOn(console, 'error');
});
afterEach(() => {
  expect(errors).not.toHaveBeenCalled(); // every step swallows into console.error; a passing test must have none
  errors.mockRestore();
});

describe('the weekly report', () => {
  it('is composed once when both phones race, with one notice each', async () => {
    const { raft, a, b, report } = setup();
    raft.wake({ id: 'w1', at: noon('2026-12-09') });
    await Promise.all([a.ensureCurrent(), b.ensureCurrent(), a.ensureCurrent()]);
    const doc = report('2026-W50');
    expect(doc).toMatchObject({ status: 'ready', kind: 'full', reportDay: '2026-12-13', from: '2026-12-06', to: '2026-12-12' });
    expect(a.reportView().report).toEqual(b.reportView().report);
    expect([...raft.notices.values()].map((n) => [n.to, n.kind])).toEqual([[ANA, 'report.ready'], [BO, 'report.ready']]);
    expect(raft.stats.get('meta-recap.reports')).toBe(1);
    expect(a.homeReport()).toEqual({ week: '2026-W50' });
  });

  it('does not suggest what is known to be in use, wherever that shows', async () => {
    const { raft, a, report } = setup();
    const features = ['word-foam', 'table-crabs', 'us-lists'].map((id) => ({ id, title: id, game: true, link: `/f/${id}` }));
    a.setLive({ ...LIVE, features, tried: ['table-crabs', 'us-lists'] }); // played, but never a line in the Wake
    raft.wake({ id: 'w', at: noon('2026-12-09'), moduleId: 'other' });
    await a.ensureCurrent();
    expect(report('2026-W50')?.cards?.suggestion.ref).toBe('feature:word-foam');
  });
  it('skips an empty week without a word', async () => {
    const { raft, a, b, report } = setup();
    await a.ensureCurrent();
    await b.ensureCurrent();
    expect(report('2026-W50')).toMatchObject({ status: 'skipped' });
    expect(raft.notices.size).toBe(0);
    expect(a.homeReport()).toBeNull();
    expect(a.reportView('2026-W50').status).toBe('skipped');
    expect(a.readyReports()).toEqual([]);
  });

  it('replaces a skipped week inside 48 hours and freezes it after', async () => {
    const late = setup({ now: noon('2026-12-14') });
    await late.a.ensureCurrent();
    late.raft.wake({ id: 'late', at: noon('2026-12-10') });
    late.raft.advance(12 * 3_600_000);
    await late.b.ensureCurrent();
    expect(late.report('2026-W50')?.status).toBe('ready');

    const frozen = setup();
    await frozen.a.ensureCurrent();
    frozen.raft.wake({ id: 'late', at: noon('2026-12-10') });
    frozen.raft.advanceDays(2);
    await frozen.b.ensureCurrent();
    expect(frozen.report('2026-W50')?.status).toBe('skipped');
  });

  it('does not backfill weeks nobody saw', async () => {
    const { raft, a, report } = setup();
    raft.wake({ id: 'w1', at: noon('2026-12-09') });
    raft.wake({ id: 'w3', at: noon('2026-12-23') });
    raft.advanceDays(14);
    await a.ensureCurrent();
    expect(report('2026-W50')).toBeUndefined();
    expect(report('2026-W52')?.status).toBe('ready');
  });

  it('leaves a document from a newer version alone', async () => {
    const { raft, phoneA, a, report } = setup();
    raft.wake({ id: 'w1', at: noon('2026-12-09') });
    await phoneA.platform.put(COLL.reports, '2026-W50', { v: 9, week: '2026-W50', reportDay: '2026-12-13', status: 'skipped' }, 0);
    await a.ensureCurrent();
    expect(report('2026-W50')).toMatchObject({ v: 9 });
    expect(a.reportView('2026-W50').status).toBe('none');
  });

  it('honours the weekly switch and a new weekday', async () => {
    const { raft, a, b, report } = setup();
    raft.wake({ id: 'w1', at: noon('2026-12-09') });
    await a.setSettings({ weekly: false });
    await b.ensureCurrent();
    expect(report('2026-W50')).toBeUndefined();
    await b.setSettings({ weekly: true, dow: 6 });
    expect(a.settings()).toEqual({ dow: 6, weekly: true });
    await a.ensureCurrent();
    expect(report('2026-W50')?.reportDay).toBe('2026-12-12');
    await expect(a.setSettings({ dow: 7 })).rejects.toThrow(RangeError);
  });

  it('shows a provisional report at sea, and lets the stored one win', async () => {
    const { raft, phoneA, phoneB, a, b, report } = setup();
    raft.wake({ id: 'w1', at: noon('2026-12-09') });
    phoneA.setOnline(false);
    await a.ensureCurrent();
    expect(a.reportView().status).toBe('provisional');
    expect(report('2026-W50')).toBeUndefined();
    await a.react('2026-W50', 'heart');
    await a.keep('2026-W50');
    expect(a.reportView().kept).toBe(true);
    expect(raft.cards.size).toBe(0);

    raft.wake({ id: 'w2', at: noon('2026-12-10'), weight: 3, line: 'We found a cave' });
    await b.ensureCurrent();
    phoneA.setOnline(true);
    await a.ensureCurrent();
    expect(a.reportView()).toMatchObject({ status: 'ready', kept: true });
    expect(a.reportView().report?.moment.line).toBe('We found a cave');
    expect(raft.cards.get('recap.week.2026-W50')?.lines[0]).toBe('We found a cave');
    expect(raft.toasts).toEqual([{ to: ANA, title: 'Kept in the Logbook' }]);
    expect(phoneA.platform.getPref('recap.pendingKeep', 'x')).toBeNull();
    expect(phoneB.platform.online()).toBe(true);
  });
});

describe('keeping, reacting, opening', () => {
  async function ready() {
    const all = setup();
    all.raft.wake({ id: 'w1', at: noon('2026-12-09'), actorIds: [ANA, BO] });
    await all.a.ensureCurrent();
    return all;
  }
  it('makes one keepsake, one feed line and one count from two keeps', async () => {
    const { raft, a, b, report } = await ready();
    await a.react('2026-W50', 'heart');
    await b.react('2026-W50', 'hug');
    await a.keep('2026-W50');
    await b.keep('2026-W50');
    await b.react('2026-W50', 'wow'); // after keeping: the page follows
    expect(raft.cards.size).toBe(1);
    expect(raft.cards.get('recap.week.2026-W50')).toMatchObject({ data: { reactions: { [ANA]: 'heart', [BO]: 'wow' } } });
    expect([...raft.posts.values()].filter((x) => x.kind === 'recap.kept')).toHaveLength(1);
    expect(raft.stats.get('meta-recap.kept')).toBe(1);
    expect(b.reportView().kept).toBe(true);
    expect(report('2026-W50')?.kept?.cardId).toBe('recap.week.2026-W50');
    expect(JSON.stringify(report('2026-W50')?.kept)).not.toMatch(/m-ana|m-bo/);
  });
  it('counts once when both keep at the same moment, or twice in a row', async () => {
    const { raft, a, b } = await ready();
    await Promise.all([a.keep('2026-W50'), b.keep('2026-W50'), a.keep('2026-W50')]);
    await b.keep('2026-W50');
    expect(raft.stats.get('meta-recap.kept')).toBe(1);
    expect(raft.cards.size).toBe(1);
  });
  it('counts a keep at sea once there is signal, and only once', async () => {
    const { raft, phoneA, phoneB, a, b, report } = await ready();
    phoneA.setOnline(false);
    phoneB.setOnline(false);
    await a.keep('2026-W50');
    await b.keep('2026-W50');
    expect(a.reportView().kept).toBe(true);
    expect(raft.stats.get('meta-recap.kept')).toBeUndefined();
    phoneA.setOnline(true);
    phoneB.setOnline(true);
    await Promise.all([a.ensureCurrent(), b.ensureCurrent()]);
    expect(raft.stats.get('meta-recap.kept')).toBe(1);
    expect(report('2026-W50')?.kept?.cardId).toBe('recap.week.2026-W50');
  });
  it('opens the page itself, and brings one back that was put away', async () => {
    const { raft, a } = await ready();
    expect(a.openPage(undefined)).toBe('/logbook');
    await a.keep('2026-W50');
    const { cardId } = a.reportView();
    raft.tucked.add(cardId!);
    expect(a.openPage(cardId)).toBe('/logbook/cards/recap.week.2026-W50');
    expect(raft.tucked.size).toBe(0);
  });
  it('takes a reaction back', async () => {
    const { a, b } = await ready();
    await a.react('2026-W50', 'heart');
    await a.react('2026-W50', null);
    expect(b.reportView().reactions).toEqual({});
  });
  it('opens for me alone', async () => {
    const { raft, a, b } = await ready();
    await a.markOpened('report:2026-W50');
    expect(a.homeReport()).toBeNull();
    expect(b.homeReport()).toEqual({ week: '2026-W50' });
    expect(raft.notices.get(`${ANA}|report:2026-W50`)?.resolved).toBe(true);
    expect(raft.notices.get(`${BO}|report:2026-W50`)?.resolved).toBe(false);
  });
  it('tucks a tile away privately, and lets it go after six days', async () => {
    const { raft, a, b } = await ready();
    await a.tuckAway('report:2026-W50');
    expect(a.homeReport()).toBeNull();
    expect(b.homeReport()).not.toBeNull();
    raft.advanceDays(7);
    expect(b.homeReport()).toBeNull();
  });
});

describe('Raft Day', () => {
  const RD: Live = {
    ...LIVE, pairedDay: START, raftDay: { n: 1, date: '2027-01-01', question: { id: 'q7', text: 'What did the tide bring us?' } },
  };
  function onRaftDay() {
    const all = setup({ now: noon('2027-01-01') });
    [all.a, all.b].forEach((s) => s.setLive(RD));
    return { ...all, stored: () => all.raft.doc<RaftDayDoc>(COLL.raftdays, '2027-01') };
  }
  it('gives one card and one keepsake in any interleaving, and leaves gift, line and notice to the Almanac', async () => {
    const { raft, a, b, stored } = onRaftDay();
    raft.wake({ id: 'g', at: noon('2026-12-20'), moduleId: 'table-crabs' });
    await Promise.all([a.ensureCurrent(), b.ensureCurrent()]);
    raft.advanceDays(1);
    await Promise.all([b.ensureCurrent(), a.ensureCurrent()]);
    expect(stored()).toMatchObject({ n: 1, day: '2027-01-01', questionId: 'q7', effects: true, cardId: 'recap.raft-day.2027-01' });
    expect([...raft.cards.keys()]).toEqual(['recap.raft-day.2027-01']);
    expect([...raft.grants.keys()].join()).not.toContain('raft-day');
    expect([...raft.posts.values(), ...raft.notices.values()].map((x) => x.kind).join()).not.toContain('raft');
    expect(raft.stats.get('meta-recap.raftdays')).toBe(1);
    expect(a.homeRaftDay()).toEqual({ month: '2027-01' });
    raft.advanceDays(3);
    expect(a.homeRaftDay()).toBeNull();
  });
  it('finishes what a phone left half done', async () => {
    const { raft, phoneA, a, b, stored } = onRaftDay();
    phoneA.services.saveCard = () => Promise.reject(new Error('the phone went under'));
    errors.mockImplementation(() => {});
    await a.ensureCurrent();
    expect(errors).toHaveBeenCalledTimes(1);
    errors.mockClear();
    expect(stored()?.effects).toBeUndefined();
    await b.ensureCurrent();
    expect(raft.cards.size).toBe(0); // the other phone may still be at it
    raft.advance(3 * 60_000);
    await b.ensureCurrent();
    expect(stored()?.effects).toBe(true);
    expect(raft.cards.size).toBe(1);
  });
  it('does nothing without a Raft Day, and waits for signal with one', async () => {
    const { raft, phoneA, a, stored } = onRaftDay();
    a.setLive(LIVE);
    await a.ensureCurrent();
    expect(stored()).toBeUndefined();
    phoneA.setOnline(false);
    a.setLive(RD);
    await a.ensureCurrent();
    expect(a.raftDayView().status).toBe('none');
    phoneA.setOnline(true);
    await a.ensureCurrent();
    expect(stored()?.n).toBe(1);
    expect(raft.cards.size).toBe(1);
  });
  it('carries on without a kept question when that source fails', async () => {
    const { a, stored } = onRaftDay();
    a.setLive({ ...RD, favouriteQuestion: () => Promise.reject(new Error('no')) });
    errors.mockImplementation(() => {});
    await a.ensureCurrent();
    expect(errors).toHaveBeenCalledTimes(1);
    errors.mockClear();
    expect(stored()?.card.rows.map((r) => r.key)).toEqual(['together']);
  });
});

describe('First Season Together', () => {
  it('is made once, when the unlock opens', async () => {
    const { raft, a, b } = setup({ now: noon('2027-03-02') });
    await a.ensureCurrent();
    expect(raft.docs.has(`${COLL.specials}/first-season`)).toBe(false);
    a.setLive({ ...LIVE, firstSeasonOpen: true });
    b.setLive({ ...LIVE, firstSeasonOpen: true });
    await Promise.all([a.ensureCurrent(), b.ensureCurrent()]);
    expect(raft.doc<FirstSeasonDoc>(COLL.specials, 'first-season')).toMatchObject({ effects: true, cardId: 'recap.first-season.first-season' });
    expect([...raft.grants.keys()].filter((k) => k.includes('first-season'))).toHaveLength(1);
    expect([...raft.notices.values()].filter((n) => n.kind === 'recap.first-season')).toHaveLength(2);
    expect(b.homeFirstSeason()).not.toBeNull();
    raft.advanceDays(4);
    expect(b.homeFirstSeason()).toBeNull();
  });
});

describe('while you were ashore', () => {
  const FIRST = noon('2026-12-02');
  async function returnAfter(days: number) {
    const all = setup({ now: FIRST });
    await all.a.ensureCurrent();
    all.raft.advanceDays(days);
    const before = new Map([...all.raft.docs].filter(([, d]) => d.owner === null));
    await all.a.ensureCurrent();
    return { ...all, before };
  }
  it('says nothing after two days', async () => {
    const { a } = await returnAfter(2);
    expect(a.ashoreView()).toBeNull();
  });
  it('is the same welcome after 3 days and after 40', async () => {
    const [short, long] = [await returnAfter(3), await returnAfter(40)];
    for (const { a } of [short, long]) {
      expect(a.ashoreView()?.cards.map((c) => c.slot)).toEqual(['moment', 'waiting', 'new']);
      expect(a.ashoreView()?.gift).toBe('offered');
      const words = a.ashoreView()!.cards.map((c) => `${c.title} ${c.line}`).join(' ');
      expect(words).not.toMatch(/\b(3|40|three|forty)\b/);
    }
    const [x, y] = [await short.a.openGift(), await long.a.openGift()];
    expect([x?.shells, y?.shells]).toEqual([15, 15]);
  });
  it('points at the report that came in with me', async () => {
    const all = setup({ now: noon('2026-12-08') });
    await all.a.ensureCurrent();
    all.raft.wake({ id: 'w', at: noon('2026-12-09'), actorIds: [BO] });
    all.raft.advanceDays(5); // Sunday 13 December: a report is due, and nobody has composed it yet
    await all.a.ensureCurrent();
    expect(all.a.ashoreView()?.cards[1]).toMatchObject({ key: 'ashore.report', link: '/report/2026-W50' });
  });
  it('is private: my partner receives nothing about it', async () => {
    const { raft, b, phoneB, me } = await returnAfter(5);
    expect(me(ANA)?.ashore?.gift).toBe('offered');
    expect(phoneB.platform.get(COLL.me, ANA)).toBeUndefined();
    expect(b.ashoreView()).toBeNull();
    expect(raft.docs.get(`${COLL.me}/${ANA}`)?.owner).toBe(ANA);
    expect(raft.notices.size + raft.posts.size).toBe(0);
  });
  it('offers one gift in fourteen days and hands it over on closing', async () => {
    const { raft, a, me } = await returnAfter(5);
    expect(await a.closeAshore()).toMatchObject({ shells: 15, duplicate: false });
    expect(a.ashoreView()).toBeNull();
    expect(me(ANA)).toMatchObject({ lastGiftDay: '2026-12-07', ashore: { gift: 'opened', closed: true } });
    raft.advanceDays(4);
    await a.ensureCurrent();
    expect(a.ashoreView()?.gift).toBe('none');
    expect(await a.openGift()).toBeNull();
    raft.advanceDays(10);
    await a.ensureCurrent();
    expect(a.ashoreView()?.gift).toBe('offered');
    expect(raft.grants.size).toBe(1 + [...raft.grants.values()].filter((g) => g.key !== 'milestone.welcome-back').length);
  });
  it('hands an unopened gift over quietly on the next visit', async () => {
    const { raft, a, me } = await returnAfter(5);
    raft.advanceDays(1);
    await a.ensureCurrent();
    expect(raft.grants.get(`milestone.welcome-back|welcome:${ANA}:2026-12-07`)?.quiet).toBe(true);
    expect(me(ANA)?.lastGiftDay).toBe('2026-12-07');
    expect(a.ashoreView()).toBeNull();
  });
  it('can be switched off, and mentions the Bond only when it rose', async () => {
    const off = setup({ now: FIRST });
    await off.a.ensureCurrent();
    await off.a.setWelcomeBack(false);
    off.raft.advanceDays(6);
    await off.a.ensureCurrent();
    expect(off.a.welcomeBack()).toBe(false);
    expect(off.b.welcomeBack()).toBe(true);
    expect(off.a.ashoreView()).toBeNull();

    const up = setup({ now: FIRST });
    await up.a.ensureCurrent();
    up.raft.advanceDays(4);
    up.a.setLive({ ...LIVE, bondLevel: 5 });
    await up.a.ensureCurrent();
    expect(up.a.ashoreView()?.cards[2]).toMatchObject({ key: 'ashore.new.bond', line: 'The Raft is at Bond level 5 now.' });
  });
  it('follows my own day, not the anchor', async () => {
    const all = setup({ now: noon('2026-12-02'), members: [{ id: ANA, name: 'Ana' }, { id: BO, name: 'Bo', zoneHours: 12 }] });
    await all.b.ensureCurrent();
    expect(all.me(BO)?.lastOpenDay).toBe('2026-12-02');
    all.raft.advance(5 * 3_600_000);
    await all.b.ensureCurrent();
    expect(all.me(BO)?.lastOpenDay).toBe('2026-12-03');
  });
  it('forgets private marks after 400 days', async () => {
    const { raft, a, me } = setup();
    await a.markOpened('report:2026-W50');
    await a.markOpened('first-season');
    await a.markChips('raft-day:2026-12');
    raft.advanceDays(500);
    await a.ensureCurrent();
    expect(me(ANA)?.opened).toEqual({ 'first-season': 1 });
    expect(me(ANA)?.chips).toEqual({});
    expect(addDays('2026-12-13', 500)).toBe(me(ANA)?.lastOpenDay);
  });
});
