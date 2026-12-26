import { describe, expect, it } from 'vitest';
import type { RecapFeature, ReportHistory, SuggestionCandidate } from '../types';
import { DEFAULT_LINKS, NUMBER_SOURCES, RECAP_CONFIG } from '../config';
import { fillCard, toKeepsake } from '../logic/cards';
import { composeReport, pickNumber, pickSuggestion, roundAtOrBelow, scoreMoment, weekHasActivity } from '../logic/compose';
import { ANA, BO, NAMES, item, reportInput } from './fixtures';

const EMPTY: ReportHistory = { numbers: [], suggestions: [], moments: [] };
const feature = (id: string, minutes?: [number, number]): RecapFeature => ({ id, title: `The ${id}`, game: true, link: `/f/${id}`, minutes });
const crate = (n: number): SuggestionCandidate => ({ cls: 'crate', ref: `crate:${n}`, vars: { title: `Crate ${n}` }, link: '/crates' });

describe('scoreMoment', () => {
  const both = [ANA, BO];
  it('puts things done together above things done alone', () => {
    const raft = scoreMoment(item('a'), both)!;
    const solo = scoreMoment(item('b', { actorIds: [ANA], weight: 2 }), both)!;
    expect(raft).toBe(250);
    expect(solo).toBe(200);
  });
  it('never takes ordinary solo activity, unless the partner reacted', () => {
    expect(scoreMoment(item('a', { actorIds: [ANA] }), both)).toBeNull();
    expect(scoreMoment(item('a', { actorIds: [ANA], reactions: { [ANA]: 'heart' } }), both)).toBeNull();
    expect(scoreMoment(item('a', { actorIds: [ANA], reactions: { [BO]: 'heart' } }), both)).toBe(140);
  });
  it('never takes a gated item', () => {
    expect(scoreMoment(item('a', { actorIds: [ANA], weight: 3, gated: true, reactions: { [BO]: 'hug' } }), both)).toBeNull();
  });
  it('gives repeats a small, capped bonus', () => {
    expect(scoreMoment(item('a', { count: 4 }), both)).toBe(262);
    expect(scoreMoment(item('a', { count: 90 }), both)).toBe(268);
  });
  it('counts everything as together on a Raft of one', () => {
    expect(scoreMoment(item('a', { actorIds: [ANA] }), [ANA])).toBe(250);
  });
});

describe('the moment card', () => {
  it('takes the best item and links to it', () => {
    const feed = [item('solo', { actorIds: [ANA], weight: 2 }), item('pair', { actorIds: [BO, ANA] }), item('old')];
    const { moment, kind } = composeReport(reportInput({ feed, history: { ...EMPTY, moments: ['old'] } }));
    expect(kind).toBe('full');
    expect(moment).toMatchObject({ ref: 'pair', actorIds: [ANA, BO], link: '/wake?at=pair', key: 'moment.feed', scene: 'ripple' });
    expect(moment.line).toContain('{actors}');
    expect(fillCard(moment, NAMES).line).toBe('Ana and Bo finished a round of Crabs');
    expect(fillCard({ ...moment, actorIds: [] }, NAMES).line).toBe('We finished a round of Crabs');
    expect(fillCard({ ...moment, actorIds: ['gone'] }, NAMES).line).toBe('We finished a round of Crabs');
  });
  it('fills the count into the line for many', () => {
    const { moment } = composeReport(reportInput({ feed: [item('a', { count: 3, lineMany: '{actors} finished {n} rounds of Crabs' })] }));
    expect(moment.line).toBe('{actors} finished 3 rounds of Crabs');
  });
  it('is quiet but whole when nothing qualifies', () => {
    const lit = composeReport(reportInput({ feed: [item('solo', { actorIds: [ANA] })] }));
    expect(lit.kind).toBe('quiet');
    expect(lit.moment).toMatchObject({ key: 'moment.both-day', scene: 'calm', link: '/' });
    expect(lit.moment.line).toContain('Thursday'); // the latest day with both
    expect(lit.number.key).toBe('number.together-days.plain');
    expect(lit.suggestion.line).not.toBe('');
    const calm = composeReport(reportInput({ marks: ['none', 'one', 'none', 'none', 'none', 'none', 'none'] }));
    expect(calm.moment.key).toBe('moment.calm');
    expect(calm.moment.link).toBeUndefined();
  });
});

describe('weekHasActivity', () => {
  const none = ['none', 'none', 'none', 'none', 'none', 'none', 'ashore'] as const;
  it('needs a reportable item or a lit day', () => {
    expect(weekHasActivity({ feed: [], marks: none })).toBe(false);
    expect(weekHasActivity({ feed: [item('a', { kind: 'gift.arrived' })], marks: none })).toBe(false);
    expect(weekHasActivity({ feed: [item('a')], marks: none })).toBe(true);
    expect(weekHasActivity({ feed: [], marks: ['one'] })).toBe(true);
  });
});

describe('pickNumber', () => {
  it('finds round numbers', () => {
    expect([4, 5, 24, 364, 365, 499, 612, 730, 799, 800].map(roundAtOrBelow)).toEqual([0, 5, 10, 300, 365, 400, 600, 730, 730, 800]);
  });
  it('celebrates the largest round number passed', () => {
    expect(pickNumber({ 'together-days': 3, rounds: 27 }, { 'together-days': 2, rounds: 8 }, EMPTY, 's')).toEqual({
      id: 'rounds', variant: 'past', r: 25,
    });
  });
  it('has words of its own for landing on a round number, for every source', () => {
    for (const { id } of NUMBER_SOURCES) {
      const report = composeReport(reportInput({ numbers: { [id]: 10 }, prevNumbers: { reports: 1, [id]: 9 } }));
      expect(report.number).toMatchObject({ ref: id, big: 10, key: `number.${id}.exact` });
      expect(report.number.line).toMatch(/\b10\b/);
      expect(report.number.line).not.toMatch(/past|came and went|slipped|behind|somewhere|along the way/i);
      expect(pickNumber({ [id]: 11 }, { [id]: 9 }, EMPTY, 's')).toEqual({ id, variant: 'past', r: 10 });
    }
    const fifth = composeReport(reportInput({ numbers: { reports: 5 }, prevNumbers: { reports: 4 } }));
    expect(fifth.number).toMatchObject({ key: 'number.reports.exact', big: 5 });
  });
  it('does not celebrate a counter that only just started to be read', () => {
    expect(pickNumber({ reactions: 240 }, { reactions: 0 }, EMPTY, 's')).toEqual({ id: 'reactions', variant: 'plain' });
  });
  it('has no "past" without an earlier report', () => {
    expect(pickNumber({ 'together-days': 30 }, null, EMPTY, 's')).toEqual({ id: 'together-days', variant: 'plain' });
  });
  it('rotates away from recent sources when nothing moved', () => {
    const same = { 'together-days': 30, questions: 12, rounds: 9, 'paw-holds': 4 };
    const pick = pickNumber(same, same, { ...EMPTY, numbers: ['together-days', 'questions', 'rounds'] }, 's');
    expect(pick).toEqual({ id: 'paw-holds', variant: 'plain' });
  });
  it('uses the line for one, and skips a Bond level of 1', () => {
    expect(pickNumber({ 'bond-level': 1, reports: 1 }, null, EMPTY, 's')).toEqual({ id: 'reports', variant: 'one' });
  });
  it('always shows the total', () => {
    const report = composeReport(reportInput({ numbers: { rounds: 1250 }, prevNumbers: { rounds: 1190 } }));
    expect(report.number).toMatchObject({ big: 1250, key: 'number.rounds.past', ref: 'rounds', title: 'Rounds side by side' });
    expect(report.number.line).toContain('1,200');
    expect(report.snapshot.rounds).toBe(1250);
    expect(report.snapshot.reports).toBe(1);
  });
});

describe('pickSuggestion', () => {
  it('goes by class weight', () => {
    const date: SuggestionCandidate = { cls: 'date-idea', ref: 'date-idea:1', vars: {}, link: '/x' };
    expect(pickSuggestion([date, crate(1)], EMPTY, 's').ref).toBe('crate:1');
  });
  it('does not repeat a recent ref or the previous class', () => {
    const cands: SuggestionCandidate[] = [
      { cls: 'feature', ref: 'feature:a', vars: { title: 'A' }, link: '/f/a' },
      { cls: 'feature', ref: 'feature:b', vars: { title: 'B' }, link: '/f/b' },
      { cls: 'date-idea', ref: 'date-idea:1', vars: {}, link: '/x' },
    ];
    const history = { ...EMPTY, suggestions: [{ cls: 'feature' as const, ref: 'feature:a' }] };
    expect(pickSuggestion(cands, history, 's').ref).toBe('date-idea:1');
  });
  it('lets crates and days follow each other', () => {
    const history = { ...EMPTY, suggestions: [{ cls: 'crate' as const, ref: 'crate:1' }] };
    expect(pickSuggestion([crate(1), crate(2)], history, 's').ref).toBe('crate:2');
  });
  it('takes one season step when two sources offer the same', () => {
    const step = (ref: string): SuggestionCandidate => ({ cls: 'season-step', ref, vars: { path: 'Tidewater' }, link: '/almanac/paths' });
    const [mine, theirs] = [step('season-step:a'), step('step:b')];
    const history = { ...EMPTY, suggestions: [{ cls: 'day' as const, ref: 'season-step:a' }] };
    expect(pickSuggestion([theirs, mine], history, 's').cls).toBe('evergreen');
  });
  it('falls back to an evergreen idea with a shell link', () => {
    const { suggestion } = composeReport(reportInput());
    expect(suggestion.key).toBe('suggest.evergreen');
    expect(Object.values(DEFAULT_LINKS)).toContain(suggestion.link);
  });
  it('links each evergreen line to its own screen', () => {
    for (let i = 0; i < 40; i++) {
      const { suggestion } = composeReport(reportInput({ raftId: `raft-${i}` }));
      if (suggestion.line.includes('Logbook')) expect(suggestion.link).toBe('/logbook');
      if (suggestion.line.includes('Almanac')) expect(suggestion.link).toBe('/almanac');
    }
  });
  it('skips features used this week and never prints an empty length', () => {
    const features = [feature('table-crabs', [5, 10]), feature('word-foam')];
    for (let i = 0; i < 20; i++) {
      const { suggestion } = composeReport(reportInput({ raftId: `raft-${i}`, feed: [item('a')], features }));
      expect(suggestion.ref).toBe('feature:word-foam');
      expect(suggestion.line).not.toMatch(/[{}]/);
    }
  });
  it('speaks to one otter on a Raft of one, and leaves out what needs two', () => {
    const features = [{ ...feature('table-crabs', [5, 10]), needsPartner: true }, feature('word-foam', [5, 10])];
    for (let i = 0; i < 20; i++) {
      const { suggestion } = composeReport(reportInput({ raftId: `raft-${i}`, members: [ANA], features }));
      expect(suggestion.ref).toBe('feature:word-foam');
      expect(suggestion.line).not.toMatch(/both|together|side by side/i);
      const idea = composeReport(reportInput({ raftId: `raft-${i}`, members: [ANA] })).suggestion;
      expect(idea.line).not.toMatch(/both|Paw Hold|back through the Logbook together/);
    }
  });
  it('uses an evergreen line when a candidate misses its variables', () => {
    const { suggestion } = composeReport(reportInput({ suggestions: [{ cls: 'season-step', ref: 'season-step:1', vars: {}, link: '/almanac' }] }));
    expect(suggestion.key).toBe('suggest.evergreen');
  });
});

describe('composeReport', () => {
  const full = reportInput({
    feed: [item('a'), item('b', { actorIds: [ANA, BO] }), item('c', { weight: 3, moduleId: 'us-lists' }), item('d', { count: 4 })],
    suggestions: [crate(1), crate(2), crate(3)],
    features: [feature('word-foam'), feature('word-kelp')],
    numbers: { rounds: 12, questions: 12, 'paw-holds': 3 },
  });
  it('is the same on both phones, whatever the order', () => {
    const a = composeReport(full);
    const flipped = composeReport({
      ...full,
      feed: [...full.feed].reverse(),
      suggestions: [...full.suggestions].reverse(),
      features: [...full.features].reverse(),
      members: [...full.members].reverse(),
      numbers: Object.fromEntries(Object.entries(full.numbers).reverse()),
    });
    expect(flipped).toEqual(a);
    expect(JSON.stringify(flipped)).toBe(JSON.stringify(a));
    for (let i = 0; i < 1000; i++) expect(JSON.stringify(composeReport(full))).toBe(JSON.stringify(a));
  });
  it('does not touch its input', () => {
    const before = JSON.stringify(full);
    composeReport(full);
    expect(JSON.stringify(full)).toBe(before);
  });
  it('works for a Raft of one and caps a busy week', () => {
    const feed = Array.from({ length: 900 }, (_, i) => item(`i${i}`, { actorIds: [ANA], moduleId: `m-${i % 60}`, at: i }));
    const report = composeReport(reportInput({ members: [ANA], feed }));
    expect(report.kind).toBe('full');
    expect(report.modules).toHaveLength(RECAP_CONFIG.weekly.maxModules);
  });
  it('keeps every card inside its limits', () => {
    const long = 'word '.repeat(60);
    const report = composeReport(reportInput({ feed: [item('a', { line: long })], suggestions: [{ cls: 'day', ref: 'day:1', vars: { label: long, weekday: 'Monday' }, link: '/' }] }));
    for (const card of [report.moment, report.number, report.suggestion]) {
      expect(card.title.length).toBeLessThanOrEqual(40);
      expect(card.line.length).toBeLessThanOrEqual(110);
    }
  });
});

describe('toKeepsake', () => {
  it('presses the three lines with names and both reactions', () => {
    const report = composeReport(reportInput({ feed: [item('a', { actorIds: [ANA, BO] })] }));
    const card = toKeepsake(report, NAMES, { [ANA]: 'heart', [BO]: 'wow' });
    expect(card).toMatchObject({ kind: 'recap.week', id: '2026-W52', day: '2026-12-27', by: 'raft', title: 'Tide Report · 20 to 26 December', link: '/report/2026-W52' });
    expect(card.lines).toHaveLength(3);
    expect(card.lines[0]).toBe('Ana and Bo finished a round of Crabs');
    expect(card.lines[1]).toContain('7');
    expect(card.data).toMatchObject({ v: 1, reactions: { [ANA]: 'heart', [BO]: 'wow' } });
    expect(card.title.length).toBeLessThanOrEqual(RECAP_CONFIG.keepsake.titleMax);
    expect(JSON.stringify(card.data).length).toBeLessThan(4000);
  });
  it('does not put a figure before a line that says "one" or "first"', () => {
    const report = composeReport(reportInput({ numbers: { 'together-days': 1 } }));
    expect(report.number.key).toBe('number.together-days.one');
    expect(toKeepsake(report, NAMES, {}).lines[1]).toBe(report.number.line);
  });
  it('fits the longest possible range into the title', () => {
    const report = { ...composeReport(reportInput()), from: '2027-09-28', to: '2027-10-04' };
    expect(toKeepsake(report, NAMES, {}).title.length).toBeLessThanOrEqual(RECAP_CONFIG.keepsake.titleMax);
  });
});
