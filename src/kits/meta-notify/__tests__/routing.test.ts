import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS } from '../config';
import { digestPlan, route } from '../logic/routing';
import type { DigestContext, DigestState, NoticeClass, NotifyPrefs, RecipientState } from '../types';
import { HOUR, NOON } from './fixtures';

const prefs = (over: Partial<NotifyPrefs> = {}): NotifyPrefs => ({ ...DEFAULT_PREFS, classes: { partner: true, turn: true, app: true }, ...over });
const who = (over: Partial<RecipientState> = {}): RecipientState => ({
  present: false, pushAvailable: true, tz: 'UTC', prefs: prefs(), sentToday: { touch: 0, turn: 0, system: 0 }, lastTurnPushAt: null, ...over,
});
const n = (cls: NoticeClass, kind = 'x.y') => ({ cls, kind });

describe('route, row by row', () => {
  it('1 present: a toast, whatever else is true', () => {
    expect(route(n('app'), who({ present: true, pushAvailable: false, prefs: prefs({ quietUntil: NOON + HOUR }) }), NOON)).toEqual({ how: 'toast', reason: 'present' });
  });
  it('2 no push', () => expect(route(n('partner'), who({ pushAvailable: false }), NOON).reason).toBe('no-push'));
  it('3 class off', () => {
    const off = prefs({ classes: { partner: false, turn: true, app: true } });
    expect(route(n('partner'), who({ prefs: off }), NOON)).toEqual({ how: 'inbox-only', reason: 'class-off' });
  });
  it('3 a class that is off for one group of modules only', () => {
    const muted = who({ prefs: prefs({ muted: { 'rpg-': ['turn'], '': ['partner'] } }) });
    expect(route({ ...n('turn'), moduleId: 'rpg-battle' }, muted, NOON)).toEqual({ how: 'inbox-only', reason: 'class-off' });
    expect(route({ ...n('partner'), moduleId: 'rpg-battle' }, muted, NOON).how).toBe('push-now');
    expect(route({ ...n('turn'), moduleId: 'word-dive' }, muted, NOON).how).toBe('push-now');
    expect(route(n('turn'), muted, NOON).how).toBe('push-now');
  });
  it('4 app news rides the bottle', () => expect(route(n('app'), who(), NOON)).toEqual({ how: 'inbox-only', reason: 'bottle' }));
  it('5 low-key kinds are never pushed', () => expect(route(n('partner', 'wake.react'), who(), NOON).reason).toBe('low-key'));
  it('6 quiet tide holds until it ends', () => {
    expect(route(n('partner'), who({ prefs: prefs({ quietUntil: NOON + HOUR }) }), NOON)).toEqual({ how: 'hold-until', at: NOON + HOUR, reason: 'quiet-tide' });
    expect(route(n('partner'), who({ prefs: prefs({ quietUntil: NOON }) }), NOON).reason).toBe('ok');
  });
  it('7 quiet hours hold until morning, across midnight', () => {
    const night = Date.UTC(2026, 5, 10, 23);
    expect(route(n('partner'), who(), night)).toEqual({ how: 'hold-until', at: Date.UTC(2026, 5, 11, 8), reason: 'quiet-hours' });
    expect(route(n('turn'), who(), Date.UTC(2026, 5, 11, 7, 59))).toEqual({ how: 'hold-until', at: Date.UTC(2026, 5, 11, 8), reason: 'quiet-hours' });
    expect(route(n('partner'), who({ prefs: prefs({ quietHours: { on: false, start: '21:30', end: '08:00' } }) }), night).reason).toBe('ok');
  });
  it('8 and 9 touches have a budget, other partner things do not', () => {
    const sent = { touch: 2, turn: 9, system: 9 };
    expect(route(n('partner', 'touch.chirp'), who({ sentToday: sent }), NOON).reason).toBe('touch-budget');
    expect(route(n('partner', 'touch.chirp'), who({ sentToday: { ...sent, touch: 1 } }), NOON).how).toBe('push-now');
    expect(route(n('partner', 'note.new'), who({ sentToday: sent }), NOON)).toEqual({ how: 'push-now', reason: 'ok' });
  });
  it('10 turn budget, 11 system budget', () => {
    expect(route(n('turn'), who({ sentToday: { touch: 0, turn: 3, system: 3 } }), NOON).reason).toBe('turn-budget');
    expect(route(n('turn'), who({ sentToday: { touch: 0, turn: 2, system: 4 } }), NOON).reason).toBe('system-budget');
  });
  it('12 turns bundle for three hours, 13 then go', () => {
    expect(route(n('turn'), who({ lastTurnPushAt: NOON - HOUR }), NOON)).toEqual({ how: 'hold-until', at: NOON + 2 * HOUR, reason: 'bundle' });
    expect(route(n('turn'), who({ lastTurnPushAt: NOON - 3 * HOUR }), NOON)).toEqual({ how: 'push-now', reason: 'ok' });
  });
});

describe('digestPlan', () => {
  const state = (over: Partial<DigestState> = {}): DigestState => ({
    lastSentDay: '2026-06-09', lastForegroundDay: '2026-06-09', unopenedRun: 0, sentThisWeek: 1, week: 'w1', farewellSent: false, ...over,
  });
  const ctx = (over: Partial<DigestContext> = {}): DigestContext => ({
    today: '2026-06-10', week: 'w1', bottleCount: 2, prefs: prefs({ digestTime: '18:30' }), quietTide: false, systemSentToday: 0, ...over,
  });

  it('sends one bottle and counts it', () => {
    expect(digestPlan(state(), ctx())).toEqual({ send: 'bottle', next: { ...state(), lastSentDay: '2026-06-10', sentThisWeek: 2, unopenedRun: 1 } });
  });
  it('sends nothing when it should not', () => {
    const none = (s: DigestState, c: DigestContext): void => expect(digestPlan(s, c).send).toBe('none');
    none(state(), ctx({ prefs: prefs({ digestTime: null }) }));
    none(state(), ctx({ prefs: { ...prefs({ digestTime: '18:30' }), classes: { partner: true, turn: true, app: false } } }));
    none(state(), ctx({ quietTide: true }));
    none(state(), ctx({ bottleCount: 0 }));
    none(state({ lastForegroundDay: '2026-05-01' }), ctx({ bottleCount: 0 }));
    none(state({ sentThisWeek: 5 }), ctx());
    none(state(), ctx({ systemSentToday: 4 }));
    none(state({ lastSentDay: '2026-06-10', lastForegroundDay: '2026-06-10' }), ctx());
    none(state({ farewellSent: true, lastForegroundDay: '2026-05-20' }), ctx());
  });
  it('starts the weekly count again in a new week', () => {
    expect(digestPlan(state({ sentThisWeek: 5 }), ctx({ week: 'w2' }))).toMatchObject({ send: 'bottle', next: { week: 'w2', sentThisWeek: 1 } });
  });
  it('halves after three unopened, and a visit clears that', () => {
    const away = state({ lastForegroundDay: '2026-06-05', unopenedRun: 3 });
    expect(digestPlan(away, ctx()).send).toBe('none');
    expect(digestPlan({ ...away, lastSentDay: '2026-06-08' }, ctx()).send).toBe('bottle');
    expect(digestPlan({ ...away, lastForegroundDay: '2026-06-09' }, ctx())).toMatchObject({ send: 'bottle', next: { unopenedRun: 1 } });
  });
  it('says one farewell after seven quiet days, then waits for a return', () => {
    const gone = state({ lastForegroundDay: '2026-06-03', unopenedRun: 4 });
    const bye = digestPlan(gone, ctx());
    expect(bye).toMatchObject({ send: 'farewell', next: { farewellSent: true } });
    expect(digestPlan(bye.next, ctx({ today: '2026-06-12' })).send).toBe('none');
    expect(digestPlan({ ...bye.next, lastForegroundDay: '2026-06-12' }, ctx({ today: '2026-06-12' }))).toMatchObject({ send: 'bottle', next: { farewellSent: false } });
  });
});
