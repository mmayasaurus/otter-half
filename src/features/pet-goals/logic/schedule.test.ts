import { describe, expect, it } from 'vitest';
import type { CareItem } from '@/kits/pet-cove-kit';
import {
  KEEP_LAUNCH, anchorFromCue, anchorSentence, applyPrefill, asSentence, cueFromAnchor, defaultDraft, defaultSchedule, draftFromItem,
  graphemeCount, isSingleEmoji, itemInputFromDraft, sameDraft, sameTitle, scheduleFromDraft, scheduleSummary, scheduleTag,
  tidy, validateGoal,
} from './schedule';
import type { GoalDraft } from './schedule';

const TODAY = '2026-12-25';
const toLink = (module: string, path: string): string => `/f/${module}${path === '/' ? '' : path}`;

function draft(patch: Partial<GoalDraft> = {}): GoalDraft {
  return { ...defaultDraft('me'), title: 'Stretch my back', icon: '🦦', ...patch };
}

function item(patch: Partial<CareItem> = {}): CareItem {
  return {
    id: 'it1', owner: 'me1', mode: 'mine', module: 'pet-goals', title: 'Stretch my back', icon: '🦦', kind: 'goal',
    schedule: { kind: 'daily', part: 'morning' }, share: 'me', createdAt: 1_000, ...patch,
  };
}

describe('validateGoal', () => {
  it('accepts a plain daily goal', () => {
    expect(validateGoal(draft(), TODAY)).toEqual({ ok: true, errors: {} });
  });

  it('needs a name', () => {
    expect(validateGoal(draft({ title: '   ' }), TODAY).errors.title).toBe('Give it a name.');
    expect(validateGoal(draft({ title: 'x'.repeat(61) }), TODAY).ok).toBe(false);
    expect(validateGoal(draft({ title: 'x'.repeat(60) }), TODAY).ok).toBe(true);
  });

  it('needs at least one weekday for "some days"', () => {
    expect(validateGoal(draft({ kind: 'weekdays', weekdays: [] }), TODAY).errors.weekdays).toBe('Pick at least one day.');
    expect(validateGoal(draft({ kind: 'weekdays', weekdays: [3] }), TODAY).ok).toBe(true);
    // the weekday list is ignored for every other cadence
    expect(validateGoal(draft({ kind: 'daily', weekdays: [] }), TODAY).ok).toBe(true);
  });

  it('takes a "just once" date of today or later, or none', () => {
    expect(validateGoal(draft({ kind: 'once', date: '' }), TODAY).ok).toBe(true);
    expect(validateGoal(draft({ kind: 'once', date: TODAY }), TODAY).ok).toBe(true);
    expect(validateGoal(draft({ kind: 'once', date: '2027-01-03' }), TODAY).ok).toBe(true);
    expect(validateGoal(draft({ kind: 'once', date: '2026-12-24' }), TODAY).errors.date).toBe('Pick today or later.');
    expect(validateGoal(draft({ kind: 'once', date: '2026-02-31' }), TODAY).errors.date).toBe('Pick today or later.');
  });

  it('lets an existing goal keep the date it already had', () => {
    expect(validateGoal(draft({ kind: 'once', date: '2026-12-20' }), TODAY, '2026-12-20').ok).toBe(true);
    expect(validateGoal(draft({ kind: 'once', date: '2026-12-21' }), TODAY, '2026-12-20').ok).toBe(false);
  });

  it('limits the tiny version, the cue and the icon', () => {
    expect(validateGoal(draft({ tiny: 'y'.repeat(61) }), TODAY).errors.tiny).toBeTruthy();
    expect(validateGoal(draft({ cue: 'y'.repeat(61) }), TODAY).errors.cue).toBeTruthy();
    expect(validateGoal(draft({ icon: 'ab' }), TODAY).errors.icon).toBe('Pick one emoji.');
    expect(validateGoal(draft({ icon: '' }), TODAY).ok).toBe(true);
  });
});

describe('emoji and text helpers', () => {
  it('recognises exactly one emoji', () => {
    expect(isSingleEmoji('🐚')).toBe(true);
    expect(isSingleEmoji('🧑‍🤝‍🧑')).toBe(true);
    expect(isSingleEmoji('🛋️')).toBe(true);
    expect(isSingleEmoji('🐚🐚')).toBe(false);
    expect(isSingleEmoji('a')).toBe(false);
    expect(isSingleEmoji('7')).toBe(false);
    expect(isSingleEmoji('')).toBe(false);
    expect(graphemeCount('🧑‍🤝‍🧑a')).toBe(2);
  });

  it('tidies and compares titles', () => {
    expect(tidy('  Water   the  plant ')).toBe('Water the plant');
    expect(sameTitle('Drink a glass of water', '  drink a GLASS of  water')).toBe(true);
    expect(sameTitle('Drink water', 'Drink a glass of water')).toBe(false);
  });
});

describe('anchor', () => {
  it('adds and strips the fixed opening', () => {
    expect(anchorFromCue('put the kettle on')).toBe('After I put the kettle on');
    expect(anchorFromCue('  put the  kettle on. ')).toBe('After I put the kettle on');
    expect(anchorFromCue('   ')).toBeUndefined();
    expect(cueFromAnchor('After I put the kettle on')).toBe('put the kettle on');
    expect(cueFromAnchor('after i brush my teeth')).toBe('brush my teeth');
    expect(cueFromAnchor('When the news starts')).toBe('When the news starts');
    expect(cueFromAnchor(undefined)).toBe('');
  });

  it('builds the full sentence', () => {
    expect(anchorSentence('After I put the kettle on', 'Stretch my back')).toBe('After I put the kettle on, I will stretch my back.');
    expect(anchorSentence('After I get home', 'DIY for ten minutes.')).toBe('After I get home, I will DIY for ten minutes.');
    expect(anchorSentence(undefined, 'Stretch')).toBeUndefined();
    expect(anchorSentence('After I wake up', '')).toBe('After I wake up…');
  });
});

describe('scheduleFromDraft', () => {
  it('keeps only the fields the cadence uses', () => {
    expect(scheduleFromDraft(draft({ kind: 'daily', part: 'morning' }))).toEqual({ kind: 'daily', part: 'morning' });
    expect(scheduleFromDraft(draft({ kind: 'weekdays', weekdays: [5, 1, 3, 3] }))).toEqual({ kind: 'weekdays', part: 'any', weekdays: [1, 3, 5] });
    expect(scheduleFromDraft(draft({ kind: 'times-per-week', times: 4, part: 'evening' }))).toEqual({ kind: 'times-per-week', part: 'evening', times: 4 });
    expect(scheduleFromDraft(draft({ kind: 'every-n-days', n: 3 }))).toEqual({ kind: 'every-n-days', part: 'any', n: 3 });
    expect(scheduleFromDraft(draft({ kind: 'once', date: '2027-01-14' }))).toEqual({ kind: 'once', part: 'any', date: '2027-01-14' });
    expect(scheduleFromDraft(draft({ kind: 'once', date: '' }))).toEqual({ kind: 'once', part: 'any' });
  });

  it('stores "whenever" with part any, whatever the form held', () => {
    expect(scheduleFromDraft(draft({ kind: 'anytime', part: 'evening' }))).toEqual({ kind: 'anytime', part: 'any' });
  });

  it('clamps numbers to their limits', () => {
    expect(scheduleFromDraft(draft({ kind: 'times-per-week', times: 9 })).times).toBe(6);
    expect(scheduleFromDraft(draft({ kind: 'times-per-week', times: 0 })).times).toBe(1);
    expect(scheduleFromDraft(draft({ kind: 'every-n-days', n: 1 })).n).toBe(2);
    expect(scheduleFromDraft(draft({ kind: 'every-n-days', n: 99 })).n).toBe(30);
  });

  it('passes an existing times-a-day value through, except for once and whenever', () => {
    expect(scheduleFromDraft(draft({ kind: 'daily' }), 3).perDay).toBe(3);
    expect(scheduleFromDraft(draft({ kind: 'once' }), 3).perDay).toBeUndefined();
    expect(scheduleFromDraft(draft({ kind: 'anytime' }), 3).perDay).toBeUndefined();
    expect(scheduleFromDraft(draft({ kind: 'daily' }), 1).perDay).toBeUndefined();
  });

  it('has a daily default', () => {
    expect(defaultSchedule()).toEqual({ kind: 'daily', part: 'any' });
  });
});

describe('itemInputFromDraft', () => {
  it('maps a new goal the way the spec lists it', () => {
    const input = itemInputFromDraft(
      draft({ tiny: ' One long reach ', cue: 'put the kettle on', areaId: 'body', share: 'me', part: 'morning' }),
      { ownerId: 'me1', toLink, defaultIcon: '🐚' },
    );
    expect(input).toEqual({
      owner: 'me1', mode: 'mine', module: 'pet-goals', title: 'Stretch my back', icon: '🦦', tiny: 'One long reach',
      anchor: 'After I put the kettle on', kind: 'goal', schedule: { kind: 'daily', part: 'morning' }, areaId: 'body',
      launch: undefined, share: 'me', pausedUntil: undefined, archivedAt: undefined,
    });
    expect('id' in input).toBe(false);
  });

  it('flags the item as soon as the partner sees anything', () => {
    const ctx = { ownerId: 'me1', toLink, defaultIcon: '🐚' };
    expect(itemInputFromDraft(draft({ share: 'sky' }), ctx)).toMatchObject({ mode: 'mine-flagged', share: 'sky' });
    expect(itemInputFromDraft(draft({ share: 'full' }), ctx)).toMatchObject({ mode: 'mine-flagged', share: 'full' });
  });

  it('takes kind and link from a launch target', () => {
    const input = itemInputFromDraft(draft({ launchId: 'breath-even' }), { ownerId: 'me1', toLink, defaultIcon: '🐚' });
    expect(input.kind).toBe('breath');
    expect(input.launch).toBe('/f/pet-calm/?tool=breath&pattern=even-tide');
    const checkin = itemInputFromDraft(draft({ launchId: 'checkin' }), { ownerId: 'me1', toLink, defaultIcon: '🐚' });
    expect(checkin).toMatchObject({ kind: 'checkin', launch: '/f/pet-checkin/new' });
  });

  it('falls back to the default icon and drops an empty tiny version and anchor', () => {
    const input = itemInputFromDraft(draft({ icon: '', tiny: '  ', cue: '' }), { ownerId: 'me1', toLink, defaultIcon: '🐚' });
    expect(input.icon).toBe('🐚');
    expect(input.tiny).toBeUndefined();
    expect(input.anchor).toBeUndefined();
  });

  it('keeps id, pause and other untouched fields when editing, and never sends createdAt', () => {
    const existing = item({ pausedUntil: '2026-12-30', schedule: { kind: 'daily', part: 'any', perDay: 3 }, areaId: 'rest' });
    const input = itemInputFromDraft(draft({ title: 'Stretch a bit', areaId: null }), { ownerId: 'me1', existing, toLink, defaultIcon: '🐚' });
    expect(input.id).toBe('it1');
    expect(input.pausedUntil).toBe('2026-12-30');
    expect(input.schedule.perDay).toBe(3);
    expect(input.areaId).toBeUndefined();
    expect(input.title).toBe('Stretch a bit');
    expect('createdAt' in input).toBe(false);
  });

  it('keeps an unknown launch link written by another module, and clears it when asked', () => {
    const existing = item({ launch: '/f/pet-pockets/?jar=1', kind: 'kindness' });
    const d = draftFromItem(existing);
    expect(d.launchId).toBe(KEEP_LAUNCH);
    const kept = itemInputFromDraft(d, { ownerId: 'me1', existing, toLink, defaultIcon: '🐚' });
    expect(kept).toMatchObject({ launch: '/f/pet-pockets/?jar=1', kind: 'kindness' });
    const cleared = itemInputFromDraft({ ...d, launchId: null }, { ownerId: 'me1', existing, toLink, defaultIcon: '🐚' });
    expect(cleared.launch).toBeUndefined();
    expect(cleared.kind).toBe('goal');
  });
});

describe('draftFromItem', () => {
  it('round-trips every schedule kind through the form', () => {
    const schedules: CareItem['schedule'][] = [
      { kind: 'daily', part: 'morning' },
      { kind: 'weekdays', part: 'any', weekdays: [1, 3, 5] },
      { kind: 'times-per-week', part: 'evening', times: 4 },
      { kind: 'every-n-days', part: 'afternoon', n: 5 },
      { kind: 'once', part: 'any', date: '2027-01-14' },
      { kind: 'once', part: 'any' },
      { kind: 'anytime', part: 'any' },
    ];
    for (const schedule of schedules) {
      const existing = item({ schedule, tiny: 'Roll my shoulders', anchor: 'After I wake up', areaId: 'body', launch: '/f/pet-calm/?tool=release', kind: 'release', mode: 'mine-flagged', share: 'full' });
      const d = draftFromItem(existing);
      const back = itemInputFromDraft(d, { ownerId: 'me1', existing, toLink, defaultIcon: '🐚' });
      expect(back.schedule).toEqual(schedule);
      expect(back).toMatchObject({ tiny: 'Roll my shoulders', anchor: 'After I wake up', areaId: 'body', launch: '/f/pet-calm/?tool=release', kind: 'release', share: 'full', mode: 'mine-flagged' });
      expect(d.cue).toBe('wake up');
      expect(d.launchId).toBe('release');
    }
  });

  it('ignores an area id it does not know', () => {
    expect(draftFromItem(item({ areaId: 'garden' })).areaId).toBeNull();
  });
});

describe('applyPrefill', () => {
  it('fills known fields and ignores unknown or malformed ones', () => {
    const d = applyPrefill(defaultDraft('sky'), {
      title: '  Name   one feeling ', icon: '🫧', tiny: 'Pick the nearest word', anchor: 'After I sit down', area: 'mind',
      part: 'evening', launch: 'checkin', kind: 'times-per-week', nonsense: 'x',
    });
    expect(d).toMatchObject({
      title: 'Name one feeling', icon: '🫧', tiny: 'Pick the nearest word', cue: 'sit down', areaId: 'mind', part: 'evening',
      launchId: 'checkin', kind: 'times-per-week', share: 'sky',
    });
    const bad = applyPrefill(defaultDraft(), { icon: 'abc', area: 'garden', part: 'noon', launch: 'teleport', kind: 'goal' });
    expect(bad).toEqual(defaultDraft());
  });

  it('accepts a launch given as a deep link and cuts over-long text', () => {
    expect(applyPrefill(defaultDraft(), { launch: '/f/pet-calm/?tool=grounding' }).launchId).toBe('grounding');
    expect(applyPrefill(defaultDraft(), { title: 'z'.repeat(90) }).title).toHaveLength(60);
  });
});

describe('sameDraft', () => {
  it('ignores stray whitespace and fields the cadence does not use', () => {
    expect(sameDraft(draft(), draft({ title: ' Stretch  my back ' }))).toBe(true);
    expect(sameDraft(draft({ kind: 'daily', times: 2 }), draft({ kind: 'daily', times: 5 }))).toBe(true);
    expect(sameDraft(draft(), draft({ share: 'full' }))).toBe(false);
    expect(sameDraft(draft(), draft({ kind: 'anytime' }))).toBe(false);
  });
});

describe('scheduleSummary', () => {
  it('covers every schedule kind', () => {
    expect(scheduleSummary({ kind: 'daily' })).toBe('Every day');
    expect(scheduleSummary({ kind: 'weekdays', weekdays: [1, 3, 5] })).toBe('Mon, Wed, Fri');
    expect(scheduleSummary({ kind: 'weekdays', weekdays: [0, 6] })).toBe('Sat, Sun');
    expect(scheduleSummary({ kind: 'weekdays', weekdays: [5, 4, 3, 2, 1] })).toBe('Mon to Fri');
    expect(scheduleSummary({ kind: 'weekdays', weekdays: [0, 1, 2, 3, 4, 5, 6] })).toBe('Every day');
    expect(scheduleSummary({ kind: 'times-per-week', times: 3 })).toBe('3 times a week');
    expect(scheduleSummary({ kind: 'times-per-week', times: 1 })).toBe('Once a week');
    expect(scheduleSummary({ kind: 'every-n-days', n: 3 })).toBe('Every 3 days');
    expect(scheduleSummary({ kind: 'every-n-days', n: 2 })).toBe('Every other day');
    expect(scheduleSummary({ kind: 'once' })).toBe('Once');
    expect(scheduleSummary({ kind: 'once', date: '2027-01-14' })).toBe('Once, on 14 Jan');
    expect(scheduleSummary({ kind: 'anytime', part: 'evening' })).toBe('Whenever');
  });

  it('adds the part of day and a times-a-day suffix', () => {
    expect(scheduleSummary({ kind: 'daily', part: 'morning' })).toBe('Every day · morning');
    expect(scheduleSummary({ kind: 'daily', part: 'any' })).toBe('Every day');
    expect(scheduleSummary({ kind: 'daily', part: 'evening', perDay: 3 })).toBe('Every day · evening · 3 a day');
    expect(scheduleSummary({ kind: 'daily', perDay: 1 })).toBe('Every day');
  });
});

describe('scheduleTag', () => {
  it('gives the short lower-case form for idea cards', () => {
    expect(scheduleTag({ kind: 'daily' })).toBe('every day');
    expect(scheduleTag({ kind: 'times-per-week', times: 3 })).toBe('3 a week');
    expect(scheduleTag({ kind: 'times-per-week', times: 1 })).toBe('once a week');
    expect(scheduleTag({ kind: 'every-n-days', n: 2 })).toBe('every 2 days');
    expect(scheduleTag({ kind: 'weekdays', weekdays: [1, 2, 3, 4, 5] })).toBe('Mon to Fri');
    expect(scheduleTag({ kind: 'weekdays', weekdays: [2, 4] })).toBe('Tue, Thu');
    expect(scheduleTag({ kind: 'once' })).toBe('once');
    expect(scheduleTag({ kind: 'anytime' })).toBe('whenever');
  });
});

describe('asSentence', () => {
  it('ends a sentence once', () => {
    expect(asSentence('One note')).toBe('One note.');
    expect(asSentence('Food, rest, or company?')).toBe('Food, rest, or company?');
    expect(asSentence(' Say "hello!" ')).toBe('Say "hello!"');
  });
});

describe('a date in another year', () => {
  it('says which', () => {
    expect(scheduleSummary({ kind: 'once', date: '2027-12-01' }, '2026-12-26')).toBe('Once, on 1 Dec 2027');
    expect(scheduleSummary({ kind: 'once', date: '2027-12-01' }, '2027-01-02')).toBe('Once, on 1 Dec');
  });
});
