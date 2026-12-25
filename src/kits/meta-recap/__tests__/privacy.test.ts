import { describe, expect, it } from 'vitest';
import type { RecapFeedItem } from '../types';
import { RECAP_CONFIG } from '../config';
import { composeAshore } from '../logic/ashore';
import { composeReport } from '../logic/compose';
import { composeFirstSeason } from '../logic/firstSeason';
import { deriveGated, findForbiddenPhrases, findMemberLeaks, isReportable } from '../logic/privacy';
import { composeRaftDay } from '../logic/raftday';
import { NOTICES, S } from '../strings';
import { FRESH_QUESTIONS } from '../questions';
import { ANA, BO, ashoreInput, item, raftDayInput, reportInput, seasonInput } from './fixtures';

const HIDDEN = 'party-ember';
const SECRET = 'SECRET';
const excluded: RecapFeedItem[] = [
  ...RECAP_CONFIG.moment.excludeKindPrefixes.map((prefix, i) =>
    item(`x${i}`, { kind: `${prefix}done`, line: `${SECRET} ${prefix}`, moduleId: `mod-secret-${i}`, weight: 3, count: 50 })),
  item('raft-check', { moduleId: 'us-raft-check', line: SECRET, weight: 3 }),
  item('hidden', { moduleId: HIDDEN, line: SECRET, weight: 3, count: 99 }),
];
const ordinary = [
  item('ok1', { actorIds: [ANA, BO], weight: 2 }), item('ok2', { actorIds: [BO], reactions: { [ANA]: 'hug' } }),
  item('gated', { actorIds: [BO], gated: true, weight: 3, moduleId: 'mod-secret-g', line: SECRET, count: 60 }),
];
const games = { 'table-crabs': 'Crabs', [HIDDEN]: SECRET, 'us-raft-check': SECRET, 'mod-secret-g': SECRET };
const outputs = [[], ordinary, excluded, [...excluded, ...ordinary]].flatMap((feed) => [
  composeReport(reportInput({ feed, hiddenModules: [HIDDEN] })),
  composeRaftDay(raftDayInput({ feed, games, hiddenModules: [HIDDEN] })),
  composeAshore(ashoreInput({ feed, hiddenModules: [HIDDEN] })),
]);

describe('what a recap may contain', () => {
  it('never names a member outside of actors and reactions', () => {
    for (const out of outputs) expect(findMemberLeaks(out, [ANA, BO], ['Ana', 'Bo'])).toEqual([]);
  });
  it('the scan itself catches a leak', () => {
    expect(findMemberLeaks({ line: 'Bo played', by: ANA }, [ANA, BO], ['Ana', 'Bo'])).toEqual([ANA, 'Bo']);
  });
  it('drops excluded, hidden and gated items even when the caller passes them', () => {
    for (const out of outputs) {
      expect(JSON.stringify(out)).not.toContain(SECRET);
      expect(JSON.stringify(out)).not.toContain('mod-secret');
      expect(JSON.stringify(out)).not.toContain(HIDDEN);
    }
    const season = composeFirstSeason(seasonInput({ feed: [...excluded, ...ordinary], games, hiddenModules: [HIDDEN] }));
    expect(JSON.stringify(season)).not.toContain(SECRET);
  });
  it('knows a reportable item', () => {
    expect(isReportable(item('a'))).toBe(true);
    expect(isReportable(item('a', { kind: 'gift.arrived' }))).toBe(false);
    expect(isReportable(item('a', { moduleId: HIDDEN }), [HIDDEN])).toBe(false);
  });
  it('derives personal topics from the kind until the feed says so itself', () => {
    expect(deriveGated('goal.done', 1, false)).toBe(true);
    expect(deriveGated('play.solo-best', 1, false)).toBe(true);
    expect(deriveGated('goal.done', 2, false)).toBe(false);
    expect(deriveGated('play.finish', 1, false)).toBe(false);
    expect(deriveGated('care.day', 0, true)).toBe(false);
  });
});

describe('sentences a recap must never say', () => {
  it.each([
    'You missed 4 days', "Sam hasn't opened the report", 'Down from 5 last week', 'Ana played 9 rounds, Sam played 2',
    "It's been 12 days", 'Your best week yet',
  ])('catches "%s"', (line) => {
    expect(findForbiddenPhrases([line], ['Ana', 'Sam'])).toEqual([line]);
  });
  it('finds none in our own words', () => {
    expect(findForbiddenPhrases([...Object.values(S), ...Object.values(NOTICES), ...FRESH_QUESTIONS.map((q) => q.text)])).toEqual([]);
  });
});

describe('logic/', () => {
  it('has no clock, no randomness and no locale', () => {
    const files = import.meta.glob<string>('../logic/*.ts', { query: '?raw', import: 'default', eager: true });
    expect(Object.keys(files).length).toBeGreaterThanOrEqual(8);
    for (const [file, source] of Object.entries(files)) {
      expect(source, file).not.toMatch(/Date\.now|Math\.random|\bIntl\b|toLocale|localeCompare/);
    }
  });
});
