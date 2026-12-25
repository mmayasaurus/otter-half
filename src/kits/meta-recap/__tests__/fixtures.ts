import type { AshoreInput, FirstSeasonInput, RaftDayInput, RecapFeedItem, ReportInput } from '../types';
import { addDays } from '../logic/dates';
import { noon } from '../testing/fake';

export const ANA = 'm-ana';
export const BO = 'm-bo';
export const NAMES = { [ANA]: 'Ana', [BO]: 'Bo' };
export const DAYS = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays('2026-12-20', n));

export function item(id: string, patch: Partial<RecapFeedItem> = {}): RecapFeedItem {
  const actorIds = patch.actorIds ?? [];
  return {
    id, at: noon('2026-12-22'), kind: 'play.finish', moduleId: 'table-crabs', line: '{actors} finished a round of Crabs',
    count: 1, weight: 1, raft: actorIds.length === 0, reactions: {}, gated: false, ...patch, actorIds,
  };
}

export function reportInput(patch: Partial<ReportInput> = {}): ReportInput {
  return {
    raftId: 'raft-1', week: '2026-W52', reportDay: '2026-12-27', days: DAYS, members: [ANA, BO], feed: [],
    marks: ['none', 'one', 'both', 'none', 'both', 'none', 'ashore'], numbers: { 'together-days': 7 }, prevNumbers: null,
    history: { numbers: [], suggestions: [], moments: [] }, suggestions: [], features: [], hiddenModules: [], season: null,
    ...patch,
  };
}

export function raftDayInput(patch: Partial<RaftDayInput> = {}): RaftDayInput {
  return {
    raftId: 'raft-1', month: '2027-01', day: '2027-01-05', n: 1, members: [ANA, BO], feed: [], togetherDays: 12,
    games: { 'table-crabs': 'Crabs', 'word-foam': 'Foam' }, hiddenModules: [], favourite: null,
    question: { id: 'q7', text: 'What did the tide bring us?' }, ...patch,
  };
}

export function ashoreInput(patch: Partial<AshoreInput> = {}): AshoreInput {
  return { memberId: ANA, today: '2027-01-05', feed: [], waiting: null, unopenedReport: null, fresh: [], suggestion: null, ...patch };
}

export function seasonInput(patch: Partial<FirstSeasonInput> = {}): FirstSeasonInput {
  return {
    raftId: 'raft-1', day: '2027-03-01', members: [ANA, BO], names: NAMES, togetherDays: 61, bondLevel: 20, feed: [],
    games: { 'table-crabs': 'Crabs' }, hiddenModules: [], ...patch,
  };
}
