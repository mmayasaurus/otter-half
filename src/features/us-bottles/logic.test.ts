import { describe, expect, it } from 'vitest';
import type { KeyDate } from '@/kits/us-common-kit';
import * as copy from './copy';
import { BUILT_IN_IDEAS, IDEA_GROUPS } from './ideas';
import {
  DEFAULT_LABEL, bayChanges, bayGroups, canCork, cleanCondition, clipTo, condOk, crateCount, defaultLabel, draftFromBottle, dueReadyNotices, ideaChips,
  ideaPool, initialRule, keyDateOptions, metaFor, needsTellFirst, nextReadyDelay, placesOf, readDraft, readyInstant, recentlyRemoved, ruleFor,
  searchLetters, sortIdeas, tintOf, trimTo, validateDraft, widgetState, writtenIdeas, type IdeaRow, type SealCtx,
} from './logic';
import { DAY, HOUR, MINUTE, type Bottle, type BottleDraft, type BottleMeta, type DraftRule } from './model';
import { PAPERS, paperOf } from './papers';
import { PROMPT_SET_1 } from './prompts';
import { TINTS } from './tints';
import { clockIn } from './time';

const NOW = Date.UTC(2026, 3, 7, 12, 0);
const TODAY = '2026-04-07';
const key = (id: string, title: string, day: string, over: Partial<KeyDate> = {}): KeyDate =>
  ({ id, kind: 'custom', title, day, yearly: true, who: 'both', createdBy: 'a', ...over }) as KeyDate;
const DATES = [
  key('k1', 'First day at the pier', '2024-04-20', { emoji: '🎡' }), key('k2', 'Move day', '2026-04-01', { yearly: false }),
  key('together-since', 'Together since', '2020-04-09', { fixed: 'together-since' }), key('k3', 'Trip', '2026-04-09', { yearly: false }),
  key('k4', 'Far off', '2032-01-01', { yearly: false }),
];
const ctx: SealCtx = { now: NOW, today: TODAY, myTz: 'UTC', theirTz: 'Asia/Kolkata', keyDates: DATES };
const draft = (over: Partial<BottleDraft> = {}): BottleDraft => ({ v: 1, text: 'Hello you', paper: 'sand', touchedAt: 0, ...over });
const at = (day: string, time: string, zone: 'mine' | 'theirs' = 'mine'): DraftRule => ({ rk: 'at', day, time, zone });

let n = 0;
const bottle = (over: Partial<Bottle> & { m?: Partial<BottleMeta> } = {}): Bottle => {
  const { m, ...rest } = over;
  return {
    id: `e${n++}`, from: 'b', to: 'a', label: 'A note', rule: { type: 'at', when: NOW - 1 }, strength: 'courtesy', createdAt: NOW - DAY,
    tellSender: true, mine: false, state: 'openable', meta: { k: 'note', rk: 'at', ...m }, ...rest,
  } as Bottle;
};

describe('conditions', () => {
  it.each([
    ['Open when you can\'t sleep.', "you can't sleep"], ['  open   WHEN  You   miss me! ', 'you miss me'], ["I'm away", "I'm away"], ['I snore', 'I snore'],
    ['Italy calls', 'italy calls'], ['NASA rings…', 'NASA rings'], ['Open when: it rains', 'it rains'], ['open whenever', 'open whenever'], ['open when', ''],
  ])('%s → %s', (raw, clean) => expect(cleanCondition(raw)).toBe(clean));
  it('takes 2 to 50 characters', () => {
    expect([1, 2, 50, 51].map((len) => condOk(cleanCondition('x'.repeat(len))))).toEqual([false, true, true, false]);
  });
});

describe('ruleFor and labels', () => {
  it('maps all four choices', () => {
    expect(ruleFor(draft({ rule: { rk: 'now' } }), ctx)).toEqual({ type: 'at', when: NOW });
    expect(ruleFor(draft({ rule: at('2026-04-10', '09:00') }), ctx)).toEqual({ type: 'at', when: Date.UTC(2026, 3, 10, 9) });
    expect(ruleFor(draft({ rule: at('2026-04-10', '09:00', 'theirs') }), ctx)).toEqual({ type: 'at', when: Date.UTC(2026, 3, 10, 3, 30) });
    expect(ruleFor(draft({ rule: { rk: 'key', keyDateId: 'k1' } }), ctx)).toEqual({ type: 'on-day', day: '2026-04-20' });
    expect(ruleFor(draft({ rule: { rk: 'when', cond: 'Open when you win.' } }), ctx)).toEqual({ type: 'reader-choice', label: 'you win' });
    expect(ruleFor(draft(), ctx)).toBeNull();
  });
  it('falls back to my zone when theirs is not known', () => {
    expect(ruleFor(draft({ rule: at('2026-04-10', '09:00', 'theirs') }), { ...ctx, theirTz: undefined })).toEqual({ type: 'at', when: Date.UTC(2026, 3, 10, 9) });
  });
  it('names the tag', () => {
    const label = (over: Partial<BottleDraft>): string => defaultLabel(draft(over), ctx);
    expect(label({ rule: { rk: 'now' } })).toBe(DEFAULT_LABEL);
    expect(label({ rule: at('2026-04-10', '09:00') })).toBe(DEFAULT_LABEL);
    expect(label({ rule: { rk: 'key', keyDateId: 'k1' } })).toBe('For First day at the pier');
    expect(label({ rule: { rk: 'when', cond: 'you win' }, label: 'left over from another rule' })).toBe('Open when you win');
    expect(label({ rule: { rk: 'now' }, label: '  For  your first day ' })).toBe('For your first day');
    expect(label({ rule: { rk: 'now' }, re: { id: 'x', label: 'A note' } })).toBe('Re: A note');
    expect(label({ rule: { rk: 'now' }, re: { id: 'x', label: 'Re: A note' } })).toBe('Re: A note');
  });
  it('cuts at 60 characters and never splits an emoji', () => {
    const long = defaultLabel(draft({ rule: { rk: 'when', cond: 'y'.repeat(60) } }), ctx);
    expect(long).toHaveLength(60);
    expect(long.endsWith('…')).toBe(true);
    expect(trimTo(`${'a'.repeat(58)}🦦🦦`, 60)).toBe(`${'a'.repeat(58)}…`);
  });
  it('writes the outside', () => {
    expect(metaFor(draft({ rule: { rk: 'now' } }), ctx)).toEqual({ k: 'note', rk: 'now' });
    expect(metaFor(draft({ rule: { rk: 'key', keyDateId: 'k1', surprise: true }, sticker: 's' }), ctx))
      .toEqual({ k: 'note', rk: 'key', st: 's', su: true, kd: { id: 'k1', title: 'First day at the pier', emoji: '🎡' } });
    expect(metaFor(draft({ rule: { rk: 'now' }, re: { id: 'r', label: 'x' }, idea: { id: 'b.x', cond: 'y' } }), ctx)).toMatchObject({ k: 'reply', re: 'r', li: 'b.x' });
    expect(metaFor(draft({ rule: { rk: 'when', cond: 'yy' }, idea: { id: 'b.x', cond: 'yy' } }), ctx)).toEqual({ k: 'stash', rk: 'when', li: 'b.x' });
  });
  it('preselects for ideas and replies', () => {
    expect(initialRule({ idea: { id: 'b.x', cond: 'it rains' } })).toEqual({ rk: 'when', cond: 'it rains' });
    expect(initialRule({ re: { id: 'x', label: 'y' } })).toEqual({ rk: 'now' });
    expect(initialRule({})).toBeNull();
  });
});

describe('validateDraft', () => {
  const problem = (over: Partial<BottleDraft>) => validateDraft(draft(over), ctx);
  it('wants words or a photo', () => {
    expect(problem({ text: ' \n ', rule: { rk: 'now' } })).toBe('empty');
    expect(problem({ text: '', photo: { id: 'p', w: 1, h: 1 }, rule: { rk: 'now' } })).toBeNull();
    expect(problem({ text: 'x'.repeat(4001), rule: { rk: 'now' } })).toBe('long');
    expect(canCork(draft({ text: '' }))).toBe(false);
  });
  it('holds the five minutes and the five years', () => {
    expect(problem({ rule: at(TODAY, '12:04') })).toBe('soon');
    expect(problem({ rule: at(TODAY, '12:05') })).toBeNull();
    expect(problem({ rule: at('2026-04-06', '12:05') })).toBe('soon');
    expect(problem({ rule: at('2031-04-07', '12:00') })).toBeNull();
    expect(problem({ rule: at('2031-04-07', '12:01') })).toBe('far');
    expect(problem({ rule: at('', '12:01') })).toBe('no-time');
  });
  it('checks the rest', () => {
    expect(problem({})).toBe('no-rule');
    expect(problem({ rule: { rk: 'key', keyDateId: 'k2' } })).toBe('no-key-date');
    expect(problem({ rule: { rk: 'when', cond: 'x' } })).toBe('cond');
    expect(problem({ rule: { rk: 'when', cond: 'it rains' } })).toBeNull();
    expect(problem({ cap: 'c', text: 'x'.repeat(1501) })).toBe('long');
    expect(problem({ cap: 'c' })).toBeNull();
  });
  it('repairs a half-written document', () => {
    expect(readDraft({ photo: {} as never }, 'napkin')).toMatchObject({ text: '', paper: 'napkin', photo: null });
  });
});

it('clips a handed-over letter without touching its lines', () => {
  expect(clipTo('Dear you,\n\nhello', 100)).toBe('Dear you,\n\nhello');
  expect(clipTo('ab🦦', 3)).toBe('ab');
});

it('offers key dates soonest first, without past or distant ones', () => {
  expect(keyDateOptions(DATES, TODAY).map((k) => [k.id, k.inDays])).toEqual([['together-since', 2], ['k3', 2], ['k1', 13]]);
});

describe('the bay', () => {
  const ready = bottle({ rule: { type: 'at', when: NOW } });
  const readyDay = bottle({ rule: { type: 'on-day', day: TODAY } });
  const soon = bottle({ rule: { type: 'at', when: NOW + 1 }, state: 'sealed' });
  const later = bottle({ rule: { type: 'on-day', day: '2026-04-09' }, state: 'sealed' });
  const when1 = bottle({ rule: { type: 'reader-choice', label: 'x' }, createdAt: 1 });
  const when2 = bottle({ rule: { type: 'reader-choice', label: 'y' }, createdAt: 2 });
  const drop = bottle({ m: { k: 'drop', cap: 'c' } });
  const g = bayGroups([later, readyDay, when1, ready, drop, soon, when2], 'UTC');
  it('sorts into three groups', () => {
    expect(g.ready).toEqual([ready, readyDay]);
    expect(g.whenever).toEqual([when2, when1]);
    expect(g.onTheWay).toEqual([soon, later]);
  });
  it('leaves a bottle the kit still calls sealed on its way, whatever this phone\'s clock says', () => {
    const early = bottle({ rule: { type: 'at', when: 0 }, state: 'sealed' });
    expect(bayGroups([early], 'UTC')).toMatchObject({ ready: [], onTheWay: [early] });
  });
  it('knows when each opens', () => {
    expect(readyInstant(later, 'Asia/Kolkata')).toBe(Date.UTC(2026, 3, 8, 18, 30));
    expect(readyInstant(when1, 'UTC')).toBeUndefined();
    expect(nextReadyDelay([ready, soon, later], NOW, 'UTC')).toBe(1000);
    expect(nextReadyDelay([later], NOW, 'UTC')).toBe(12 * HOUR);
    expect(nextReadyDelay([ready], NOW, 'UTC')).toBeUndefined();
  });
  it('tells an arrival from a turning', () => {
    const before = placesOf(bayGroups([soon, when1], 'UTC'));
    const after = placesOf(bayGroups([{ ...soon, state: 'openable' }, when1, when2], 'UTC'));
    expect(bayChanges(before, after)).toEqual({ arrived: [when2.id], turned: [soon.id] });
    expect(bayChanges(after, after)).toEqual({ arrived: [], turned: [] });
  });
  it('gives every id one of six stable tints', () => {
    const seen = new Set(Array.from({ length: 200 }, (_, i) => tintOf(`id-${i}`)));
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    expect(TINTS).toHaveLength(6);
    expect(tintOf('abc')).toBe(tintOf('abc'));
  });
});

describe('ready notices', () => {
  const mine = (over: Parameters<typeof bottle>[0]) => bottle({ mine: true, state: 'sealed', ...over });
  const due = (b: Bottle, now = NOW): boolean => dueReadyNotices([b], now, 'UTC').length === 1;
  const opens = NOW - HOUR;
  it('needs an hour between corking and opening, unless it was a surprise', () => {
    expect(due(mine({ rule: { type: 'at', when: opens }, createdAt: opens - 60 * MINUTE }))).toBe(true);
    expect(due(mine({ rule: { type: 'at', when: opens }, createdAt: opens - 60 * MINUTE + 1 }))).toBe(false);
    expect(due(mine({ rule: { type: 'at', when: opens }, createdAt: opens - MINUTE, m: { su: true } }))).toBe(true);
  });
  it('waits for the moment and gives up after 14 days', () => {
    const b = mine({ rule: { type: 'on-day', day: TODAY }, m: { rk: 'key' } });
    const midnight = Date.UTC(2026, 3, 7);
    expect([midnight - 1, midnight, midnight + 14 * DAY, midnight + 14 * DAY + 1].map((t) => due({ ...b, createdAt: 0 }, t))).toEqual([false, true, true, false]);
  });
  it('leaves out told openings, drops, other rules and bottles that are not mine', () => {
    const base = { rule: { type: 'at' as const, when: opens }, createdAt: 0 };
    expect(due(mine({ ...base, state: 'opened' }))).toBe(false);
    expect(due(mine({ ...base, m: { rk: 'now' } }))).toBe(false);
    expect(due(mine({ ...base, m: { k: 'drop' } }))).toBe(false);
    expect(due(mine({ ...base, mine: false }))).toBe(false);
  });
});

it('asks first only on a letter opened privately', () => {
  expect(needsTellFirst({ state: 'opened', tellSender: false })).toBe(true);
  expect(needsTellFirst({ state: 'opened', tellSender: true })).toBe(false);
  expect(needsTellFirst({ state: 'openable', tellSender: false })).toBe(false);
});

it('searches label, condition, words and caption, ignoring case and accents', () => {
  const a = bottle({ label: 'Café days', body: { v: 1, text: 'The blue kite', paper: 'sand' } });
  const b = bottle({ rule: { type: 'reader-choice', label: 'it rains' }, body: { v: 1, text: '', paper: 'sand', photo: { id: 'p', w: 1, h: 1, alt: 'A heron' } } });
  expect(searchLetters([a, b], 'KITE cafe')).toEqual([a]);
  expect(searchLetters([a, b], 'heron')).toEqual([b]);
  expect(searchLetters([a, b], ' rains ')).toEqual([b]);
  expect(searchLetters([a, b], 'k')).toEqual([a, b]);
  expect(searchLetters([a, b], 'zebra')).toEqual([]);
});

describe('the stash', () => {
  const idea = (id: string, by: string, at_: number, over: Partial<IdeaRow> = {}): IdeaRow => ({ id, v: 1, text: `idea ${id}`, by, at: at_, ...over });
  const rows = [idea('1', 'a', 1), idea('2', 'b', 2), idea('3', 'b', 3, { wish: true }), idea('4', 'a', 4, { wish: true }), idea('5', 'b', 5, { deletedAt: 9 })];
  const sent = [bottle({ mine: true, rule: { type: 'reader-choice', label: 'x' }, m: { li: 'b.sideways' } }), bottle({ mine: true })];
  it('counts what I prepared', () => {
    expect(crateCount(sent)).toBe(1);
    expect(crateCount([{ ...sent[0], state: 'opened' }])).toBe(1);
    expect([...writtenIdeas(sent)]).toEqual(['b.sideways']);
  });
  it('sorts wishes from ideas by who is looking', () => {
    const mine = sortIdeas(rows, 'a');
    expect(mine.wishes.map((r) => r.id)).toEqual(['3']);
    expect(mine.own.map((r) => r.id)).toEqual(['4', '2', '1']);
    expect(mine.live).toBe(4);
  });
  it('puts wishes first and written ideas last', () => {
    const pool = ideaPool({ couple: sortIdeas(rows, 'a'), builtIn: BUILT_IN_IDEAS.slice(0, 2), written: new Set(['b.sideways']) });
    expect(pool.map((i) => i.id)).toEqual(['3', '2', '1', 'b.doubting', 'b.sideways']);
  });
  it('shuffles six, the same on every render', () => {
    const chips = ideaChips(BUILT_IN_IDEAS, 'd1', 0);
    expect(chips).toHaveLength(6);
    expect(ideaChips(BUILT_IN_IDEAS, 'd1', 0)).toEqual(chips);
    expect(ideaChips(BUILT_IN_IDEAS, 'd1', 1)).not.toEqual(chips);
  });
});

describe('widget', () => {
  const empty = { ready: [], whenever: [], onTheWay: [] };
  const state = (over: object) => widgetState({ capsuleReady: false, groups: empty, now: NOW, paired: true, ...over });
  it('takes the first matching row', () => {
    expect(state({ capsuleReady: true, groups: { ...empty, ready: [bottle()] } })).toBe('capsule');
    expect(state({ groups: { ...empty, ready: [bottle()] } })).toBe('one');
    expect(state({ groups: { ...empty, ready: [bottle(), bottle()] } })).toBe('many');
    expect(state({ groups: { ...empty, whenever: [bottle({ createdAt: NOW - DAY })] } })).toBe('whenever');
    expect(state({ groups: { ...empty, whenever: [bottle({ createdAt: NOW - 8 * DAY })] } })).toBe('write');
    expect(state({ paired: false })).toBe('write-alone');
  });
});

describe('taking a bottle back', () => {
  const back = (over: Parameters<typeof bottle>[0]) =>
    draftFromBottle(bottle({ mine: true, body: { v: 1, text: 'hi', paper: 'postcard' }, ...over }), { now: 7, myTz: 'UTC', keyDates: DATES, clockIn });
  it('rebuilds a timed one in my own clock time', () => {
    const d = back({ rule: { type: 'at', when: Date.UTC(2026, 4, 1, 8, 5) }, label: 'For Friday', m: { rk: 'at', su: true, st: 'shell' } });
    expect(d).toMatchObject({ text: 'hi', paper: 'postcard', sticker: 'shell', label: 'For Friday', touchedAt: 7, rule: { rk: 'at', day: '2026-05-01', time: '08:05', zone: 'mine', surprise: true } });
  });
  it('keeps a default tag out of the draft', () => {
    expect(back({ label: DEFAULT_LABEL, m: { rk: 'now' } })).toMatchObject({ rule: { rk: 'now' } });
    expect(back({ label: DEFAULT_LABEL, m: { rk: 'now' } }).label).toBeUndefined();
    const kd = back({ label: 'For Trip', rule: { type: 'on-day', day: '2026-04-09' }, m: { rk: 'key', kd: { id: 'k3', title: 'Trip' } } });
    expect(kd).toMatchObject({ rule: { rk: 'key', keyDateId: 'k3' } });
    expect(kd.label).toBeUndefined();
  });
  it('keeps the stash idea, the reply and the photo flag', () => {
    const photo = { id: 'p', w: 2, h: 3 };
    const d = back({ label: 'Open when it rains', rule: { type: 'reader-choice', label: 'it rains' }, body: { v: 1, text: '', paper: 'sand', photo, re: { id: 'r', label: 'x' } }, m: { k: 'stash', rk: 'when', li: 'b.rainy' } });
    expect(d).toMatchObject({ rule: { rk: 'when', cond: 'it rains' }, idea: { id: 'b.rainy' }, photo, photoSealed: true, re: { id: 'r' } });
  });
});

it('keeps removed letters in the drawer for 30 days', () => {
  expect(recentlyRemoved(new Map([['old', NOW - 31 * DAY], ['x', NOW - DAY], ['y', NOW]]), NOW)).toEqual(['y', 'x']);
});

describe('content', () => {
  it('has five groups of six well-formed ideas', () => {
    expect(IDEA_GROUPS.map((g) => g.ideas.length)).toEqual([6, 6, 6, 6, 6]);
    expect(new Set(BUILT_IN_IDEAS.map((i) => i.id)).size).toBe(30);
    for (const i of BUILT_IN_IDEAS) {
      expect(i.id).toMatch(/^b\.[a-z-]+$/);
      expect(cleanCondition(i.text)).toBe(i.text);
      expect(condOk(i.text)).toBe(true);
      expect(i.starter?.length ?? 0).toBeLessThanOrEqual(140);
    }
  });
  it('has papers readable at 7:1 and a quieter sign-off at 4.5:1', () => {
    const lum = (hex: string): number => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const ratio = (a: string, b: string): number => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    expect(PAPERS).toHaveLength(8);
    for (const p of PAPERS) {
      expect(ratio(p.ink, p.base), p.id).toBeGreaterThanOrEqual(7);
      expect(ratio(p.inkSoft, p.base), p.id).toBeGreaterThanOrEqual(4.5);
    }
    expect(ratio(paperOf('sunrise').ink, '#ffd0b5')).toBeGreaterThanOrEqual(7);
    expect(paperOf('from-the-future').id).toBe('sand');
  });
  it('has every copy set, and none of the words this module never says', () => {
    expect([copy.PLACEHOLDERS, copy.SENT_LINES, copy.NOT_YET_LINES, copy.CAPSULE_LINES].map((s) => new Set(s).size)).toEqual([10, 8, 8, 10]);
    expect(PROMPT_SET_1).toHaveLength(6);
    const all = JSON.stringify([copy, IDEA_GROUPS, PROMPT_SET_1]) + copy.crateCaption(0, 'Bo') + copy.crateCaption(3, 'Bo') + copy.crateCaption(6, 'Bo');
    expect(all).not.toMatch(/unopened|unread|waiting on|hasn't|\bstill\b|\bshells?\b/i);
  });
});

it('built-in ideas fit the tag and the starter box', () => {
  for (const i of BUILT_IN_IDEAS) {
    expect(condOk(cleanCondition(i.text)), i.text).toBe(true);
    expect((i.starter ?? '').length, i.id).toBeLessThanOrEqual(140);
  }
});
