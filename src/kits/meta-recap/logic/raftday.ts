// The monthly Raft Day card (spec 4.8): what is there, never what is not.
import type { MemberId, RaftDayCardData, RaftDayInput, RaftDayRow, RecapFeedItem } from '../types';
import { FRESH_QUESTIONS, type FreshQuestion } from '../questions';
import { text } from '../strings';
import { LINE_MAX, clipText } from './cards';
import { bestBy, compareSeeded } from './hash';
import { isReportable, isTogether } from './privacy';

/** The game the pair finished together most often, by summed counts; null when there is none. */
export function mostPlayedTogether(
  feed: readonly RecapFeedItem[],
  members: readonly MemberId[],
  games: Readonly<Record<string, string>>,
  hiddenModules: readonly string[],
  seed: string,
): { moduleId: string; title: string } | null {
  const totals = new Map<string, number>();
  for (const item of feed) {
    if (item.gated || !Object.prototype.hasOwnProperty.call(games, item.moduleId)) continue;
    if (!isReportable(item, hiddenModules) || !isTogether(item, members)) continue;
    totals.set(item.moduleId, (totals.get(item.moduleId) ?? 0) + Math.max(1, item.count));
  }
  const best = bestBy([...totals], (e) => e[1], (e) => e[0], seed);
  return best ? { moduleId: best[0], title: games[best[0]] } : null;
}

/** The next question in this Raft's own order: never used first, then the least used. */
export function nextFreshQuestion(raftId: string, usedIds: readonly string[]): FreshQuestion {
  const uses = new Map<string, number>();
  for (const id of usedIds) uses.set(id, (uses.get(id) ?? 0) + 1);
  return [...FRESH_QUESTIONS].sort(
    (a, b) => (uses.get(a.id) ?? 0) - (uses.get(b.id) ?? 0) || compareSeeded(`${raftId}|fresh`, a.id, b.id),
  )[0];
}

export function raftDayTitle(n: number): string {
  if (n % 12 !== 0) return text('raftday.title', { n });
  const years = n / 12;
  return years === 1 ? text('raftday.year.one') : text('raftday.year.many', { years });
}

export function composeRaftDay(input: RaftDayInput): RaftDayCardData {
  const seed = `${input.raftId}|${input.month}`;
  const rows: RaftDayRow[] = [];
  if (input.togetherDays >= 1) {
    rows.push({
      key: 'together',
      label: text('raftday.row.together.label'),
      text: text('raftday.row.together.text', { n: Math.floor(input.togetherDays) }),
      link: '/logbook/numbers',
    });
  }
  const game = mostPlayedTogether(input.feed, input.members, input.games, input.hiddenModules, seed);
  if (game) {
    rows.push({ key: 'game', label: text('raftday.row.game.label'), text: game.title, link: `/f/${game.moduleId}` });
  }
  if (input.favourite) {
    rows.push({
      key: 'kept-question',
      label: text('raftday.row.kept-question.label'),
      text: `“${clipText(input.favourite.text, LINE_MAX)}”`,
      ...(input.favourite.link ? { link: input.favourite.link } : {}),
    });
  }
  const { id, text: question } = nextFreshQuestion(input.raftId, input.usedQuestionIds);
  return { month: input.month, day: input.day, n: input.n, title: raftDayTitle(input.n), rows, question: { id, text: question } };
}
