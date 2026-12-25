import { describe, expect, it } from 'vitest';
import { applyShare, buildMoment, countDay, fitsCaps, groupDays, hydrateMoment, isFeedSilent, mergeMoment, orderDay, predicateOf, readActivityItem, readMoment } from '../logic/feed';
import { mergedMomentKey, momentIdFor, sourceKey } from '../logic/ids';
import { orphanExtras, settledMoments } from '../logic/prune';
import { FeedInputError, validatePost } from '../logic/validate';
import type { FeedItem, MomentExtraDoc, NoticeExtraDoc } from '../types';
import { ADA, BO, DAY, HOUR, NOON, post } from './fixtures';

const names = { nameOf: (id: string) => ({ [ADA.id]: 'Ada', [BO.id]: 'Bo' })[id] ?? null, we: 'We', someone: 'Someone on the Raft' };
const key = mergedMomentKey('2026-06-10', 'dive');
const ctx = (source: string, now = NOON) => ({ me: ADA.id, now, bucket: '2026-06-10', key, id: momentIdFor(key), source: sourceKey(source) });
const activity = readActivityItem({ id: 'a1', data: { by: ADA.id, feature: 'word-dive', text: 'played', together: true, at: NOON, key } })!;
const show = (m: MomentExtraDoc) => hydrateMoment(activity, m, undefined, names);
const apply = (m: MomentExtraDoc, patch: Record<string, unknown>): MomentExtraDoc =>
  ({ ...m, ...patch, sources: { ...m.sources, ...(patch.sources as object) }, actorIds: { ...m.actorIds, ...(patch.actorIds as object) } });
const row = (over: Partial<FeedItem>): FeedItem => ({
  id: 'x', kind: 'a.b', moduleId: 'm', line: 'l', displayLine: 'l', actors: 'raft', weight: 1, at: NOON, lastAt: NOON, count: 1, reactions: {}, ...over,
});

describe('posting rules', () => {
  it('merges by key, counts by source, and keeps the heavier weight', () => {
    let doc = buildMoment(post({ weight: 2 }), ctx('m1'));
    doc = apply(doc, mergeMoment(doc, post(), ctx('m2', NOON + 1)).patch);
    expect(show(doc)).toMatchObject({ count: 2, weight: 2, displayLine: 'We finished 2 rounds of Word Dive.', lastAt: NOON + 1 });
    const again = mergeMoment(doc, post(), ctx('m2', NOON + 2));
    expect(show(apply(doc, again.patch)).count).toBe(2);
  });
  it('stops listing sources at forty and counts on', () => {
    const doc = buildMoment(post(), ctx('s0'));
    for (let i = 1; i < 40; i++) doc.sources[sourceKey(`s${i}`)] = 1;
    expect(mergeMoment(doc, post(), ctx('s3'))).toMatchObject({ overflow: false });
    const plan = mergeMoment(doc, post(), ctx('s40'));
    expect(plan.overflow).toBe(true);
    expect(plan.patch.sources).toBeUndefined();
    expect(show({ ...doc, extra: 2 }).count).toBe(42);
  });
  it('caps the day and the module for small moments only', () => {
    const items = Array.from({ length: 6 }, (_, i) => row({ id: `i${i}` }));
    const day = countDay([...items, row({ id: 'old', at: NOON - DAY })], (i) => (i.id === 'old' ? 'y' : 't'), 't');
    expect(day).toEqual({ total: 6, weight1ByModule: { m: 6 } });
    expect(fitsCaps(1, 'm', day)).toBe(false);
    expect(fitsCaps(1, 'other', day)).toBe(true);
    expect(fitsCaps(1, 'other', { total: 24, weight1ByModule: {} })).toBe(false);
    expect([fitsCaps(2, 'm', day), fitsCaps(3, 'm', { total: 99, weight1ByModule: {} })]).toEqual([true, true]);
  });
  it('passes the share gate only at the level it is given', () => {
    const gated = post({ link: '/x', share: { topic: 'mood', summaryLine: '{actors} checked in' } });
    expect(applyShare(gated, 'private')).toBeNull();
    expect(applyShare(gated, 'summary')).toMatchObject({ line: '{actors} checked in' });
    expect(applyShare(gated, 'summary')).not.toHaveProperty('link');
    expect(applyShare(gated, 'summary')).not.toHaveProperty('lineMany');
    expect(applyShare(post({ share: { topic: 'mood' } }), 'summary')).toBeNull();
    expect(applyShare(gated, 'full')).toBe(gated);
  });
  it('conflict and repair tools leave nothing', () => {
    expect(isFeedSilent(post({ moduleId: 'us-raft-check' }))).toBe(true);
    for (const kind of ['repair.done', 'conflict.x', 'journal.new', 'raft-check.x']) expect(isFeedSilent(post({ kind }))).toBe(true);
    expect(isFeedSilent(post())).toBe(false);
  });
  it('refuses malformed posts and guilt', () => {
    expect(() => validatePost(post(), ['Ada'])).not.toThrow();
    for (const over of [{ line: '' }, { line: 'x'.repeat(91) }, { lineMany: 'many' }, { actors: [] }, { dedupeKey: 'x'.repeat(81) }, { link: 'x' }, { kind: 'X' }, { line: "{actors} hasn't opened the note" }]) {
      expect(() => validatePost(post(over), ['Ada']), JSON.stringify(over)).toThrow(FeedInputError);
    }
  });
  it('says the same thing to screens that read section 11', () => {
    expect(predicateOf(post(), ADA, BO.name)).toEqual({ text: 'finished a round of Word Dive', together: true });
    expect(predicateOf(post({ actors: [ADA.id] }), ADA, BO.name)).toEqual({ text: 'finished a round of Word Dive', together: false });
    expect(predicateOf(post({ line: 'We held paws' }), ADA, BO.name)).toEqual({ text: 'held paws', together: true });
    expect(predicateOf(post({ actors: [BO.id] }), ADA, BO.name).text).toBe('left a ripple in the Wake');
    const line = (text: string) => predicateOf({ line: text, actors: [ADA.id] }, ADA, BO.name);
    expect(line('{actors} hung a new lantern.')).toEqual({ text: 'hung a new lantern', together: false });
    expect(line('Bo and Ada finished a puzzle.')).toEqual({ text: 'finished a puzzle', together: true });
    expect(line('Ada left a shell.')).toEqual({ text: 'left a shell', together: false });
    expect(line('Bo left a shell.').text).toBe('left a ripple in the Wake');
    expect(line('{actors} reached {n} shells.').text).toBe('left a ripple in the Wake');
  });
});

describe('reading', () => {
  it('names actors in order, by their present names', () => {
    expect(show(buildMoment(post({ actors: [BO.id, ADA.id] }), ctx('s'))).displayLine).toBe('Ada and Bo finished a round of Word Dive.');
    expect(show(buildMoment(post({ actors: ['left00000003'] }), ctx('s'))).displayLine).toBe('Someone on the Raft finished a round of Word Dive.');
  });
  it('ends every line like a sentence', () => {
    const say = (line: string) => show(buildMoment(post({ line }), ctx('s'))).displayLine;
    expect([say('We held paws'), say('We held paws.'), say('We did it!')]).toEqual(['We held paws.', 'We held paws.', 'We did it!']);
  });
  it('shows a section 11 post, with reactions from its own document', () => {
    const adopted = { v: 1 as const, id: 'x.a1', adopted: true as const, itemId: 'a1', reactions: { [BO.id]: 'hug' as const, ghost: 'shrug' as never } };
    expect(hydrateMoment(activity, undefined, adopted, names)).toMatchObject({ displayLine: 'We played.', weight: 1, count: 1, reactions: { [BO.id]: 'hug' } });
  });
  it('ignores shapes it does not know', () => {
    expect(readMoment({ v: 1, id: 'x', reactions: {} })).toBeNull();
    expect(readMoment({ v: 9, id: 'x' })).toBeNull();
    expect(readActivityItem({ id: 'x', data: { by: 'y' } })).toBeNull();
  });
  it('orders a day: three milestones on top, then latest first', () => {
    const items = [row({ id: 'a', lastAt: 1 }), row({ id: 'b', lastAt: 9 }), ...[2, 3, 4, 5].map((t) => row({ id: `m${t}`, weight: 3, lastAt: t }))];
    expect(orderDay(items).map((i) => i.id)).toEqual(['m5', 'm4', 'm3', 'b', 'm2', 'a']);
  });
  it('groups by my own day, with a 04:00 turn', () => {
    const night = Date.UTC(2026, 5, 10, 3);
    const days = groupDays([row({ id: 'n', at: night }), row({ id: 'd' })], 'UTC', NOON);
    expect(days.map((d) => [d.day, d.label, d.items[0]!.id])).toEqual([['2026-06-10', 'Today', 'd'], ['2026-06-09', 'Yesterday', 'n']]);
  });
});

describe('tidying', () => {
  it('lets small moments settle after a season and keeps milestones', () => {
    const m = (id: string, weight: 1 | 2 | 3, days: number) => ({ id, weight, at: NOON - days * DAY }) as MomentExtraDoc;
    const all = [m('a', 1, 89), m('b', 1, 91), m('c', 2, 399), m('d', 2, 401), m('e', 3, 4000)];
    expect(settledMoments(all, NOON).map((x) => x.id)).toEqual(['d', 'b']);
    expect(settledMoments(all, NOON, 1)).toHaveLength(1);
  });
  it('drops only my own documents whose item has gone, after a day of grace', () => {
    const e = (id: string, to: string, at: number) => ({ id, to, at }) as NoticeExtraDoc;
    const all = [e('mine', ADA.id, NOON - 2 * DAY), e('new', ADA.id, NOON - HOUR), e('theirs', BO.id, NOON - 9 * DAY), e('live', ADA.id, NOON - 9 * DAY)];
    expect(orphanExtras(all, (x) => x.id === 'live', ADA.id, NOON)).toEqual(['mine']);
  });
});
