// First Season Together (spec 4.8): a one-off page for the Logbook, names filled in when it is made.
import type { FirstSeasonInput, KeepsakeCard } from '../types';
import { FIRST_SEASON_ID, MODULE_ID, RECAP_CONFIG } from '../config';
import { bank, text } from '../strings';
import { fillActors, keepsakeLine } from './cards';
import { feedLine, reactionCount } from './compose';
import { compareSeeded, pickFrom } from './hash';
import { isReportable } from './privacy';
import { mostPlayedTogether } from './raftday';

const MILESTONES_MAX = 3;

export function composeFirstSeason(input: FirstSeasonInput): KeepsakeCard {
  const seed = `${input.raftId}|${FIRST_SEASON_ID}`;
  const top: string[] = [];
  const n = Math.floor(input.togetherDays);
  if (n >= 1) top.push(n === 1 ? text('season.together.one') : text('season.together.many', { n }));
  if (input.bondLevel >= 1) top.push(text('season.bond', { n: Math.floor(input.bondLevel) }));

  const end: string[] = [];
  const since = input.gamesSince ?? -Infinity;
  const recent = input.feed.filter((item) => item.at >= since);
  const game = mostPlayedTogether(recent, input.members, input.games, input.hiddenModules, seed);
  if (game) end.push(text('season.game', { title: game.title }));
  end.push(pickFrom(bank('season.close'), seed, 'close'));

  // A Logbook page holds six lines, so the milestones take whatever room the other lines leave (at most three).
  const room = Math.min(MILESTONES_MAX, RECAP_CONFIG.keepsake.maxLines - top.length - end.length);
  const milestones = input.feed
    .filter((item) => item.weight === 3 && !item.gated && isReportable(item, input.hiddenModules))
    .sort((a, b) => reactionCount(b) - reactionCount(a) || compareSeeded(seed, a.id, b.id))
    .slice(0, room)
    .map((item) => fillActors(feedLine(item), item.raft ? [] : item.actorIds, input.names));

  return {
    kind: 'recap.first-season',
    id: FIRST_SEASON_ID,
    moduleId: MODULE_ID,
    by: 'raft',
    day: input.day,
    title: text('season.title'),
    lines: [...top, ...milestones, ...end].map(keepsakeLine),
    art: '🎐',
    link: `/report/${FIRST_SEASON_ID}`,
  };
}
