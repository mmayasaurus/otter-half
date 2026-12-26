import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS } from '../config';
import { extraIdFor, untaggedKey } from '../logic/ids';
import {
  addLateResolve, buildNoticeDoc, burstKey, countUnread, hydrate, matchesLate, NO_MARKS, readExtra, readInboxItem, selectBottle, selectItems,
  selectWaiting, serviceCopy, staleMarks, viewFor, withRead,
} from '../logic/notice';
import type { InboxItem } from '../logic/notice';
import { arrivalOf } from '../logic/arrival';
import { isShellPath, pickLaunchTarget, samePlace, takeNoticeParam } from '../logic/launch';
import { NotifyInputError, validateNotice } from '../logic/validate';
import { SEALED_LINES } from '../nudgeStrings';
import type { NoticeClass } from '../types';
import { ADA, BO, DAY, HOUR, note, notice, NOON, turn } from './fixtures';

const item = (over: Partial<InboxItem> = {}): InboxItem => readInboxItem({
  id: 'i1', data: { to: BO.id, from: ADA.id, feature: 'word-dive', kind: 'turn', title: 'Your move', body: null, link: '/f/word-dive', key: 'm1', at: NOON, readAt: null, ...over },
} as never)!;
const ctx = (now = NOON) => ({ me: ADA.id, to: BO.id, key: 'm1', id: extraIdFor(BO.id, 'm1'), now });

describe('building and collapsing', () => {
  it('counts a run with the newest words and the first time', () => {
    const first = buildNoticeDoc(null, turn(), ctx());
    const second = buildNoticeDoc({ item: item(), extra: first }, turn({ title: 'Word Dive is yours', body: 'Kelp scored 14' }), ctx(NOON + 5));
    expect(first).toMatchObject({ count: 1, firstAt: NOON });
    expect(serviceCopy(second, turn({ body: 'Kelp scored 14' }))).toEqual({ title: '2 moves in Word Dive', body: 'Kelp scored 14', kind: 'turn' });
    expect(second).toMatchObject({ count: 2, firstAt: NOON, at: NOON + 5 });
    expect(hydrate(item({ at: NOON + 5, body: 'Kelp scored 14' }), second)).toMatchObject({ count: 2, displayTitle: '2 moves in Word Dive', body: 'Kelp scored 14' });
  });
  it('starts again at 1 after a resolve', () => {
    const done = { ...buildNoticeDoc(null, turn(), ctx()), resolvedAt: NOON + 1 };
    const next = buildNoticeDoc({ item: item(), extra: done }, turn(), ctx(NOON + 2));
    expect(next.count).toBe(1);
    expect(next.resolvedAt).toBeUndefined();
  });
  it('bursts join within two minutes and not a second later', () => {
    const key = untaggedKey('us-notes', 'note.new', 'x');
    const extra = buildNoticeDoc(null, note(), { ...ctx(), key, id: extraIdFor(BO.id, key) });
    const sent = [{ item: item({ key }), extra }];
    const want = { to: BO.id, from: ADA.id, moduleId: 'us-notes', kind: 'note.new' };
    expect(burstKey(sent, { ...want, now: NOON + 120_000 })).toBe(key);
    expect(burstKey(sent, { ...want, now: NOON + 121_000 })).toBeNull();
    expect(burstKey(sent, { ...want, kind: 'note.other', now: NOON })).toBeNull();
    expect(burstKey([{ item: item({ key }), extra: { ...extra, resolvedAt: NOON } }], { ...want, now: NOON })).toBeNull();
  });
  it('keeps different tags apart, however alike they look, inside the id rules', () => {
    expect(extraIdFor(BO.id, 'a:b')).not.toBe(extraIdFor(BO.id, 'a_b'));
    expect(extraIdFor('x'.repeat(40), 'long tag '.repeat(13))).toMatch(/^[A-Za-z0-9._-]{1,80}$/);
  });
  it('a sealed notice leaves its real words out of the shared inbox item', () => {
    const input = note({ kind: 'gift.arrived', title: 'Ada left you a striped scarf', actionable: true });
    const doc = buildNoticeDoc(null, input, ctx());
    const said = serviceCopy(doc, input);
    expect(doc.sealed).toBe(true);
    expect(SEALED_LINES).toContain(said.title);
    expect(said.body).toBeUndefined();
    expect(hydrate(item({ title: said.title }), doc).title).toBe('Ada left you a striped scarf');
  });
  it('app news never waits', () => {
    expect(buildNoticeDoc(null, turn({ cls: 'app', actionable: true }), ctx()).actionable).toBe(false);
  });
});

describe('items other modules sent through section 11', () => {
  it('get a class and count of their own', () => {
    expect(hydrate(item(), undefined)).toMatchObject({ cls: 'turn', count: 1, displayTitle: 'Your move' });
    expect(hydrate(item({ kind: 'info' }), undefined).cls).toBe('partner');
    expect(hydrate(item({ kind: 'info', from: BO.id }), undefined).cls).toBe('app');
  });
  it('win over the kit document they replaced', () => {
    const extra = buildNoticeDoc(null, turn(), ctx());
    expect(hydrate(item({ at: NOON + HOUR, title: 'Newer words' }), extra)).toMatchObject({ title: 'Newer words', count: 1 });
  });
  it('unreadable documents are ignored', () => {
    expect(readInboxItem({ id: 'x', data: { to: BO.id } } as never)).toBeNull();
    expect(readExtra({ v: 2, id: 'x', to: 'y', key: 'z', at: 1 })).toBeNull();
    expect(readExtra(null)).toBeNull();
  });
});

describe('selectors', () => {
  const state = { ...NO_MARKS };
  it('waiting: partner things first, then newest; whatever their age', () => {
    const list = [
      notice({ id: 't', cls: 'turn', actionable: true, at: NOON }), notice({ id: 'p', actionable: true, at: NOON - 40 * DAY }),
      notice({ id: 'done', actionable: true, resolvedAt: NOON }), notice({ id: 'plain' }),
    ];
    expect(selectWaiting(list).map((n) => n.id)).toEqual(['p', 't']);
    expect(selectItems(list, state, NOON).map((n) => n.id)).toContain('p');
  });
  it('items: fourteen days, not hidden', () => {
    const list = [notice({ id: 'old', at: NOON - 15 * DAY }), notice({ id: 'hid' }), notice({ id: 'ok' })];
    expect(selectItems(list, { ...state, marks: { hid: { a: NOON, h: 1 } } }, NOON).map((n) => n.id)).toEqual(['ok']);
  });
  it('a repeat clears a mark by itself', () => {
    const marks = { n1: { a: NOON - 1, r: NOON, h: 1 as const } };
    expect(countUnread([notice()], { ...state, marks })).toBe(1);
    expect(staleMarks([notice()], { ...state, marks })).toEqual(['n1']);
    expect(countUnread([notice()], { ...state, marks: { n1: { a: NOON, r: NOON } } })).toBe(0);
    expect(countUnread([notice()], { ...state, seenThrough: NOON })).toBe(0);
    expect(countUnread([notice({ cls: 'app' })], state)).toBe(0);
  });
  it('the bottle: unread app news of a week, after the last cork', () => {
    const app = (id: string, at: number) => notice({ id, at, cls: 'app' });
    const list = [app('new', NOON), app('week', NOON - 8 * DAY), app('mid', NOON - HOUR), notice({ id: 'p' }), { ...app('gone', NOON), resolvedAt: NOON }];
    expect(selectBottle(list, state, NOON).map((n) => n.id)).toEqual(['new', 'mid']);
    expect(selectBottle(list, { ...state, bottleCorkedAt: NOON - HOUR }, NOON).map((n) => n.id)).toEqual(['new']);
    // A look round the inbox does not empty it; opening a line does.
    expect(selectBottle(list, { ...state, seenThrough: NOON }, NOON).map((n) => n.id)).toEqual(['new', 'mid']);
    expect(selectBottle([{ ...app('new', NOON), readAt: NOON }], state, NOON)).toEqual([]);
  });
  it('a bottle that landed late is new in spite of `seenThrough`, until it is read', () => {
    const late = { ...state, seenThrough: NOON + HOUR, marks: { n1: { a: NOON, u: 1 as const } } };
    expect(countUnread([notice()], late)).toBe(1);
    expect(staleMarks([notice()], late)).toEqual([]);
    expect(countUnread([notice({ readAt: NOON + 1 })], late)).toBe(0);
    expect(staleMarks([notice({ readAt: NOON + 1 })], late)).toEqual(['n1']);
    expect(countUnread([notice()], { ...late, marks: { n1: { a: NOON, u: 1, r: NOON + 1 } } })).toBe(0);
  });
});

describe('sealed, surface by surface', () => {
  const plain = { discreet: false };
  const gift = notice({ sealed: true, displayTitle: 'A scarf', body: 'Striped' });
  it('toast and tray stay sealed; the row opens on a tap, not on a glance', () => {
    expect(SEALED_LINES).toContain(viewFor(gift, 'toast', plain).title);
    expect(viewFor(gift, 'tray', plain)).toEqual({ sealed: true, title: null });
    expect(viewFor(gift, 'row', plain).sealed).toBe(true);
    expect(viewFor(withRead(gift, { ...NO_MARKS, seenThrough: NOON + 1 }), 'row', plain).sealed).toBe(true);
    const tapped = withRead(gift, { ...NO_MARKS, marks: { n1: { a: NOON, r: NOON + 5 } } });
    expect(viewFor(tapped, 'row', plain)).toEqual({ sealed: false, title: 'A scarf', body: 'Striped' });
    expect(viewFor({ ...gift, resolvedAt: NOON }, 'row', plain).title).toBe('A scarf');
    // The service's readAt is a glance, except on a gift sent through section 11.
    const seen = { ...gift, readAt: NOON + 9 };
    expect(viewFor(withRead(seen, NO_MARKS), 'row', plain).sealed).toBe(true);
    expect(viewFor(withRead({ ...seen, kind: 'gift.core' }, NO_MARKS), 'row', plain).sealed).toBe(false);
  });
  it('the mark of a tap outlives seenThrough on a sealed bottle only', () => {
    const state = { ...NO_MARKS, seenThrough: NOON + 9, marks: { n1: { a: NOON, r: NOON + 5 } } };
    expect(staleMarks([gift], state)).toEqual([]);
    expect(staleMarks([notice()], state)).toEqual(['n1']);
  });
  it('discreet seals toasts only, and one bottle always says the same line', () => {
    expect(viewFor(notice(), 'toast', { discreet: true }).sealed).toBe(true);
    expect(viewFor(notice(), 'row', { discreet: true }).sealed).toBe(false);
    expect(viewFor(gift, 'toast', plain).title).toBe(viewFor(gift, 'toast', plain).title);
  });
});

describe('late resolves', () => {
  it('match the send they missed, not the next run, for a day', () => {
    const list = addLateResolve([], { x: 'm1', to: BO.id, at: NOON });
    expect(matchesLate(list, notice({ tag: 'm1', at: NOON - 5 }), NOON)).toBe(true);
    expect(matchesLate(list, notice({ tag: 'm1', at: NOON + 5 }), NOON + 5)).toBe(false);
    expect(matchesLate(list, notice({ tag: 'm1', at: NOON - 5, to: ADA.id }), NOON)).toBe(false);
    expect(matchesLate(list, notice({ tag: 'm1', at: NOON - 5 }), NOON + DAY)).toBe(false);
  });
  it('keep at most fifty', () => {
    let list = addLateResolve([], { x: 'x', to: BO.id, at: NOON });
    for (let i = 0; i < 60; i++) list = addLateResolve(list, { x: `m${i}`, to: BO.id, at: NOON });
    expect(list).toHaveLength(50);
    expect(list.at(-1)?.x).toBe('m59');
  });
});

describe('arrival rules', () => {
  const at = (n = notice(), over = {}) => arrivalOf(n, { me: BO.id, now: NOON, path: '/', prefs: DEFAULT_PREFS, state: NO_MARKS, ...over });
  it('toasts a fresh bottle for me', () => expect(at()).toBe('toast'));
  it('a turn my own phone wrote for me toasts; app news does not', () => {
    expect(at(notice({ cls: 'turn', from: BO.id }))).toBe('toast');
    expect(at(notice({ cls: 'app' }), { prefs: { ...DEFAULT_PREFS, classes: { partner: true, turn: true, app: true } } })).toBe('silent');
  });
  it('stays silent for the rest', () => {
    expect(at(notice({ resolvedAt: NOON }))).toBe('silent');
    expect(at(notice({ at: NOON - 60_001 }))).toBe('silent');
    expect(at(notice(), { prefs: { ...DEFAULT_PREFS, quietUntil: NOON + 1 } })).toBe('silent');
    expect(at(notice(), { prefs: { ...DEFAULT_PREFS, classes: { partner: false, turn: true, app: false } } })).toBe('silent');
    expect(at(notice(), { state: { ...NO_MARKS, marks: { n1: { a: NOON, c: 1 } } } })).toBe('silent');
    expect(at(notice({ to: ADA.id }))).toBe('silent');
  });
  it('reads it when I am already there', () => expect(at(notice(), { path: '/f/us-notes' })).toBe('here'));
});

describe('launch routing', () => {
  it('samePlace: same path, and every query pair of the link', () => {
    expect(samePlace('/f/us-chat/?m=1&x=2', '/f/us-chat?m=1')).toBe(true);
    expect(samePlace('/f/us-chat', '/f/us-chat?m=1')).toBe(false);
    expect(samePlace('/f/us-chat/2', '/f/us-chat')).toBe(false);
  });
  it('knows a shell path and takes ?n= off', () => {
    expect([isShellPath('/'), isShellPath('/wake'), isShellPath('/f/word-dive')]).toEqual([true, true, false]);
    expect(takeNoticeParam('/wake?n=abc&at=1')).toEqual({ id: 'abc', rest: '/wake?at=1' });
    expect(takeNoticeParam('/wake')).toBeNull();
  });
  const pick = (candidates = [notice()], over = {}) =>
    pickLaunchTarget({ candidates, path: '/', now: NOON + 30_000, hiddenMs: null, quietTide: false, pushActive: true, ...over });
  it('moves only with push active, on a cold start or a shell screen', () => {
    expect(pick().action).toBe('navigate');
    expect(pick(undefined, { pushActive: false }).action).toBe('toast');
    expect(pick(undefined, { hiddenMs: 9_000, path: '/f/arcade-x' }).action).toBe('toast');
    expect(pick(undefined, { hiddenMs: 9_000, path: '/together' }).action).toBe('navigate');
  });
  it('does nothing for old bottles, app news, a short absence or a quiet tide', () => {
    expect(pick([notice({ at: NOON - 60_000 })]).action).toBe('none');
    expect(pick([notice({ cls: 'app' })]).action).toBe('none');
    expect(pick(undefined, { hiddenMs: 4_999 }).action).toBe('none');
    expect(pick(undefined, { quietTide: true }).action).toBe('none');
  });
  it('takes the newest, partner first on a tie, and covers every candidate', () => {
    const plan = pick([notice({ id: 'a', at: NOON - 5 }), notice({ id: 't', cls: 'turn' }), notice({ id: 'p' })]);
    expect(plan.target?.id).toBe('p');
    expect(plan.consume).toHaveLength(3);
    expect(pick([notice()], { path: '/f/us-notes' }).action).toBe('here');
  });
});

describe('validateNotice', () => {
  const ok = (over = {}, to = [BO.id]) => () => validateNotice(turn(over), ADA.id, to);
  it('takes a good one and refuses the rest', () => {
    expect(ok()).not.toThrow();
    const bad: [object, string[]?][] = [
      [{ cls: 'guilt' as NoticeClass }], [{ cls: 'D' as NoticeClass }], [{ kind: 'Match Turn' }], [{ kind: 'turn' }], [{ moduleId: '' }], [{ title: '' }],
      [{ title: 'x'.repeat(61) }], [{ titleMany: 'many' }], [{ body: 'x'.repeat(121) }], [{ link: 'https://elsewhere' }], [{ link: '//elsewhere' }],
      [{ tag: '' }], [{ tag: '~x' }], [{ tag: 'x'.repeat(121) }], [{ cls: 'partner' }, [ADA.id]],
    ];
    for (const [over, to] of bad) expect(ok(over, to), JSON.stringify(over)).toThrow(NotifyInputError);
  });
});
