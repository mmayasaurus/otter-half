import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Member } from '@/core/sdk';
import { addDays } from '../calendar/dates';
import {
  addYourDay, answerRaftDay, confirmSeasons, raftAnswers, removeYourDay, savePrep, saveSettings, switchPath, updateYourDay,
} from '../actions';
import { type Core, createCore, resolveHemisphere } from '../core';
import { memoryServer, type MemoryPhone, type MemoryServer } from '../dev/memory';
import { COLL, stepsColl } from '../docs';
import { pathView, prepPrompts, raftDayInfo } from '../hooks';
import * as claims from '../paths/claims';
import { catalogStatusFor } from '../paths/tidegifts';
import { createRunner, type Runner } from '../runner';
import type { AlmanacPorts, ChartDayIn, FeedPost, NoticeInput } from '../types';

const { repairClaims } = claims;
/** Payments run behind the claim: let them land before looking at the purse. */
const paid = async <T,>(work: Promise<T>): Promise<T> => {
  const result = await work;
  await new Promise((r) => setTimeout(r, 0));
  return result;
};
const claimStep = (...a: Parameters<typeof claims.claimStep>) => paid(claims.claimStep(...a));
const claimAll = (...a: Parameters<typeof claims.claimAll>) => paid(claims.claimAll(...a));
const claimTide = (...a: Parameters<typeof claims.claimTide>) => paid(claims.claimTide(...a));

const T0 = Date.UTC(2027, 0, 4, 12);
const otter = { fur: '#8b5e3c', belly: '#e8d3b0' };
const A: Member = { id: 'ma', name: 'Ada', color: '#f07', otter, joinedAt: Date.UTC(2026, 11, 5, 12) };
const B: Member = { id: 'mb', name: 'Bo', color: '#07f', otter, joinedAt: Date.UTC(2026, 11, 6, 12) };
const SHELLS: Record<string, [number, number]> = {
  'milestone.both.shells-10': [20, 0], 'milestone.both.shells-20': [40, 0], 'milestone.both.shells-30': [60, 0],
  'milestone.both.shells-50': [100, 0], 'milestone.purse.pearls-1': [0, 1], 'milestone.purse.pearls-2': [0, 2],
  'milestone.purse.pearls-3': [0, 3], 'milestone.raft-day': [0, 3],
};

/** What both phones share outside the documents: the day, the chart, and the purse. */
interface World {
  server: MemoryServer; day: string; ms: number; chart: ChartDayIn[]; openedAt: number | null;
  paid: Map<string, string>; purse: { shells: number; pearls: number }; grantFails: boolean; grantPending: boolean; grantGate?: Promise<void>; onGrant?: () => void;
  notices: NoticeInput[]; feed: FeedPost[]; stats: Record<string, number>; ashore: boolean; cards: string[]; cardFails: boolean; resolved: string[];
  /** Notices and what clears them, in order: what each member still finds waiting. */
  waiting: Map<string, NoticeInput>; resolveFails: boolean;
}
interface Phone { core: Core; data: MemoryPhone; run: Runner['run'] }

let w: World;
const other = (id: string) => (id === 'ma' ? 'mb' : 'ma');
/** Kinds one member's inbox still shows, the ones that ask for something first. */
const inbox = (id: string) => [...w.waiting].filter(([k]) => k.startsWith(`${id} raftday.`)).map(([, n]) => `${n.kind}${n.actionable ? '!' : ''}`);
function phone(id: string): Phone {
  const data = w.server.phone(id);
  const p: AlmanacPorts = {
    now: () => w.ms, localDay: (_m, at) => (at === undefined ? w.day : new Date(at).toISOString().slice(0, 10)),
    chart: () => w.chart, unlock: () => ({ open: w.openedAt !== null, openedAt: w.openedAt ?? undefined, rule: { level: 9, day: 18 } }),
    async grant({ key, sourceId }) {
      w.onGrant?.();
      await w.grantGate;
      if (w.grantFails) throw new Error('killed');
      if (w.grantPending) return { pending: true };
      const at = `${key}|${sourceId}`;
      if (w.paid.has(at)) return { duplicate: true };
      if (!SHELLS[key]) throw new Error(`no such key ${key}`);
      w.paid.set(at, id);
      w.purse.shells += SHELLS[key][0];
      w.purse.pearls += SHELLS[key][1];
      return { shells: 1 };
    },
    preview: () => ({ shells: 0, pearls: 0, bondXp: 0 }),
    async notify(n) {
      w.notices.push(n);
      const to = n.to === 'both' ? ['ma', 'mb'] : [n.to === 'partner' ? other(id) : n.to];
      for (const m of to) w.waiting.set(`${m} ${n.tag}`, n);
    },
    hold: (kind) => w.ashore && kind.startsWith('season.'),
    post: async (f) => void w.feed.push(f),
    async resolve(tag, whose = 'me') {
      if (w.resolveFails) throw new Error('no line');
      w.resolved.push(`${tag} ${whose}`);
      for (const m of whose === 'both' ? ['ma', 'mb'] : [id]) w.waiting.delete(`${m} ${tag}`);
    },
    bump: (s, by = 1) => void (w.stats[s] = (w.stats[s] ?? 0) + by),
    async saveCard(c) {
      if (w.cardFails) throw new Error('no room');
      w.cards.push(c.id);
    },
  };
  const core = createCore(data, () => p);
  return { core, data, run: createRunner(core).run };
}
const stamp = (day: string, stamps: 0 | 1 | 2, held = false) => {
  w.chart = [...w.chart.filter((d) => d.day !== day), { day, stamps, held }];
};
const goTo = (day: string) => {
  w.day = day;
  w.ms = Date.parse(`${day}T12:00:00Z`);
  w.server.setNow(w.ms);
};
const both = async (...ps: Phone[]) => {
  for (let i = 0; i < 2; i++) await Promise.all(ps.map((p) => p.run()));
};
const view = (p: Phone) => pathView(p.core, p.core.snap());

let a: Phone;
let b: Phone;
beforeEach(() => {
  w = {
    server: memoryServer({ members: [A, B], createdAt: A.joinedAt, now: T0 }), day: '2027-01-04', ms: T0, chart: [], openedAt: T0,
    paid: new Map(), purse: { shells: 0, pearls: 0 }, grantFails: false, grantPending: false, notices: [], feed: [], stats: {}, ashore: false, cards: [], cardFails: false, resolved: [], waiting: new Map(), resolveFails: false,
  };
  a = phone('ma');
  b = phone('mb');
});

describe('two phones walk a path', () => {
  it('follows the acceptance scenario', async () => {
    await both(a, b);
    await confirmSeasons(a.core, { hemisphere: 'north', names: 'nature' });
    expect(b.core.snap().settings).toMatchObject({ confirmed: true, hemisphere: 'north' });
    expect(view(b)).toMatchObject({ steps: 0, open: true, explicit: false });
    expect(view(b).active.id).toBe('frostglass');

    stamp('2027-01-04', 1);
    await both(a, b);
    expect([view(a).steps, view(b).steps, view(a).stepsToday]).toEqual([1, 1, 1]);
    stamp('2027-01-04', 2, true);
    await both(a, b);
    await both(a, b);
    expect([view(a).steps, view(b).steps, view(b).stepsToday]).toEqual([3, 3, 3]);

    goTo('2027-01-05');
    stamp('2027-01-05', 2, true);
    await both(a, b);
    expect(view(b).claimable).toEqual([1, 2, 3, 4, 5, 6]);
    const results = await claimAll(a.core, 'frostglass');
    expect(results.every((r) => r.ok && r.by === 'me')).toBe(true);
    expect(view(b).claimable).toEqual([]);
    expect(w.purse.shells).toBe(100);
    expect(b.core.snap().earned.map((e) => e.itemRef)).toEqual(['season.frostglass.frost-fern-pane']);
    expect(a.core.snap().earned).toEqual(b.core.snap().earned);
    expect(w.resolved).toContain('path.frostglass both');

    await switchPath(b.core, 'greenwater');
    goTo('2027-01-06');
    stamp('2027-01-06', 1);
    await both(a, b);
    expect(view(a).active.id).toBe('greenwater');
    expect([view(a).steps, view(a).progress.frostglass.steps, view(a).explicit]).toEqual([1, 6, true]);
  });

  it('pays once when both open the same gift at the same moment', async () => {
    stamp('2027-01-04', 1);
    await both(a, b);
    const r = await Promise.all([claimStep(a.core, 'frostglass', 1), claimStep(b.core, 'frostglass', 1)]);
    expect(r.map((x) => x.ok && x.by).sort()).toEqual(['me', 'partner']);
    expect(w.purse.shells).toBe(20);
    expect(Object.keys(w.server.dump(COLL.claims))).toEqual(['path.frostglass.1']);
    expect(w.stats['meta-seasons.gifts']).toBe(1);
  });

  it('refuses a gift that is not reached, while locked, and offline', async () => {
    stamp('2027-01-04', 1);
    w.openedAt = null;
    await both(a, b);
    expect(view(a).open).toBe(false);
    expect(view(a).steps).toBe(0);
    expect(await claimStep(a.core, 'frostglass', 1)).toEqual({ ok: false, step: 1, reason: 'locked' });
    w.openedAt = T0;
    a.core.touch();
    await both(a, b);
    expect(await claimStep(a.core, 'frostglass', 2)).toMatchObject({ ok: false, reason: 'not-reached' });
    expect(await claimStep(a.core, 'nowhere', 1)).toMatchObject({ ok: false, reason: 'not-reached' });
    a.data.setOnline(false);
    expect(await claimStep(a.core, 'frostglass', 1)).toMatchObject({ ok: false, reason: 'offline' });
    expect(view(a).claimable).toEqual([1]);
    a.data.setOnline(true);
    expect(await claimStep(a.core, 'frostglass', 1)).toMatchObject({ ok: true, by: 'me' });
  });

  it('merges steps earned offline without doubling them', async () => {
    await both(a, b);
    a.data.setOnline(false);
    stamp('2027-01-04', 1);
    await both(a, b);
    expect(view(a).steps).toBe(1);
    a.data.setOnline(true);
    expect([view(a).steps, view(b).steps]).toEqual([1, 1]);
  });

  it('repairs a claim whose phone went away before the payment', async () => {
    stamp('2027-01-04', 1);
    await both(a, b);
    w.grantFails = true;
    expect(await claimStep(a.core, 'frostglass', 1)).toMatchObject({ ok: true, by: 'me' });
    expect(w.purse.shells).toBe(0);
    w.grantFails = false;
    expect(await repairClaims(b.core)).toBe(0); // the partner waits a minute
    w.ms += 61_000;
    expect(await repairClaims(b.core)).toBe(1);
    expect(await repairClaims(a.core)).toBe(0);
    expect(w.purse.shells).toBe(20);
  });

  it('repairs the other claims when one of them cannot be paid', async () => {
    stamp('2027-01-04', 2);
    await both(a, b);
    w.grantFails = true;
    await claimStep(a.core, 'frostglass', 1);
    await claimStep(a.core, 'frostglass', 2);
    w.grantFails = false;
    await a.data.merge(COLL.claims, 'path.frostglass.1', { key: 'milestone.unknown' });
    await expect(repairClaims(a.core)).rejects.toThrow('no such key');
    expect(a.core.snap().claims.get('path.frostglass.2')?.settled).toBe(true);
    expect(w.purse.shells).toBe(20);
  });

  it('asks for the keepsake again when it could not be saved', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    for (let i = 0; i < 28; i++) await a.data.set(stepsColl('sunwake'), `old.${i}`, { day: '2026-01-01', slot: 's1', at: 1 });
    w.cardFails = true;
    await a.run();
    expect(w.feed.some((f) => f.kind === 'path.finished')).toBe(false);
    w.cardFails = false;
    await a.run();
    await a.run();
    expect(w.cards).toEqual(['sunwake']);
    expect(w.feed.filter((f) => f.kind === 'path.finished')).toHaveLength(1);
    warn.mockRestore();
  });

  it('opens everything without waiting for a slow payment', async () => {
    stamp('2027-01-04', 2, true);
    await both(a, b);
    let pay = () => {};
    w.grantGate = new Promise<void>((r) => { pay = r; });
    const results = await claimAll(a.core, 'frostglass');
    expect(results.map((r) => r.ok)).toEqual([true, true, true]);
    expect(view(b).claimable).toEqual([]);
    expect(w.purse.shells).toBe(0);
    pay();
    await new Promise((r) => setTimeout(r, 0));
    expect(w.purse.shells).toBe(60);
    expect([...a.core.snap().claims.values()].every((c) => c.settled)).toBe(true);
  });

  it('claims every gift before it asks for the first payment', async () => {
    stamp('2027-01-04', 2, true);
    await both(a, b);
    const claimed: number[] = [];
    w.onGrant = () => claimed.push(b.core.snap().claims.size);
    // the live runner looks at every change, as in the app
    const stop = a.core.subscribe(() => void repairClaims(a.core));
    await claimAll(a.core, 'frostglass');
    stop();
    expect(claimed).toEqual([3, 3, 3]);
    expect(w.purse.shells).toBe(60);
  });

  it('keeps a claim unsettled while the grant is only queued', async () => {
    stamp('2027-01-04', 1);
    await both(a, b);
    w.grantPending = true;
    await claimStep(a.core, 'frostglass', 1);
    expect(a.core.snap().claims.get('path.frostglass.1')?.settled).toBe(false);
    w.grantPending = false;
    expect(await repairClaims(a.core)).toBe(1);
    expect(a.core.snap().claims.get('path.frostglass.1')?.settled).toBe(true);
  });

  it('finishes a path, says so once, keeps a card and moves on', async () => {
    for (let i = 0; i < 10; i++) {
      const day = addDays('2027-01-04', i);
      goTo(day);
      stamp(day, 2, true);
      await both(a, b);
    }
    expect(view(a).progress.frostglass).toMatchObject({ steps: 28, state: 'finished' });
    expect(view(b).active.id).toBe('greenwater');
    expect(view(b).steps).toBe(2);
    await expect(switchPath(a.core, 'frostglass')).rejects.toThrow();
    await expect(switchPath(a.core, 'made-up')).rejects.toThrow();
    expect(new Set(w.cards)).toEqual(new Set(['frostglass']));
    const lines = new Set(w.feed.filter((f) => f.kind.startsWith('path.')).map((f) => f.line));
    expect(lines).toEqual(new Set(['We reached the Aurora Skylight on the Frostglass Path.', 'We walked the whole Frostglass Path.']));
    // each moment carries one dedupe key, whichever phones posted it
    expect(new Set(w.feed.filter((f) => f.kind === 'path.finished').map((f) => f.dedupeKey)).size).toBe(1);
    const count = w.feed.length + w.notices.length;
    await both(a, b);
    expect(w.feed.length + w.notices.length).toBe(count);
  });

  it('writes no steps once all four are walked', async () => {
    for (const p of ['greenwater', 'sunwake', 'emberleaf', 'frostglass']) {
      for (let i = 0; i < 28; i++) await a.data.set(stepsColl(p), `old.${i}`, { day: '2026-01-01', slot: 's1', at: p === 'sunwake' ? 9 : 1 });
    }
    stamp('2027-01-04', 2, true);
    await both(a, b);
    expect(view(a)).toMatchObject({ allWalked: true, steps: 28 });
    expect(view(a).active.id).toBe('sunwake'); // the last one to reach its end
    expect(Object.keys(w.server.dump(stepsColl('frostglass')))).toHaveLength(28);
  });
});

describe('small tides', () => {
  it('washes up only with a stamp inside the window, and waits', async () => {
    goTo('2027-01-08');
    await both(a, b);
    expect(a.core.snap().tideGifts).toEqual([]);
    expect(w.notices.map((n) => n.title)).toContain('First Slides are here this weekend');
    stamp('2027-01-08', 1);
    await both(a, b);
    expect(b.core.snap().tideGifts).toHaveLength(1);
    expect(new Set(w.notices.filter((n) => n.kind === 'tide.washed').map((n) => n.tag))).toEqual(new Set(['tide.first-slides.2027']));
    goTo('2027-05-02');
    await both(a, b);
    expect(await claimTide(b.core, b.core.snap().tideGifts[0])).toBe('me');
    expect(a.core.snap().earned.map((e) => e.itemRef)).toEqual(['tide.first-slides.ramp']);
    expect(a.core.snap().claims.get('tide.first-slides')).toMatchObject({ settled: true, itemRef: 'tide.first-slides.ramp' });
    expect(w.purse).toEqual({ shells: 0, pearls: 0 });
    // the next year brings shells instead
    goTo('2028-01-08');
    stamp('2028-01-08', 2);
    await both(a, b);
    expect(await claimTide(a.core, a.core.snap().tideGifts[0])).toBe('me');
    expect(w.purse.shells).toBe(60);
    expect(b.core.snap().tideGifts).toEqual([]);
  });
});

describe('Raft Day', () => {
  it('stores the pairing day once and pays three Pearls when both answers are in', async () => {
    await both(a, b);
    expect(b.core.snap().settings.pairedDay).toBe('2026-12-06');
    goTo('2027-01-06');
    await both(a, b);
    expect(raftDayInfo(a.core, a.core.snap(), 1)).toMatchObject({ n: 1, isToday: true, state: 'open', date: '2027-01-06' });
    expect(raftDayInfo(a.core, a.core.snap(), 2)).toBeNull();
    await answerRaftDay(a.core, 1, '  The dock at dusk  ');
    expect(raftDayInfo(b.core, b.core.snap(), 1)).toMatchObject({ state: 'theirs-in', theirs: 'sealed', mine: null });
    expect(raftDayInfo(a.core, a.core.snap(), 1)).toMatchObject({ state: 'mine-in', mine: 'The dock at dusk' });
    await answerRaftDay(a.core, 1, 'The dock at dawn');
    expect(w.notices.filter((n) => n.kind === 'raftday.answer')).toHaveLength(1);
    expect(w.notices.find((n) => n.kind === 'raftday.answer')?.title).toBe('Ada left a Raft Day answer for you');
    await answerRaftDay(b.core, 1, 'Soup');
    for (const p of [a, b]) expect(raftAnswers(p.core, 1).revealed).toBe(true);
    expect(raftAnswers(b.core, 1).theirs).toEqual({ text: 'The dock at dawn' });
    await both(a, b);
    expect(w.purse.pearls).toBe(3);
    expect([...w.paid.keys()]).toEqual(['milestone.raft-day|2027-01']);
    expect(raftDayInfo(a.core, a.core.snap(), 1)?.pearlsPaid).toBe(true);
    await expect(answerRaftDay(a.core, 1, 'Later')).rejects.toThrow();
    await expect(answerRaftDay(a.core, 2, 'Early')).rejects.toThrow();
    expect(w.notices.filter((n) => n.kind === 'raftday.reveal')).toHaveLength(1);
  });

  it('leaves nothing waiting when both sealed without knowing of the other', async () => {
    goTo('2027-01-06');
    await both(a, b);
    a.data.setOnline(false);
    b.data.setOnline(false);
    await answerRaftDay(a.core, 1, 'Rain');
    await answerRaftDay(b.core, 1, 'Soup');
    expect([inbox('ma'), inbox('mb')]).toEqual([['raftday.answer!'], ['raftday.answer!']]);
    a.data.setOnline(true);
    await a.run();
    b.data.setOnline(true);
    await both(a, b);
    // the one whose answer arrived first hears that it opened; the other one is looking at it
    expect([...inbox('ma'), ...inbox('mb')]).toEqual(['raftday.reveal']);
    expect(w.purse.pearls).toBe(3);
    const sent = w.notices.length;
    await both(a, b);
    expect(w.notices).toHaveLength(sent);
    expect(w.resolved.filter((r) => r === 'raftday.1 both')).toHaveLength(2);
  });

  it('clears the request on both phones and keeps the news of the reveal', async () => {
    goTo('2027-01-06');
    await both(a, b);
    await answerRaftDay(a.core, 1, 'Rain');
    await answerRaftDay(b.core, 1, 'Soup');
    await both(a, b);
    expect([inbox('ma'), inbox('mb')]).toEqual([['raftday.reveal'], []]);
  });

  it('pays also while notices cannot be cleared, and clears them later', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    goTo('2027-01-06');
    await both(a, b);
    w.resolveFails = true;
    await answerRaftDay(a.core, 1, 'Rain');
    await answerRaftDay(b.core, 1, 'Soup');
    await both(a, b);
    expect(w.purse.pearls).toBe(3);
    expect(inbox('mb')).toEqual(['raftday.answer!']);
    w.resolveFails = false;
    await both(a, b);
    expect(inbox('mb')).toEqual([]);
    warn.mockRestore();
  });

  it('does not exist during solo float', async () => {
    w.server = memoryServer({ members: [A], createdAt: A.joinedAt, now: T0 });
    const solo = phone('ma');
    stamp('2027-01-04', 1);
    await both(solo);
    expect(solo.core.snap().settings.pairedDay).toBeNull();
    expect(view(solo).steps).toBe(1);
    await expect(answerRaftDay(solo.core, 1, 'Hello')).rejects.toThrow();
    w.server.join(B);
    await both(solo);
    expect(solo.core.snap().settings.pairedDay).toBe('2026-12-06');
  });
});

describe('Your Days', () => {
  it('syncs edits, stops at six and prepares in private', async () => {
    await both(a, b);
    const day = await addYourDay(a.core, { label: ' Our anniversary ', month: 1, day: 8, kind: 'anniversary', year: 2022 });
    if ('error' in day) throw new Error(day.error);
    expect(day).toMatchObject({ label: 'Our anniversary', honours: 'both' });
    await updateYourDay(b.core, day.id, { label: 'The big day' });
    expect(a.core.snap().yourDays[0]).toMatchObject({ label: 'The big day', month: 1, year: 2022 });
    await updateYourDay(b.core, day.id, { year: undefined });
    expect(a.core.snap().yourDays[0].year).toBeUndefined();

    const mine = prepPrompts(a.core, a.core.snap());
    const theirs = prepPrompts(b.core, b.core.snap());
    expect([mine.length, theirs.length]).toEqual([1, 1]);
    expect(mine[0].idea).toBe(theirs[0].idea);
    await savePrep(a.core, mine[0].yourDay, { note: 'Picnic' });
    expect(prepPrompts(a.core, a.core.snap())[0].note).toBe('Picnic');
    expect(prepPrompts(b.core, b.core.snap())[0].note).toBe('');
    expect(b.data.list(COLL.prep)).toEqual([]);

    for (let i = 0; i < 5; i++) await addYourDay(a.core, { label: `Day ${i}`, month: 5, day: i + 1, kind: 'custom' });
    expect(await addYourDay(b.core, { label: 'Seventh', month: 5, day: 9, kind: 'custom' })).toEqual({ error: 'full' });
    await removeYourDay(b.core, day.id);
    expect(await addYourDay(b.core, { label: '', month: 5, day: 9, kind: 'custom' })).toEqual({ error: 'invalid' });
    expect(await addYourDay(b.core, { label: 'Sixth', month: 5, day: 9, kind: 'custom' })).toMatchObject({ label: 'Sixth' });
  });

  it('keeps a date whole when both change it at once', async () => {
    const day = await addYourDay(a.core, { label: 'First swim', month: 3, day: 1, kind: 'custom' });
    if ('error' in day) throw new Error(day.error);
    a.data.setOnline(false);
    await updateYourDay(a.core, day.id, { month: 2, label: 'The swim' });
    await updateYourDay(b.core, day.id, { day: 31, kind: 'anniversary' });
    a.data.setOnline(true);
    for (const p of [a, b]) expect(p.core.snap().yourDays[0]).toMatchObject({ month: 2, day: 1, label: 'The swim', kind: 'anniversary' });
    // one that an older version left behind still falls on a real day
    await a.data.merge(COLL.yourdays, day.id, { day: 31 });
    expect(b.core.snap().yourDays[0]).toMatchObject({ month: 2, day: 29 });
  });

  it('gives the honoured partner no sign at all', async () => {
    await both(a, b);
    await addYourDay(b.core, { label: "Ada's birthday", month: 1, day: 10, kind: 'birthday', honours: 'ma' });
    expect(prepPrompts(a.core, a.core.snap())).toEqual([]);
    expect(prepPrompts(b.core, b.core.snap())).toHaveLength(1);
    await both(a, b);
    expect(w.notices.some((n) => n.kind.startsWith('prep'))).toBe(false);
    expect(a.core.snap().now.tags).not.toContain('birthday');
    goTo('2027-01-10');
    await both(a, b);
    expect(prepPrompts(b.core, b.core.snap())).toEqual([]);
    expect(new Set(w.notices.filter((n) => n.kind === 'yours.today').map((n) => n.title))).toEqual(new Set(["Today is Ada's birthday"]));
    // the Wake is read on other days too
    expect(new Set(w.feed.filter((f) => f.kind === 'yours.today').map((f) => f.line))).toEqual(new Set(["It was Ada's birthday."]));
  });
});

describe('the catalog', () => {
  const RAMP = 'tide.first-slides.ramp'; // north: January; south: July
  const status = (p: Phone, day = w.day) => catalogStatusFor(p.core, RAMP, day);
  it.each([['north', 'south', '2027-03-01'], ['south', 'north', '2027-09-01']] as const)('keeps selling after a move from %s to %s', async (from, to, day) => {
    await confirmSeasons(a.core, { hemisphere: from, names: 'nature' });
    goTo(addDays(day, -60));
    await both(a, b);
    expect(status(a)).toBe('gift-only');
    goTo(day);
    expect(status(a)).toBe('catalog');
    await saveSettings(b.core, { hemisphere: to }); // before any runner had its turn
    for (const p of [a, b]) expect(status(p)).toBe('catalog');
    await both(a, b);
    await saveSettings(a.core, { hemisphere: from });
    expect(status(b, addDays(day, 1))).toBe('catalog');
  });
  it('does not open early because of the other hemisphere', async () => {
    await confirmSeasons(a.core, { hemisphere: 'south', names: 'nature' });
    goTo('2027-03-01');
    await both(a, b);
    expect(status(b)).toBe('gift-only');
  });
});

describe('seasons', () => {
  it('agrees on the guess of the member who made the Raft', () => {
    const people = { me: B, partner: A, members: [B, A], createdAt: 1 };
    expect(resolveHemisphere({ guess: { ma: 'south', mb: 'north' } }, people, 'north')).toBe('south');
    expect(resolveHemisphere({ guess: { mb: 'south' } }, people, 'north')).toBe('north');
    expect(resolveHemisphere({ hemisphere: 'north', guess: { ma: 'south' } }, people, 'south')).toBe('north');
  });
  it('flips everything for both and leaves the path alone', async () => {
    stamp('2027-01-04', 2);
    await both(a, b);
    await confirmSeasons(b.core, { hemisphere: 'south', names: 'cove' });
    const s = a.core.snap();
    expect(s.now).toMatchObject({ season: 'summer', seasonName: 'Longlight' });
    expect(s.now.tags).not.toContain('snow');
    expect(s.paths.progress.frostglass.steps).toBe(2);
    expect(a.core.between('2027-01-01', '2027-01-31').some((e) => e.id === 'tide.falling-stars')).toBe(true);
  });
  it('announces a season once, on its first day', async () => {
    goTo('2027-03-01');
    await both(a, b);
    await both(a, b);
    expect(new Set(w.notices.map((n) => n.title))).toEqual(new Set(['Spring reached the Cove']));
    expect(new Set(w.feed.map((f) => f.line))).toEqual(new Set(['Spring arrived at the Cove.']));
    const before = w.notices.length;
    goTo('2027-03-02');
    await both(a, b);
    expect(w.notices).toHaveLength(before);
  });
  it('sends no season notice while one of them is ashore, now or later', async () => {
    w.ashore = true;
    goTo('2027-03-01');
    await both(a, b);
    w.ashore = false;
    await both(a, b);
    expect(w.notices).toEqual([]);
    expect(w.feed.map((f) => f.kind)).toContain('season.turn');
  });
});

describe('the store', () => {
  it('hands out the same values until they change', async () => {
    await both(a, b);
    const before = a.core.snap();
    await a.data.set(COLL.marks, 'something', { at: 1, by: 'ma' });
    const after = a.core.snap();
    expect(after).not.toBe(before);
    for (const k of ['now', 'yourDays', 'earned', 'settings'] as const) expect(after[k]).toBe(before[k]);
    await addYourDay(b.core, { label: 'New', month: 5, day: 9, kind: 'custom' });
    expect(a.core.snap().yourDays).not.toBe(before.yourDays);
  });
});

describe('the runner', () => {
  it('keeps going when one task fails, and says so once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await both(a, b);
    goTo('2027-01-06');
    await answerRaftDay(a.core, 1, 'x');
    await answerRaftDay(b.core, 1, 'y');
    w.grantFails = true;
    stamp('2027-01-06', 1);
    await a.run();
    await a.run();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(view(a).steps).toBe(1);
    warn.mockRestore();
  });
  it('does nothing while signed out', async () => {
    const nobody = phone('stranger');
    await nobody.run();
    expect(nobody.core.snap().ready).toBe(false);
    expect(nobody.core.almanac('2027-01-08').season).toBe('winter');
  });
});
