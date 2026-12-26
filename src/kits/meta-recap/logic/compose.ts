// The weekly Tide Report: one moment, one number, one suggestion (spec 4.3 to 4.6). Pure and total: the same input
// in any order gives the same report on both phones, and there is no clock and no randomness in here.
import type {
  MemberId, RecapFeedItem, RecapLinks, ReportCard, ReportHistory, ReportInput, SceneId, SuggestionCandidate,
  SuggestionClass, TideReport,
} from '../types';
import { DEFAULT_LINKS, NUMBER_SOURCES, RECAP_CONFIG } from '../config';
import { bank, bankFor, fillVars, text, usableBank, type StringKey } from '../strings';
import { LINE_MAX, TITLE_MAX, clipText } from './cards';
import { weekdayName } from './dates';
import { bestBy, compareText, pickFrom } from './hash';
import { isReportable, isTogether } from './privacy';

const CFG = RECAP_CONFIG;

/** False = nothing happened that a recap may mention, so the week is skipped without a word. */
export function weekHasActivity(input: Pick<ReportInput, 'feed' | 'marks'>): boolean {
  return input.feed.some((item) => isReportable(item)) || input.marks.some((m) => m === 'one' || m === 'both');
}

export function reactionCount(item: RecapFeedItem): number {
  return Object.keys(item.reactions).length;
}

// ---- card one ---------------------------------------------------------------------------------------------------

/** null = never the moment of the week: a gated item, or one partner's ordinary solo activity. */
export function scoreMoment(item: RecapFeedItem, members: readonly MemberId[]): number | null {
  if (item.gated) return null;
  const c = CFG.moment;
  const together = members.length === 1 || isTogether(item, members);
  const partnerNoticed = item.actorIds.length === 1 && Object.keys(item.reactions).some((m) => m !== item.actorIds[0]);
  if (!together && !partnerNoticed && item.weight < c.soloMinWeight) return null;
  return (
    item.weight * c.weight +
    (together ? c.together : 0) +
    reactionCount(item) * c.reaction +
    (item.count > 1 ? Math.min(item.count, c.repeatCap) * c.repeat : 0)
  );
}

/** The feed line of an item with its count filled and '{actors}' left in place. */
export function feedLine(item: RecapFeedItem): string {
  const line = item.count > 1 && item.lineMany ? fillVars(item.lineMany, { n: item.count }) : item.line;
  return clipText(line, LINE_MAX);
}

function momentCard(input: ReportInput, feed: readonly RecapFeedItem[], seed: string, links: RecapLinks): ReportCard | null {
  const scored = feed
    .filter((item) => !input.history.moments.includes(item.id))
    .map((item) => ({ item, score: scoreMoment(item, input.members) }))
    .filter((x): x is { item: RecapFeedItem; score: number } => x.score !== null);
  const best = bestBy(scored, (x) => x.score, (x) => x.item.id, seed)?.item;
  if (!best) return null;
  return {
    slot: 'moment',
    scene: 'ripple',
    key: 'moment.feed',
    title: pickFrom(bank('moment.title'), seed, 'moment.title'),
    line: feedLine(best),
    art: best.icon ?? '🌊',
    link: `${links.wake}?at=${encodeURIComponent(best.id)}`,
    ref: best.id,
    actorIds: best.raft ? [] : [...best.actorIds].sort(compareText),
  };
}

function quietMoment(input: ReportInput, seed: string, links: RecapLinks): ReportCard {
  const title = pickFrom(bank('moment.title'), seed, 'moment.title');
  const lastBoth = input.days[input.marks.lastIndexOf('both')];
  if (lastBoth !== undefined) {
    const line = fillVars(pickFrom(bank('moment.both-day'), seed, 'moment.line'), { weekday: weekdayName(lastBoth) });
    return { slot: 'moment', scene: 'calm', key: 'moment.both-day', title, line, art: '🦦', link: links.home };
  }
  return {
    slot: 'moment', scene: 'calm', key: 'moment.calm', title, line: pickFrom(bank('moment.calm'), seed, 'moment.line'), art: '🌊',
  };
}

// ---- card two ---------------------------------------------------------------------------------------------------

/** The largest round number at or below a value; 0 when there is none. */
export function roundAtOrBelow(value: number): number {
  const c = CFG.number;
  const last = c.rounds[c.rounds.length - 1];
  let best = 0;
  for (const r of c.rounds) if (r <= value) best = r;
  if (value > last) best = Math.max(best, Math.floor(value / c.roundStepAbove) * c.roundStepAbove);
  if (value >= c.yearStep) best = Math.max(best, Math.floor(value / c.yearStep) * c.yearStep);
  return best;
}

const wholeNumber = (n: number | undefined): number => (Number.isFinite(n) ? Math.max(0, Math.floor(n as number)) : 0);

/** 'exact' lands on a round number (every fifth report does), 'past' went beyond one since the last report. */
export function pickNumber(
  numbers: Readonly<Record<string, number>>,
  prevNumbers: Readonly<Record<string, number>> | null,
  history: ReportHistory,
  seed: string,
): { id: string; variant: 'one' | 'exact' | 'past' | 'plain'; r?: number } {
  const c = CFG.number;
  const rated = NUMBER_SOURCES.map((s) => {
    const value = wholeNumber(numbers[s.id]);
    const prev = prevNumbers?.[s.id];
    const round = roundAtOrBelow(value);
    // A total of 0 may also be one nobody counted yet, so what comes after it is not a round number passed.
    const crossed = prev !== undefined && prev > 0 && round > prev;
    const moved = prev !== undefined && value > prev;
    const score =
      (crossed ? c.crossed : 0) + (moved ? c.moved : 0) + (history.numbers.includes(s.id) ? 0 : c.fresh) + s.base;
    return { id: s.id as string, eligible: value >= s.min, value, crossed, round, score };
  }).filter((s) => s.eligible);
  const best = bestBy(rated, (s) => s.score, (s) => s.id, seed);
  if (!best) return { id: 'reports', variant: 'one' };
  if (best.value === 1) return { id: best.id, variant: 'one' };
  if (!best.crossed) return { id: best.id, variant: 'plain' };
  return { id: best.id, variant: best.round === best.value ? 'exact' : 'past', r: best.round };
}

const NUMBER_LINKS: Readonly<Record<string, string>> = { 'bond-level': '/purse', reports: '/report', kept: '/report' };
const NUMBER_ART: Readonly<Record<string, string>> = {
  'together-days': '🦦', questions: '💬', rounds: '🎲', 'paw-holds': '🐾', 'bond-level': '🪢', moments: '🌊',
  reactions: '❤️', kept: '📖', reports: '🍾',
};

function numberCard(input: ReportInput, numbers: Record<string, number>, seed: string, links: RecapLinks): ReportCard {
  const picked = pickNumber(numbers, input.prevNumbers, input.history, seed);
  const n = numbers[picked.id];
  const key = `number.${picked.id}.${picked.variant}`;
  return {
    slot: 'number',
    scene: 'tally',
    key,
    title: text(`number.${picked.id}.label` as StringKey),
    line: fillVars(pickFrom(bank(key), seed, 'number.line'), { n, r: picked.r ?? n }),
    art: NUMBER_ART[picked.id],
    link: NUMBER_LINKS[picked.id] ?? `${links.logbook}/numbers`,
    ref: picked.id,
    big: n,
  };
}

// ---- card three -------------------------------------------------------------------------------------------------

export function evergreens(links: RecapLinks = DEFAULT_LINKS): SuggestionCandidate[] {
  const targets = [links.home, links.play, links.logbook, links.almanac, links.together, links.wake];
  return targets.map((link, i) => ({ cls: 'evergreen' as const, ref: `evergreen:${i + 1}`, vars: {}, link }));
}

/**
 * The best candidate by class, avoiding the last four refs and the previous class. The evergreen bank is always in
 * the running, so there is always an answer.
 */
export function pickSuggestion(
  cands: readonly SuggestionCandidate[],
  history: ReportHistory,
  seed: string,
): SuggestionCandidate {
  const c = CFG.suggestion;
  const all = [...cands, ...(cands.some((x) => x.cls === 'evergreen') ? [] : evergreens())]
    .filter((x) => x.ref !== '' && x.cls in c.weights)
    .sort((a, b) => compareText(a.ref, b.ref) || compareText(a.link, b.link));
  // Two sources may offer the same thing: one entry per ref, and one season step per link.
  const unique = all.filter((x, i) =>
    all.findIndex((y) => y.ref === x.ref || (x.cls === 'season-step' && y.cls === x.cls && y.link === x.link)) === i);
  const used = new Set(history.suggestions.map((s) => s.ref));
  const fresh = unique.filter((x) => !used.has(x.ref));
  const a = fresh.length > 0 ? fresh : unique;
  const lastClass = history.suggestions[0]?.cls;
  const varied = a.filter((x) => x.cls !== lastClass || c.classRepeatExempt.includes(x.cls));
  const b = varied.length > 0 ? varied : a;
  return bestBy(b, (x) => c.weights[x.cls], (x) => x.ref, seed) ?? evergreens()[0];
}

const SUGGESTION_SCENE: Readonly<Record<SuggestionClass, SceneId>> = {
  crate: 'crate', day: 'calendar', 'season-step': 'lantern', feature: 'compass', 'date-idea': 'sprout', evergreen: 'compass',
};
const SUGGESTION_ART: Readonly<Record<SuggestionClass, string>> = {
  crate: '📦', day: '📅', 'season-step': '🏮', feature: '🧭', 'date-idea': '🌱', evergreen: '🧭',
};

/** The line of a suggestion, with its bank key. A candidate whose variables fit no wording gets an evergreen line. */
export function suggestionLine(pick: SuggestionCandidate, seed: string, solo = false): { key: string; line: string } {
  if (pick.cls !== 'evergreen') {
    const lines = usableBank(`suggest.${pick.cls}`, pick.vars, solo);
    if (lines.length > 0) {
      const line = fillVars(pickFrom(lines, seed, 'suggestion.line'), pick.vars);
      return { key: `suggest.${pick.cls}`, line: clipText(line, LINE_MAX) };
    }
  }
  const lines = bankFor('suggest.evergreen', solo);
  const index = pick.cls === 'evergreen' ? Number(pick.ref.split(':')[1]) - 1 : -1;
  return { key: 'suggest.evergreen', line: lines[index] ?? pickFrom(lines, seed, 'suggestion.line') };
}

export function suggestionCard(pick: SuggestionCandidate, seed: string, solo = false): ReportCard {
  return {
    slot: 'suggestion',
    scene: SUGGESTION_SCENE[pick.cls],
    title: clipText(pickFrom(bank('suggest.title'), seed, 'suggestion.title'), TITLE_MAX),
    ...suggestionLine(pick, seed, solo),
    art: pick.art ?? SUGGESTION_ART[pick.cls],
    link: pick.link,
    ref: pick.ref,
  };
}

// ---- the report -------------------------------------------------------------------------------------------------

export function composeReport(raw: ReportInput): TideReport {
  const input: ReportInput = { ...raw, members: [...raw.members].sort(compareText) };
  const seed = `${input.raftId}|${input.week}`;
  const links: RecapLinks = { ...DEFAULT_LINKS, ...input.links };
  const marks = input.days.map((_, i) => input.marks[i] ?? 'none');
  const feed = input.feed
    .filter((item) => isReportable(item, input.hiddenModules))
    .sort((a, b) => b.at - a.at || compareText(a.id, b.id))
    .slice(0, CFG.weekly.maxFeedItems);
  const modules = [...new Set(feed.filter((item) => !item.gated).map((item) => item.moduleId))]
    .sort(compareText)
    .slice(0, CFG.weekly.maxModules);

  const snapshot: Record<string, number> = {};
  for (const s of NUMBER_SOURCES) snapshot[s.id] = wholeNumber(input.numbers[s.id]);
  snapshot.reports = Math.max(1, snapshot.reports);

  const solo = input.members.length < 2;
  const candidates: SuggestionCandidate[] = input.suggestions.filter((s) => s.cls !== 'evergreen');
  for (const f of input.features) {
    if (modules.includes(f.id) || input.hiddenModules.includes(f.id) || (solo && f.needsPartner)) continue;
    const vars: Record<string, string | number> = f.minutes ? { title: f.title, minutes: f.minutes[0] } : { title: f.title };
    candidates.push({ cls: 'feature', ref: `feature:${f.id}`, vars, link: f.link });
  }

  const moment = momentCard(input, feed, seed, links);
  return {
    week: input.week,
    reportDay: input.reportDay,
    from: input.days[0],
    to: input.days[input.days.length - 1],
    kind: moment ? 'full' : 'quiet',
    moment: moment ?? quietMoment({ ...input, marks }, seed, links),
    number: numberCard(input, snapshot, seed, links),
    suggestion: suggestionCard(pickSuggestion([...candidates, ...evergreens(links)], input.history, seed), seed, solo),
    marks,
    snapshot,
    modules,
  };
}
