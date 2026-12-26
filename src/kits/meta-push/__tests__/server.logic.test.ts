import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, NOTIFY_CONFIG } from '@/core/notify';
import type { DigestState as RealDigestState, Notice, NotifyPrefs as RealPrefs, RecipientState as RealState } from '@/core/notify';
import { badgeCount, bottleOf, buildPush, decide, decideDigest, firstFit, fitPayload, nextTrim, prefsOver, toNotice, topicFor, weekOf } from '../server';
import type { DigestState, NotifyPrefs, PushItem, PushNotice, PushPayload, RecipientState } from '../server';
import { utf8 } from '../server/b64';
import { HOUR, NOON, ORIGIN, logic } from './serverWorld';

// The Worker half cannot import meta-notify's types, so the compiler checks here that the twins still agree.
const twins = (a: RealState, b: RealDigestState, c: RealPrefs): [RecipientState, DigestState, NotifyPrefs] => [a, b, c];
void twins;

const note = (over: Partial<PushNotice> = {}): PushNotice => ({
  id: 'n1', from: 'a', to: 'b', cls: 'partner', kind: 'note.new', displayTitle: 'Alex left a note', at: NOON, actionable: true, sealed: false, ...over,
});
const turn = (over: Partial<PushNotice> = {}): PushNotice => note({ cls: 'turn', kind: 'match.turn', displayTitle: 'Your turn', ...over });
const state = (over: Partial<RecipientState> = {}): RecipientState => ({
  present: false, pushAvailable: true, tz: 'Europe/Lisbon', prefs: DEFAULT_PREFS, sentToday: { touch: 0, turn: 0, system: 0 }, lastTurnPushAt: null, ...over,
});
const prefs = (over: Partial<NotifyPrefs>): NotifyPrefs => ({ ...DEFAULT_PREFS, ...over });
const sent = (over: Partial<RecipientState['sentToday']>) => ({ sentToday: { touch: 0, turn: 0, system: 0, ...over } });

describe('decide', () => {
  const at23 = Date.UTC(2026, 11, 23, 23, 0);
  const eight = Date.UTC(2026, 11, 24, 8, 0);
  const cases: [string, PushNotice, RecipientState, number, ReturnType<typeof decide>][] = [
    ['1 a note', note(), state(), NOON, { how: 'push-now', reason: 'ok' }],
    ['2 present', note(), state({ present: true }), NOON, { how: 'toast', reason: 'present' }],
    ['3 no push', note(), state({ pushAvailable: false }), NOON, { how: 'inbox-only', reason: 'no-push' }],
    ['4 my own action', note({ from: 'b' }), state(), NOON, { how: 'inbox-only', reason: 'own-action' }],
    ['5 resolved', note({ resolvedAt: NOON }), state(), NOON, { how: 'inbox-only', reason: 'resolved' }],
    ['6 class off', note(), state({ prefs: prefs({ classes: { partner: false, turn: true, app: false } }) }), NOON, { how: 'inbox-only', reason: 'class-off' }],
    ['7 app news from the other phone', note({ cls: 'app' }), state({ prefs: prefs({ classes: { partner: true, turn: true, app: true } }) }), NOON, { how: 'inbox-only', reason: 'bottle' }],
    ['7b app news is off by default', note({ cls: 'app' }), state(), NOON, { how: 'inbox-only', reason: 'class-off' }],
    ['8 a reaction', note({ kind: 'wake.react' }), state(), NOON, { how: 'inbox-only', reason: 'low-key' }],
    ['9 quiet tide', note(), state({ prefs: prefs({ quietUntil: NOON + HOUR }) }), NOON, { how: 'hold-until', at: NOON + HOUR, reason: 'quiet-tide' }],
    ['10 at 23:00', note(), state(), at23, { how: 'hold-until', at: eight, reason: 'quiet-hours' }],
    ['11a at 07:59', note(), state(), eight - 60_000, { how: 'hold-until', at: eight, reason: 'quiet-hours' }],
    ['11b at 08:00', note(), state(), eight, { how: 'push-now', reason: 'ok' }],
    ['12 quiet hours off', note(), state({ prefs: prefs({ quietHours: { on: false, start: '21:30', end: '08:00' } }) }), at23, { how: 'push-now', reason: 'ok' }],
    ['13a third touch', note({ kind: 'touch.chirp' }), state(sent({ touch: 2 })), NOON, { how: 'inbox-only', reason: 'touch-budget' }],
    ['13b second touch', note({ kind: 'touch.chirp' }), state(sent({ touch: 1 })), NOON, { how: 'push-now', reason: 'ok' }],
    ['14 notes are not touches', note(), state(sent({ touch: 2 })), NOON, { how: 'push-now', reason: 'ok' }],
    ['15 fourth turn', turn(), state(sent({ turn: 3 })), NOON, { how: 'inbox-only', reason: 'turn-budget' }],
    ['16 system total', turn(), state(sent({ system: 4 })), NOON, { how: 'inbox-only', reason: 'system-budget' }],
    ['17 two hours after the last', turn(), state({ lastTurnPushAt: NOON - 2 * HOUR }), NOON, { how: 'hold-until', at: NOON + HOUR, reason: 'bundle' }],
    ['18 three hours after the last', turn(), state({ lastTurnPushAt: NOON - 3 * HOUR }), NOON, { how: 'push-now', reason: 'ok' }],
    ['19 a turn', turn(), state(), NOON, { how: 'push-now', reason: 'ok' }],
    ['20a present beats quiet tide', note(), state({ present: true, prefs: prefs({ quietUntil: NOON + HOUR }) }), NOON, { how: 'toast', reason: 'present' }],
    ['20b quiet tide beats quiet hours', note(), state({ prefs: prefs({ quietUntil: at23 + HOUR }) }), at23, { how: 'hold-until', at: at23 + HOUR, reason: 'quiet-tide' }],
    ['20c class off beats quiet hours', note(), state({ prefs: prefs({ classes: { partner: false, turn: true, app: false } }) }), at23, { how: 'inbox-only', reason: 'class-off' }],
    ['20d own action beats present', note({ from: 'b' }), state({ present: true }), NOON, { how: 'inbox-only', reason: 'own-action' }],
    ['21 the night the clocks jump', note(), state({ tz: 'America/New_York' }), Date.UTC(2027, 2, 14, 6, 30), { how: 'hold-until', at: Date.UTC(2027, 2, 14, 12, 0), reason: 'quiet-hours' }],
  ];
  it.each(cases)('%s', (_name, n, r, now, expected) => expect(decide(logic, n, r, now)).toEqual(expected));
});

describe('decideDigest', () => {
  const d: DigestState = { lastSentDay: '2026-12-22', lastForegroundDay: '2026-12-22', unopenedRun: 1, sentThisWeek: 2, week: '2026-12-21', farewellSent: false };
  const base = {
    pushAvailable: true, present: false, awayUntilMs: null, tuckedIn: false, nowMs: NOON, today: '2026-12-23', week: '2026-12-21', bottleCount: 2,
    prefs: prefs({ classes: { partner: true, turn: true, app: true }, digestTime: '14:00' }), systemSentToday: 0,
  };
  it.each([
    ['no-push', { pushAvailable: false }],
    ['present', { present: true }],
    ['away', { awayUntilMs: NOON + 1 }],
    ['tucked', { tuckedIn: true }],
  ] as const)('%s: nothing is sent and nothing changes', (gate, over) => {
    const out = decideDigest(logic, d, { ...base, ...over });
    expect(out).toEqual({ send: 'none', next: d, gate });
    expect(out.next).toBe(d);
  });
  it('the plan decides the rest', () => {
    expect(decideDigest(logic, d, base)).toMatchObject({ send: 'bottle', gate: 'plan', next: { lastSentDay: '2026-12-23', sentThisWeek: 3 } });
    expect(decideDigest(logic, d, { ...base, awayUntilMs: NOON })).toMatchObject({ send: 'bottle' }); // back since this very moment
    expect(decideDigest(logic, { ...d, lastForegroundDay: '2026-12-15', lastSentDay: '2026-12-21' }, base)).toMatchObject({ send: 'farewell', next: { farewellSent: true } });
    expect(decideDigest(logic, d, { ...base, prefs: { ...base.prefs, quietUntil: NOON + 1 } })).toMatchObject({ send: 'none', gate: 'plan' });
  });
  it('weeks start on Monday', () => {
    expect(['2026-12-20', '2026-12-21', '2026-12-27', '2027-01-01'].map(weekOf)).toEqual(['2026-12-14', '2026-12-21', '2026-12-21', '2026-12-28']);
  });
});

describe('toNotice', () => {
  const item = { v: 1, to: 'b', from: 'a', feature: 'm', kind: 'info', title: 'A note', body: 'Words', link: '/f/m', key: 'k', at: NOON, readAt: null };
  const extra = { v: 1, id: 'x', to: 'b', from: 'a', cls: 'partner', kind: 'note.new', moduleId: 'm', key: 'k', actionable: true, sealed: false, count: 1, at: NOON - 40, firstAt: NOON };
  it('joins the item with its extra', () => {
    expect(toNotice('x', item, extra)).toEqual({ id: 'x', from: 'a', to: 'b', at: NOON, cls: 'partner', kind: 'note.new', moduleId: 'm', displayTitle: 'A note', body: 'Words', actionable: true, sealed: false });
    expect(toNotice('x', item, { ...extra, resolvedAt: 9 })).toMatchObject({ resolvedAt: 9 });
  });
  it('never carries what is inside a sealed bottle', () => {
    const n = toNotice('x', { ...item, title: 'A bottle washed up', body: null }, { ...extra, sealed: true, title: 'A ring', body: 'Guess' })!;
    expect(JSON.stringify(n)).not.toMatch(/ring|Guess/);
    expect(n).toMatchObject({ sealed: true, displayTitle: 'A bottle washed up' });
  });
  it('ignores an extra of an older send, another key or another shape', () => {
    for (const stale of [{ ...extra, at: NOON - 60_000 }, { ...extra, key: 'other' }, { ...extra, cls: 'D' }, { ...extra, v: 2 }, null, 'x']) {
      expect(toNotice('x', item, stale)).toMatchObject({ kind: 'core.info', actionable: false });
    }
  });
  it('an adopted extra only settles its own send', () => {
    const adopted = { v: 1, id: 'x', to: 'b', key: 'k', at: NOON, adopted: true, resolvedAt: 5 };
    expect(toNotice('x', { ...item, kind: 'turn' }, adopted)).toMatchObject({ cls: 'turn', resolvedAt: 5 });
    expect(toNotice('x', { ...item, kind: 'turn', at: NOON + 1 }, adopted)!.resolvedAt).toBeUndefined();
  });
  it('reads items sent straight through the core service', () => {
    const of = (over: object) => toNotice('x', { ...item, ...over }, null);
    expect(of({ kind: 'turn' })).toMatchObject({ cls: 'turn', kind: 'core.turn', actionable: true, sealed: false });
    expect(of({ kind: 'gift' })).toMatchObject({ cls: 'partner', sealed: true, actionable: true });
    expect(of({ kind: 'gift', readAt: 5 })).toMatchObject({ actionable: false, readAt: 5 });
    expect(of({ kind: 'nudge' })).toMatchObject({ kind: 'touch.nudge', actionable: false });
    expect(of({ from: 'b' })).toMatchObject({ cls: 'app' });
    expect(of({ title: '' })).toBeNull();
    expect(toNotice('x', null, extra)).toBeNull();
  });
});

describe('prefs, badge and bottle', () => {
  it('lays saved prefs over the defaults and survives nonsense', () => {
    expect(prefsOver(DEFAULT_PREFS, null)).toBe(DEFAULT_PREFS);
    expect(prefsOver(DEFAULT_PREFS, { classes: { app: true }, digestTime: '18:30', quietHours: { start: 5 }, discreetPreviews: true })).toEqual({
      ...DEFAULT_PREFS, classes: { partner: true, turn: true, app: true }, digestTime: '18:30', discreet: true,
    });
  });
  it('the badge counts what the partner sent that needs a tap', () => {
    const list = [note(), turn({ id: 'n2' }), note({ id: 'n3', actionable: false }), note({ id: 'n4', resolvedAt: 1 }), note({ id: 'n5', from: 'b' }), note({ id: 'n6', to: 'a', from: 'b' }), note({ id: 'n7', readAt: 3 })];
    expect(badgeCount(list, 'b')).toBe(3);
    expect(badgeCount(Array.from({ length: 150 }, (_, i) => note({ id: String(i) })), 'b')).toBe(99);
  });
  it('the bottle holds fresh, unread, uncorked app news, newest first', () => {
    const app = (id: string, over: Partial<PushNotice> = {}) => note({ id, cls: 'app', from: 'b', actionable: false, ...over });
    const list = [app('old', { at: NOON - 8 * 24 * HOUR }), app('corked', { at: NOON - 5 * HOUR }), app('one', { at: NOON - 2 * HOUR }), app('two', { at: NOON - HOUR }), app('read', { readAt: 1 }),
      app('done', { resolvedAt: 1 }), app('hidden'), app('again'), note({ id: 'partner' }), app('theirs', { to: 'a' })];
    const doc = { bottleCorkedAt: NOON - 4 * HOUR, seenThrough: 0, marks: { hidden: { a: NOON, h: 1 }, again: { a: NOON - 9, r: 1 } } };
    expect(bottleOf(list, 'b', doc, NOON).map((n) => n.id)).toEqual(['again', 'two', 'one']);
    expect(bottleOf(list, 'b', { ...doc, seenThrough: NOON - 90 * 60_000 }, NOON).map((n) => n.id)).toEqual(['again', 'two']);
  });
});

describe('buildPush', () => {
  const c = { origin: ORIGIN, badge: 2, discreet: false, partnerName: 'Alexandra Long', sealedLine: (id: string) => `sealed ${id}` };
  const say = (item: PushItem, over: object = {}) => {
    const b = buildPush(item, { ...c, ...over });
    return { ...b.payload.notification, ttl: b.ttl, urgency: b.urgency };
  };
  const common = { lang: 'en' };

  it('a notice', () => {
    const b = buildPush({ type: 'notice', notice: note({ id: 'b.k-1', body: 'See you' }) }, c);
    expect(b.payload).toEqual({ web_push: 8030, notification: { title: 'Alex left a note', body: 'See you', navigate: `${ORIGIN}/?n=b.k-1`, tag: 'b.k-1', lang: 'en' }, app_badge: 2 });
    expect(b).toMatchObject({ ttl: 86_400, urgency: 'high' });
    expect(say({ type: 'notice', notice: turn() })).toMatchObject({ ttl: 43_200, urgency: 'normal' });
    expect(say({ type: 'notice', notice: note({ kind: 'touch.chirp' }) })).toMatchObject({ ttl: 86_400, urgency: 'normal' });
  });
  it('sealed, or a discreet member: one line, no body, no name', () => {
    for (const out of [say({ type: 'notice', notice: note({ body: 'x', sealed: true }) }), say({ type: 'notice', notice: note({ body: 'x' }) }, { discreet: true })]) {
      expect(out).toEqual({ ...common, title: 'sealed n1', navigate: `${ORIGIN}/?n=n1`, tag: 'n1', ttl: 86_400, urgency: 'high' });
    }
  });
  it('bundles', () => {
    expect(say({ type: 'bundle', why: 'turn', notices: [turn(), turn()] })).toEqual({ ...common, title: '2 things are ready on the Raft', body: 'Moves and reveals, whenever suits.', navigate: `${ORIGIN}/inbox`, tag: 'oh.turns', ttl: 21_600, urgency: 'normal' });
    expect(say({ type: 'bundle', why: 'morning', notices: [note(), note(), turn()] })).toMatchObject({ title: 'The morning tide left 3 bottles', body: '2 from Alexandra, 1 ready to play.', tag: 'oh.morning' });
    expect(say({ type: 'bundle', why: 'quiet', notices: [note(), note()] })).toMatchObject({ title: '2 bottles washed up in the quiet', body: 'All from Alexandra.', tag: 'oh.quiet' });
    expect(say({ type: 'bundle', why: 'morning', notices: [turn(), turn()] }).body).toBe('Moves and reveals, ready when it suits.');
    expect(say({ type: 'bundle', why: 'morning', notices: [note(), note({ sealed: true })] }).body).toBeUndefined();
    expect(say({ type: 'bundle', why: 'morning', notices: [note(), turn()] }, { discreet: true }).body).toBeUndefined();
    expect(say({ type: 'bundle', why: 'morning', notices: [note(), turn()] }, { partnerName: '' }).body).toBeUndefined();
  });
  it('the daily bottle and the farewell', () => {
    const news = (id: string, over: Partial<PushNotice> = {}) => note({ id, cls: 'app', from: 'b', displayTitle: `News ${id}`, ...over });
    const report = news('r', { kind: 'report.ready', displayTitle: 'Your week in the Cove' });
    expect(say({ type: 'digest', bottle: [news('1')] })).toEqual({ ...common, title: 'A bottle from the Cove', body: 'News 1', navigate: `${ORIGIN}/inbox`, tag: 'oh.bottle', ttl: 14_400, urgency: 'low' });
    expect(say({ type: 'digest', bottle: [news('1'), news('2'), news('3')] })).toMatchObject({ title: 'A bottle from the Cove', body: '3 bits of news inside.' });
    expect(say({ type: 'digest', bottle: [news('1'), report, news('3')] })).toMatchObject({ title: 'Your week in the Cove', body: 'Plus 2 more bits of news in the bottle.' });
    expect(say({ type: 'digest', bottle: [report, news('3')] }).body).toBe('Plus one more bit of news in the bottle.');
    for (const kind of ['recap.first-season', 'raftday.today']) {
      const big = news('h', { kind, displayTitle: 'A headline' });
      // The bottle comes newest first, so the newest headline wins.
      expect(say({ type: 'digest', bottle: [big, report] }).title).toBe('A headline');
      expect(say({ type: 'digest', bottle: [report, big] }).title).toBe('Your week in the Cove');
      expect(say({ type: 'digest', bottle: [{ ...big, sealed: true }, news('1')] }).title).toBe('A bottle from the Cove');
    }
    expect(say({ type: 'digest', bottle: [report] })).toMatchObject({ title: 'A bottle from the Cove', body: 'Your week in the Cove' });
    expect(say({ type: 'digest', bottle: [report, news('3')] }, { discreet: true })).toMatchObject({ title: 'A bottle from the Cove' });
    expect(say({ type: 'digest', bottle: [report] }, { discreet: true }).body).toBeUndefined();
    expect(say({ type: 'farewell' })).toEqual({ ...common, title: 'The Cove is here whenever you like.', navigate: `${ORIGIN}/`, tag: 'oh.cove', ttl: 86_400, urgency: 'low' });
  });
});

describe('fitPayload', () => {
  const p = (title: string, body?: string): PushPayload => ({ web_push: 8030, notification: { title, ...(body ? { body } : {}), navigate: `${ORIGIN}/?n=x`, tag: 'x', lang: 'en' }, app_badge: 1 });
  it('four steps, each smaller', () => {
    const big = p('t'.repeat(60), '\u{1F9A6}'.repeat(100));
    expect(fitPayload(big, 0)).toBe(big);
    expect(Array.from(fitPayload(big, 1).notification.body!)).toHaveLength(81);
    expect(fitPayload(big, 1).notification.body!.endsWith('\u{1F9A6}\u2026')).toBe(true);
    expect(fitPayload(big, 2).notification).not.toHaveProperty('body');
    expect(fitPayload(big, 3).notification.title).toBe(`${'t'.repeat(40)}\u2026`);
    expect(fitPayload(big, 4).notification).toMatchObject({ title: 'A bottle washed up', navigate: `${ORIGIN}/inbox`, tag: 'x' });
  });
  it('a 5 KB body is cut before sending', () => {
    expect(firstFit(p('Hi', 'short'))).toBe(0);
    expect(firstFit(p('Hi', 'x'.repeat(5_000)))).toBe(1);
    expect(firstFit(p('x'.repeat(5_000), 'y'))).toBe(3);
    expect(utf8(JSON.stringify(fitPayload(p('Hi', '\u{1F9A6}'.repeat(2_000)), 1))).length).toBeLessThan(3_000);
  });
  it('after a refusal: no body, then a short title, then only the bottle', () => {
    const big = p('t'.repeat(60), 'body');
    expect([nextTrim(big, 0), nextTrim(big, 1), nextTrim(big, 2), nextTrim(big, 3), nextTrim(big, 4)]).toEqual([2, 2, 3, 4, null]);
    expect(nextTrim(p('t'.repeat(60)), 0)).toBe(3); // no body to drop: do not send the same thing twice
  });
});

it('topicFor is stable, per member, and header-safe', async () => {
  const one = await topicFor('b', 'oh.turns');
  expect(one).toMatch(/^[A-Za-z0-9_-]{32}$/);
  expect(await topicFor('b', 'oh.turns')).toBe(one);
  expect(await topicFor('a', 'oh.turns')).not.toBe(one);
});

it('the sheet promises what the table enforces', () => {
  expect(NOTIFY_CONFIG.budget).toMatchObject({ touchPushPerDay: 2, turnPushPerDay: 3, turnPushGapMs: 3 * HOUR, appPushPerDay: 1, appPushPerWeek: 5, systemPushPerDay: 4 });
  const real: Pick<Notice, 'cls' | 'kind'> = note();
  expect(real.cls).toBe('partner');
});
