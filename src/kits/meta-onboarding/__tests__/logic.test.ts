import { describe, expect, it } from 'vitest';
import { CRATES } from '../content/crates';
import type { BasketDoc, FirstAnswerDoc } from '../docs';
import { basketOf, cleanBody, firstQuestionView, lateDrafts, offeredQuestions } from '../logic/basket';
import { cratesView, deriveCrates, journeyDayOf, keyBannerDue, nextReadyDay, type JourneyInput } from '../logic/journey';
import { askMe, pairStateOf } from '../logic/pairing';
import { isBuilt, latch, plankCount, planksView, visiblePlanks, type PlankFacts } from '../logic/planks';
import { clipTo, lengthOf, tidyName, tidyText } from '../logic/text';
import type { RaftInfo } from '../ports';

const DAY = 86_400_000;
const diff = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / DAY);
/** 04:00 rollover in a time zone `tz` hours ahead of UTC. */
const localDay = (ms: number, tz: number) => new Date(ms + (tz - 4) * 3_600_000).toISOString().slice(0, 10);

describe('text limits', () => {
  it('counts what a person calls a character', () => {
    expect(lengthOf('👩‍👩‍👧 ok')).toBe(4);
    expect(clipTo('👩‍👩‍👧👩‍👩‍👧👩‍👩‍👧', 2)).toBe('👩‍👩‍👧👩‍👩‍👧');
    expect(tidyName('  Pip   the\n2nd ', 20)).toBe('Pip the 2nd');
    expect(tidyText('  hi\nthere  ', 500)).toBe('hi\nthere');
    expect(tidyText(undefined, 5)).toBe('');
  });
});

describe('pair state', () => {
  const member = (id: string) => ({ id, name: id, color: '#111111', otter: null });
  const raft = (over: Partial<RaftInfo>): RaftInfo => ({ id: 'r', name: 'R', createdAt: 0, members: [member('a'), member('b')], me: 'a', firstAboard: 'a', launched: true, ...over });
  it('covers all four states on both phones', () => {
    expect(pairStateOf(null)).toBe('no-raft');
    expect(pairStateOf(undefined)).toBe('no-raft');
    expect(pairStateOf(raft({ members: [member('a')] }))).toBe('solo-float');
    expect(pairStateOf(raft({}))).toBe('awaiting-confirm');
    expect(pairStateOf(raft({ confirmedMemberId: 'b' }))).toBe('paired');
    expect(pairStateOf(raft({ me: 'b', confirmedMemberId: 'b' }))).toBe('paired');
  });
  it('a confirm that names somebody who left does not count', () => {
    expect(pairStateOf(raft({ members: [member('a'), member('c')], confirmedMemberId: 'b' }))).toBe('awaiting-confirm');
    expect(pairStateOf(raft({ members: [member('a')], confirmedMemberId: 'b' }))).toBe('solo-float');
  });
  it('asks the first member only', () => {
    expect(askMe(raft({}))).toBe(true);
    expect(askMe(raft({ me: 'b' }))).toBe(false);
    expect(askMe(raft({ confirmedMemberId: 'b' }))).toBe(false);
  });
});

describe('journey', () => {
  const input = (over: Partial<JourneyInput>): JourneyInput => ({ journeyDay: 0, today: '2031-05-06', me: 'a', opened: new Map(), features: new Set(), ...over });
  const spot = (over: Partial<JourneyInput>) => deriveCrates(input(over)).find((c) => c.spotlight)?.id;
  it('counts local days with a 04:00 rollover', () => {
    const start = Date.UTC(2031, 4, 6, 22, 0);
    const at = (ms: number, tz: number) => journeyDayOf(localDay(start, tz), localDay(ms, tz), diff);
    expect(at(start, 0)).toBe(0);
    expect(at(Date.UTC(2031, 4, 7, 3, 59), 0)).toBe(0);
    expect(at(Date.UTC(2031, 4, 7, 4, 0), 0)).toBe(1);
    // Ten hours ahead the Raft started on the 7th, so the same moment is still day 0 there.
    expect(at(Date.UTC(2031, 4, 7, 4, 0), 10)).toBe(0);
    expect(journeyDayOf('2031-05-07', '2031-05-06', diff)).toBe(0);
  });
  it('day 0 has no spotlight, day N offers the lowest unopened one', () => {
    expect(spot({})).toBeUndefined();
    expect(spot({ journeyDay: 1 })).toBe('question');
    expect(spot({ journeyDay: 3, opened: new Map([['question', ['a']]]) })).toBe('play');
    expect(spot({ journeyDay: 3, opened: new Map([['question', ['b']]]) })).toBe('question');
  });
  it('a late joiner on day 5 finds five ready and starts with the first', () => {
    const crates = deriveCrates(input({ journeyDay: 5, me: 'b', opened: new Map([['question', ['a']]]) }));
    expect(crates.filter((c) => c.ready)).toHaveLength(5);
    expect(crates.find((c) => c.spotlight)?.id).toBe('question');
  });
  it('offers one a day', () => expect(spot({ journeyDay: 4, lastSpotlightDay: '2031-05-06' })).toBeUndefined());
  it('knows when a crate is a pair and where it leads', () => {
    const [q] = deriveCrates(input({ opened: new Map([['question', ['a', 'b', 'b']]]), features: new Set(['us-tide-question']) }));
    expect(q).toMatchObject({ paired: true, openedBy: ['a', 'b'], link: '/f/us-tide-question' });
    expect(deriveCrates(input({}))[0].link).toBe('/together');
  });
  it('card states', () => {
    const view = (over: Partial<JourneyInput>, allOpenDay?: string) => {
      const i = input(over);
      return cratesView({ crates: deriveCrates(i), me: 'a', journeyDay: i.journeyDay, today: i.today, lastSpotlightDay: i.lastSpotlightDay, allOpenDay });
    };
    const all = new Map(CRATES.map((c) => [c.id, ['a']]));
    expect(view({})).toBe('day-zero');
    expect(view({ opened: new Map([['play', ['a']]]) })).toBe('caught-up');
    expect(view({ journeyDay: 2 })).toBe('spotlight');
    expect(view({ journeyDay: 2, lastSpotlightDay: '2031-05-06' })).toBe('today-done');
    expect(view({ journeyDay: 1, opened: new Map([['question', ['a']]]) })).toBe('caught-up');
    expect(view({ opened: all }, '2031-05-06')).toBe('all-open');
    expect(view({ opened: all }, '2031-05-05')).toBe('hidden');
    expect(view({ journeyDay: 21 })).toBe('spotlight');
    expect(view({ journeyDay: 22 })).toBe('hidden');
  });
  it('knows the next ready day', () => {
    expect(nextReadyDay(deriveCrates(input({ journeyDay: 1 })), 'a')).toBe(2);
    expect(nextReadyDay(deriveCrates(input({ journeyDay: 1, opened: new Map([['play', ['a']]]) })), 'a')).toBe(3);
    expect(nextReadyDay(deriveCrates(input({ journeyDay: 9 })), 'a')).toBeUndefined();
  });
  it('Raft key banner', () => {
    const due = { available: true, saved: false, dismissed: false, journeyDay: 3, iosTab: false };
    expect(keyBannerDue(due)).toBe(true);
    expect(keyBannerDue({ ...due, journeyDay: 2 })).toBe(false);
    expect(keyBannerDue({ ...due, journeyDay: 0, iosTab: true })).toBe(true);
    for (const off of [{ available: false }, { saved: true }, { dismissed: true }]) expect(keyBannerDue({ ...due, ...off })).toBe(false);
  });
});

describe('planks', () => {
  const none: PlankFacts = { standalone: false, hasOtter: false, push: 'not-asked', nudgesAnswered: false, touched: false, keyAvailable: true, keySaved: false };
  it('latches each plank from its own source and nothing else', () => {
    expect(latch(undefined, none)).toBeNull();
    expect(latch(undefined, { ...none, standalone: true })).toEqual({ installed: true });
    expect(latch(undefined, { ...none, hasOtter: true })).toEqual({ otter: true });
    expect(latch(undefined, { ...none, touched: true })).toEqual({ firstTouch: true });
    expect(latch(undefined, { ...none, push: 'subscribed' })).toEqual({ nudges: true });
    expect(latch(undefined, { ...none, push: 'denied' })).toEqual({ nudges: true });
    expect(latch(undefined, { ...none, nudgesAnswered: true })).toEqual({ nudges: true });
    expect(latch(undefined, { ...none, push: 'needs-install' })).toBeNull();
    expect(latch(undefined, { ...none, keySaved: true })).toEqual({ raftKey: true, charm: true });
  });
  it('waits while it is not known whether nudges exist', () => expect(latch(undefined, { ...none, push: undefined })).toBeNull());
  it('never unsets and says nothing when nothing is new', () => {
    const doc = { installed: true, otter: true, nudges: true, firstTouch: true, raftKey: true, charm: true } as const;
    expect(latch(doc, none)).toBeNull();
  });
  it('lays what does not apply by itself, and a pair that is automatic for both is not drawn', () => {
    const auto = latch(undefined, { ...none, push: null, keyAvailable: false });
    expect(auto).toEqual({ nudges: true, raftKey: true, auto: ['nudges', 'raft-key'] });
    const mine = auto ?? {};
    expect(visiblePlanks(mine, mine, true).map((p) => p.id)).toEqual(['installed', 'otter', 'first-touch']);
    expect(visiblePlanks(mine, { nudges: true }, true).map((p) => p.id)).toContain('nudges');
    expect(visiblePlanks(mine, undefined, false).map((p) => p.id)).not.toContain('nudges');
  });
  it('stops being automatic once a key is saved after all', () => {
    const doc = { nudges: true, raftKey: true, auto: ['raft-key'] } as const;
    expect(latch({ ...doc, auto: [...doc.auto] }, { ...none, keySaved: true })).toEqual({ charm: true, auto: [] });
  });
  it('is built when every drawn plank is laid by both', () => {
    const full = { installed: true, otter: true, nudges: true, firstTouch: true, raftKey: true } as const;
    expect(isBuilt(visiblePlanks(full, full, true), true)).toBe(true);
    expect(isBuilt(visiblePlanks(full, { ...full, raftKey: undefined }, true), true)).toBe(false);
    expect(isBuilt(visiblePlanks(full, undefined, false), false)).toBe(false);
    expect(plankCount(visiblePlanks(full, { otter: true }, true))).toEqual({ n: 6, total: 10 });
  });
  it('card states', () => {
    const v = { built: false, today: '2031-05-06', journeyDay: 8, tucked: false };
    expect(planksView(v)).toBe('building');
    expect(planksView({ ...v, tucked: true })).toBe('hidden');
    expect(planksView({ ...v, journeyDay: 31 })).toBe('hidden');
    expect(planksView({ ...v, built: true, builtDay: '2031-05-06' })).toBe('built');
    expect(planksView({ ...v, built: true, builtDay: '2031-05-05' })).toBe('hidden');
  });
});

describe('basket and first question', () => {
  const note = (over: Partial<BasketDoc> = {}): BasketDoc => ({ kind: 'note', from: 'a', text: 'hi', ...over });
  const answer = (id: string, over: Partial<FirstAnswerDoc> = {}): FirstAnswerDoc => ({ memberId: id, questionId: 'fq-snack', text: `by ${id}`, ...over });
  it('cleans and refuses', () => {
    expect(cleanBody('note', '  hello ')).toEqual({ kind: 'note', text: 'hello' });
    expect(cleanBody('note', '   ')).toBeNull();
    expect(cleanBody('note', 'x'.repeat(600))).toMatchObject({ text: 'x'.repeat(500) });
    expect(cleanBody('gift', 'gift.tin-kettle')).toEqual({ kind: 'gift', giftId: 'gift.tin-kettle' });
    expect(cleanBody('gift', { giftId: 'gift.tin-kettle', tag: ' for tea ' })).toEqual({ kind: 'gift', giftId: 'gift.tin-kettle', tag: 'for tea' });
    expect(cleanBody('gift', 'gift.yacht')).toBeNull();
    expect(cleanBody('answer', { questionId: 'fq-snack', text: 'figs' })).toEqual({ kind: 'answer', questionId: 'fq-snack', text: 'figs' });
    expect(cleanBody('answer', { questionId: 'made-up', text: 'figs' })).toBeNull();
    expect(cleanBody('answer', null)).toBeNull();
  });
  it('sums up drafts, tucked and opened items', () => {
    expect(basketOf({})).toEqual({ tuckedCount: 0 });
    expect(basketOf({ noteDraft: note() })).toEqual({ note: { text: 'hi', state: 'draft' }, tuckedCount: 0 });
    const b = basketOf({ note: note({ openedAt: 50 }), answer: answer('a', { viaBasket: true }) });
    expect(b).toMatchObject({ note: { state: 'tucked' }, answer: { state: 'tucked' }, tuckedCount: 2, openedAt: 50 });
    expect(basketOf({ answer: { memberId: 'a', questionId: '', text: '', locked: true } })).toMatchObject({ answer: { state: 'tucked' }, tuckedCount: 1 });
    expect(basketOf({ note: note({ openedAt: null }) }).openedAt).toBeUndefined();
  });
  it('an answer given outside the basket is not a basket item', () => {
    expect(basketOf({ answer: answer('a'), answerDraft: answer('a', { text: 'old draft' }) })).toEqual({ tuckedCount: 0 });
  });
  it('offers the same three questions on both phones', () => {
    const ids = offeredQuestions('raft-7').map((q) => q.id);
    expect(new Set(ids).size).toBe(3);
    expect(offeredQuestions('raft-7').map((q) => q.id)).toEqual(ids);
  });
  it('shows theirs only when mine is in', () => {
    expect(firstQuestionView({ theirs: answer('b') })).toMatchObject({ theirs: undefined, theirsWaiting: true, question: { id: 'fq-snack' } });
    expect(firstQuestionView({ mine: answer('a') })).toMatchObject({ mine: 'by a', theirs: undefined, theirsWaiting: false });
    expect(firstQuestionView({ mine: answer('a'), theirs: answer('b') })).toMatchObject({ mine: 'by a', theirs: 'by b', theirsWaiting: false });
    expect(firstQuestionView({})).toMatchObject({ question: null });
  });
  it('late drafts leave out an answer that no longer fits', () => {
    const b = basketOf({ noteDraft: note(), answerDraft: answer('a') });
    expect(lateDrafts(b, { answered: false })).toEqual(['note', 'answer']);
    expect(lateDrafts(b, { answered: false, chosenId: 'fq-flag' })).toEqual(['note']);
    expect(lateDrafts(b, { answered: true })).toEqual(['note']);
  });
});
