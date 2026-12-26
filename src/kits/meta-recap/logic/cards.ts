// Small shared pieces of the composers: names in lines, trimming, and turning a report into a keepsake.
import type { KeepsakeCard, MemberId, ReactionId, ReportCard, TideReport } from '../types';
import { MODULE_ID, RECAP_CONFIG } from '../config';
import { num, text } from '../strings';
import { rangeLabel } from './dates';
import { compareText } from './hash';

export const TITLE_MAX = 40;
export const LINE_MAX = 110;

/** At most `max` characters, cut at a word and closed with an ellipsis. */
export function clipText(line: string, max: number): string {
  const points = Array.from(line);
  if (points.length <= max) return line;
  const cut = points.slice(0, max - 1).join('');
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.-]+$/, '')}…`;
}

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Fills '{actors}' with current names in alphabetical order, or "We" when nobody can be named. */
export function fillActors(
  line: string,
  actorIds: readonly MemberId[] | undefined,
  names: Readonly<Record<MemberId, string>>,
): string {
  if (!line.includes('{actors}')) return line;
  const known = (actorIds ?? []).map((id) => names[id]).filter((n): n is string => Boolean(n)).sort(compareText);
  return line.split('{actors}').join(known.length > 0 ? joinNames(known) : 'We');
}

export function fillCard(card: ReportCard, names: Readonly<Record<MemberId, string>>): ReportCard {
  const line = fillActors(card.line, card.actorIds, names);
  return line === card.line ? card : { ...card, line };
}

/** One line of a Logbook page. */
export const keepsakeLine = (line: string): string => clipText(line, RECAP_CONFIG.keepsake.lineMax);

/** The number line starts with its figure unless the sentence already says it; a 1 is always said in words. */
function numberLine(card: ReportCard): string {
  if (card.big === undefined || card.big === 1 || card.line.includes(num(card.big))) return card.line;
  return `${num(card.big)} · ${card.line}`;
}

export function toKeepsake(
  report: TideReport,
  names: Readonly<Record<MemberId, string>>,
  reactions: Readonly<Record<MemberId, ReactionId>>,
): KeepsakeCard {
  const moment = fillCard(report.moment, names);
  const number = fillCard(report.number, names);
  const suggestion = fillCard(report.suggestion, names);
  const link = `/report/${report.week}`;
  return {
    kind: 'recap.week',
    id: report.week,
    moduleId: MODULE_ID,
    by: 'raft',
    day: report.reportDay,
    title: text('report.keepsake.title', { range: rangeLabel(report.from, report.to) }),
    lines: [moment.line, numberLine(number), suggestion.line].map(keepsakeLine),
    art: moment.art,
    link,
    data: { v: 1, week: report.week, link, reactions: { ...reactions }, cards: { moment, number, suggestion } },
  };
}
