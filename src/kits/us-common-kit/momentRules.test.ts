import { describe, expect, it } from 'vitest';
import { US_MOMENTS, US_NUMBERS, countFor, planMoment, tallyNumbers, withCount, type MomentCtx } from './momentRules';
import { markId } from './ids';
import type { UsRef } from './types';

const ctx: MomentCtx = { tag: '17q8sej', today: '2026-12-25', countToday: 0, linkOf: (r) => `/f/${r.module}/${r.kind}/${r.id}` };
const plan = (kind: string, opts = {}, c: Partial<MomentCtx> = {}) => planMoment(US_MOMENTS[kind], kind, opts, { ...ctx, ...c });
const FEATURES = [
  'us-chat', 'us-ripples', 'us-tide-question', 'us-lists', 'us-calendar', 'us-bottles', 'us-memories', 'us-jar', 'us-board',
  'us-almanac', 'us-decks', 'us-dates', 'us-picks', 'us-wishes', 'us-raft-check', 'us-shelf', 'us-chores', 'us-tab', 'us-common-kit',
];

describe('US_MOMENTS', () => {
  it('has every kind of the table', () => {
    expect(Object.keys(US_MOMENTS)).toHaveLength(66);
    for (const kind of ['question.pair', 'date.done', 'routine.done.heavy', 'tab.evened', 'milestone.small', 'wave.sent']) {
      expect(US_MOMENTS[kind]).toBeDefined();
    }
  });

  it('gives every row a known feature and a valid shape', () => {
    for (const [kind, def] of Object.entries(US_MOMENTS)) {
      expect(FEATURES, kind).toContain(def.feature);
      if (def.silent) {
        expect(Object.keys(def).sort(), kind).toEqual(['feature', 'reason', 'silent']);
        continue;
      }
      // Whatever can pay says why in words; nobody ever reads "question.pair".
      expect(def.reason.length, kind).toBeLessThanOrEqual(40);
      if (def.actor || def.raft) expect(def.reason, kind).toMatch(/^[A-Z][^.]+$/);
      if (def.actor) {
        expect(def.actor.shells ?? 0, kind).toBeGreaterThanOrEqual(0);
        expect(def.actor.shells ?? 0, kind).toBeLessThanOrEqual(5);
        // an actor part is always bounded: per day, or once per key
        expect(def.perDay != null || def.needsKey === true, kind).toBe(true);
      }
      if (def.perDay != null) expect(def.perDay, kind).toBeGreaterThanOrEqual(1);
      if (def.raft) expect(def.raft.pearls ?? 0, kind).toBeLessThanOrEqual(5);
      if (def.number) expect(US_NUMBERS, kind).toContain(def.number);
      if (def.feedOncePerDay) expect(def.feed, kind).toBeTruthy();
      if (def.feed) {
        expect(def.feed, kind).not.toMatch(/^[A-Z]/); // a predicate, not a sentence
        expect(def.icon, kind).toBeTruthy();
      }
      if (def.feed?.includes('{title}')) expect(def.feedBare, kind).toBeTruthy();
      // pearls are only ever a together reward
      expect((def.actor as { pearls?: number } | undefined)?.pearls, kind).toBeUndefined();
    }
  });

  it('keeps the reward-silent kinds silent', () => {
    for (const kind of ['raft-check.topic', 'tab.entry', 'tab.evened', 'thread.comment', 'reaction.set', 'sky.set', 'wave.sent']) {
      expect(US_MOMENTS[kind].silent, kind).toBe(true);
      expect(plan(kind, { key: 'k', about: { module: 'x', kind: 'y', id: 'z', title: 't' } })).toEqual({});
    }
  });
});

describe('planMoment', () => {
  it('warns about an unknown kind and changes nothing', () => {
    expect(planMoment(undefined, 'made.up', {}, ctx)).toEqual({ warn: 'unknown moment kind "made.up"' });
  });

  it('plans a keyed together moment: one mark, one raft grant, one feed line', () => {
    const p = plan('question.pair', { key: '2026-12-25' });
    expect(p).toEqual({
      mark: { id: markId('question.pair', '2026-12-25'), data: { k: 'question.pair', d: '2026-12-25' } },
      raftGrant: { feature: 'us-tide-question', reason: 'Both answered the Tide Question', pearls: 1, xp: 5, key: 'us:question.pair:2026-12-25' },
      feed: {
        feature: 'us-tide-question', text: "answered today's Tide Question together", icon: '🌊', together: true,
        key: 'us:question.pair:2026-12-25',
      },
    });
    // the partner's phone asks for exactly the same idempotent things
    expect(plan('question.pair', { key: '2026-12-25' }, { tag: 'zzzzzzz' })).toEqual(p);
  });

  it('pays the actor part per day from the device count and always counts the number', () => {
    const asks = [0, 1, 2, 3, 4].map((c) => plan('ripple.sent', {}, { countToday: c }));
    expect(asks.map((p) => p.actorGrant?.key)).toEqual([
      'us:ripple.sent:17q8sej:2026-12-25:1', 'us:ripple.sent:17q8sej:2026-12-25:2', 'us:ripple.sent:17q8sej:2026-12-25:3',
      undefined, undefined,
    ]);
    expect(asks.map((p) => p.bumpCountTo)).toEqual([1, 2, 3, undefined, undefined]);
    expect(asks.every((p) => p.inc?.field === 'ripplesSent' && p.inc.by === 1)).toBe(true);
    expect(asks[0].actorGrant).toMatchObject({ feature: 'us-ripples', reason: 'Sent a ripple', shells: 1, xp: 1 });
    expect(asks[0]).not.toHaveProperty('raftGrant');
    expect(asks[0]).not.toHaveProperty('feed');
  });

  it('rolls the per-day count over at a new local day', () => {
    let store = withCount(null, 'ripple.sent', '2026-12-25', 3);
    expect(countFor(store, 'ripple.sent', '2026-12-25')).toBe(3);
    expect(countFor(store, 'ripple.sent', '2026-12-26')).toBe(0);
    expect(countFor(store, 'win.shared', '2026-12-25')).toBe(0);
    store = withCount(store, 'win.shared', '2026-12-25', 1);
    expect(store).toEqual({ d: '2026-12-25', c: { 'ripple.sent': 3, 'win.shared': 1 } });
    store = withCount(store, 'win.shared', '2026-12-26', 1);
    expect(store).toEqual({ d: '2026-12-26', c: { 'win.shared': 1 } });
    expect(plan('ripple.sent', {}, { today: '2026-12-26', countToday: countFor(store, 'ripple.sent', '2026-12-26') }).actorGrant?.key)
      .toBe('us:ripple.sent:17q8sej:2026-12-26:1');
  });

  it('keeps counting on quiet moments but grants and posts nothing', () => {
    expect(plan('question.pair', { key: '2026-12-25', quiet: true })).toEqual({
      mark: { id: markId('question.pair', '2026-12-25'), data: { k: 'question.pair', d: '2026-12-25' } },
    });
    expect(plan('win.shared', { quiet: true })).toEqual({ inc: { field: 'winsShared', by: 1 } });
    expect(plan('question.answered', { quiet: true })).toEqual({});
  });

  it('pays each partner once for a keyed "each" kind, and the Raft once', () => {
    const ref: UsRef = { module: 'us-dates', kind: 'plan', id: 'p1', title: 'Harbour picnic', emoji: '🧺' };
    const mine = plan('date.done', { key: 'p1', about: ref });
    const theirs = plan('date.done', { key: 'p1', about: ref }, { tag: 'zzzzzzz' });
    expect(mine.actorGrant).toEqual({ feature: 'us-dates', reason: 'Went on a date', shells: 5, key: 'us:date.done:p1:17q8sej' });
    expect(theirs.actorGrant?.key).toBe('us:date.done:p1:zzzzzzz');
    expect(mine.raftGrant).toEqual({ feature: 'us-dates', reason: 'Went on a date', pearls: 2, xp: 15, key: 'us:date.done:p1' });
    expect(theirs.raftGrant).toEqual(mine.raftGrant);
    expect(mine.feed).toEqual({
      feature: 'us-dates', text: 'went on a date: Harbour picnic', icon: '🕯️', link: '/f/us-dates/plan/p1', together: true,
      key: 'us:date.done:p1',
    });
    expect(mine.mark?.id).toBe(theirs.mark?.id);
    expect(mine).not.toHaveProperty('bumpCountTo');
  });

  it('skips what needs a key when none is given, with a dev hint', () => {
    const p = plan('date.done', {});
    expect(p.actorGrant).toBeUndefined();
    expect(p.raftGrant).toBeUndefined();
    expect(p.feed).toBeUndefined();
    expect(p.inc).toEqual({ field: 'datesDone', by: 1 });
    expect(p.warn).toMatch(/opts\.key/);
    expect(plan('squeeze.together', {}).warn).toMatch(/needs opts\.key/);
  });

  it('fills, trims and falls back the feed title', () => {
    const about: UsRef = { module: 'us-shelf', kind: 'item', id: 'i1', title: 'The Very Long Saga of the Lighthouse Keeper and the Whale' };
    expect(plan('shelf.finished-together', { key: 'i1', about }).feed?.text).toBe('finished The Very Long Saga of the Lighthouse Ke… together');
    expect(plan('shelf.finished-together', { key: 'i1', about, text: 'Tide Songs' }).feed?.text).toBe('finished Tide Songs together');
    expect(plan('shelf.finished-together', { key: 'i1' }).feed?.text).toBe('finished something together');
    expect(plan('date.done', { key: 'p1' }).feed?.text).toBe('went on a date');
    expect(plan('date.done', { key: 'p1', text: 'Cheap $$ night' }).feed?.text).toBe('went on a date: Cheap $$ night');
    expect(plan('shelf.finished-together', { key: 'i1', text: "A$&B $' $1" }).feed?.text).toBe("finished A$&B $' $1 together");
    expect(plan('date.done', { key: 'p1', text: `${'x'.repeat(38)}🦦 pier` }).feed?.text).toBe(`went on a date: ${'x'.repeat(38)}…`);
    expect(plan('milestone.reached', { key: 'days-500', text: '500 days together' }).feed?.text).toBe('reached 500 days together');
    expect(plan('milestone.small', { key: 'fun-pi' }).feed?.text).toBe('reached a milestone');
  });

  it('gives quiet lines one key per person per day, shared by the routine sizes', () => {
    expect(plan('win.shared', {}).feed).toEqual({ feature: 'us-ripples', text: 'shared a win', icon: '🏅', together: false, key: 'us:win.shared:17q8sej:2026-12-25' });
    const keys = ['routine.done.light', 'routine.done.medium', 'routine.done.heavy'].map((k) => plan(k, {}).feed?.key);
    expect(new Set(keys)).toEqual(new Set(['us:routine.done:17q8sej:2026-12-25']));
    expect(plan('routine.done.heavy', {}).actorGrant).toMatchObject({ shells: 3, xp: 1, key: 'us:routine.done.heavy:17q8sej:2026-12-25:1' });
  });

  it('uses `n` for bulk counters and ignores nonsense amounts', () => {
    expect(plan('list.item-ticked', { n: 12 })).toEqual({ inc: { field: 'itemsTicked', by: 12 } });
    expect(plan('list.item-ticked', {})).toEqual({ inc: { field: 'itemsTicked', by: 1 } });
    expect(plan('list.item-ticked', { n: 0 })).toEqual({});
    expect(plan('list.item-ticked', { n: -3 })).toEqual({});
    expect(plan('chat.message', {})).toEqual({ inc: { field: 'messagesSent', by: 1 } });
  });

  it('formats reward keys and mark ids as documented', () => {
    expect(plan('bottle.opened', { key: 'b7' }).actorGrant?.key).toBe('us:bottle.opened:b7:17q8sej');
    expect(plan('bottle.opened', { key: 'b7' }).mark?.id).toMatch(/^m\.bottle_opened\.[0-9a-z]{14}$/);
    expect(plan('thanks.stamp', {}).actorGrant).toEqual({ feature: 'us-jar', reason: 'Said I saw that', xp: 1, key: 'us:thanks.stamp:17q8sej:2026-12-25:1' });
    expect(plan('first.logged', { key: 'f1' }).raftGrant).toEqual({ feature: 'us-dates', reason: 'Tried something new', xp: 5, key: 'us:first.logged:f1' });
  });
});

describe('kit extensions other modules asked for', () => {
  const day: UsRef = { module: 'us-tide-question', kind: 'day', id: '2026-12-25', title: 'Today' };

  it('falls back to the ref when a once-only kind has no key', () => {
    const p = plan('question.pair', { about: day });
    expect(p.warn).toBeUndefined();
    expect(p.raftGrant?.key).toBe('us:question.pair:us-tide-question.day.2026-12-25');
    expect(p.mark?.id).toBe(markId('question.pair', 'us-tide-question.day.2026-12-25'));
    // a per-day kind is not once-only: the ref only supplies the link and the title
    expect(plan('win.shared', { about: day }).actorGrant?.key).toBe('us:win.shared:17q8sej:2026-12-25:1');
  });

  it('counts question.together and question.pair for the same day once', () => {
    const a = plan('question.together', { about: day, quiet: true });
    const b = plan('question.pair', { about: day });
    expect(a).toEqual({ mark: b.mark });
    expect(tallyNumbers(null, [a.mark!.data]).questionsTogether).toBe(1);
  });

  it('leaves a mark for a milestone, so hasMoment can answer, without raising a number', () => {
    const p = plan('milestone.small', { key: 'fun-pi' });
    expect(p.mark).toEqual({ id: markId('milestone.small', 'fun-pi'), data: { k: 'milestone.small', d: '2026-12-25' } });
    expect(Object.values(tallyNumbers(null, [p.mark!.data])).every((n) => n === 0)).toBe(true);
  });

  it('accepts a finished line as text without nesting it', () => {
    expect(plan('list.packed', { key: 'l1', text: 'packed for Lisbon' }).feed?.text).toBe('packed for Lisbon');
    expect(plan('list.packed', { key: 'l1', text: 'Lisbon' }).feed?.text).toBe('packed for Lisbon');
    expect(plan('squeeze.milestone', { key: '10', text: 'held paws for the 10th time' }).feed?.text).toBe('held paws for the 10th time');
  });

  it('names a treat in the feed, and pays without a line when asked to', () => {
    expect(plan('tab.treat', { text: 'pancakes' }).feed).toMatchObject({ text: 'made it a treat: pancakes', icon: '🎀' });
    expect(plan('tab.treat', {}).feed?.text).toBe('made it a treat');
    expect(plan('win.cheered', {}).feed?.text).toBe('cheered a win');
    const alone = plan('list.run-landed', { noFeed: true });
    expect(alone.feed).toBeUndefined();
    expect(alone.actorGrant).toMatchObject({ shells: 3, xp: 2 });
    expect(alone.inc).toEqual({ field: 'runsLanded', by: 1 });
  });

  it('falls back to the bare line for an empty text', () => {
    expect(plan('shelf.finished-together', { key: 'i1', text: '', about: day }).feed?.text).toBe('finished something together');
  });
});

describe('tallyNumbers', () => {
  it('adds increments and marks per number, and reads missing counters as 0', () => {
    const numbers = tallyNumbers({ ripplesSent: 5, itemsTicked: 40, bogus: 9, datesDone: 'x' }, [
      { k: 'question.pair' }, { k: 'question.pair' }, { k: 'date.done' }, { k: 'bottle.opened' }, { k: 'milestone.reached' },
      { k: 'unknown.kind' }, null, {},
    ]);
    expect(numbers.ripplesSent).toBe(5);
    expect(numbers.itemsTicked).toBe(40);
    expect(numbers.questionsTogether).toBe(2);
    expect(numbers.datesDone).toBe(1);
    expect(numbers.bottlesOpened).toBe(1);
    expect(numbers.raftChecks).toBe(0);
    expect(Object.keys(numbers)).toHaveLength(28);
    expect(tallyNumbers(undefined, []).thanksGiven).toBe(0);
  });
});
