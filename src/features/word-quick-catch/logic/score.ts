// Points, matches and tiers (spec 4.8 to 4.10). Pure.
import { BONUS_ALL_LETTER, CATS_PER_ROUND, CLASH_UNIQUE, FEED_MAX, NET_DIFFERENT, NET_SAME } from '../config';
import type { GameFinal, Mark, MemberId, RoundFacts, Side, StarDoc, Style, Tier } from '../types';
import { allLetter, present, relation } from './answers';
import type { Relation, StemFn } from './answers';

export type Pair = readonly [MemberId, MemberId];

/** One partner's answer in one category, judged. */
export interface Cell {
  text: string;
  present: boolean;
  allLetter: boolean;
  /** The partner has locked in a "Really?" that applies. */
  challenged: boolean;
  appealed: boolean;
  valid: boolean;
  points: number;
  bonus: boolean;
}
export interface CatView {
  cat: number;
  /** Only when both answers are present. */
  relation: Relation | null;
  mark: Mark | undefined;
  same: boolean;
  cells: Readonly<Record<MemberId, Cell>>;
}
export interface RoundScore {
  cats: CatView[];
  totals: Record<MemberId, number>;
  matches: number;
  provisional: boolean;
}

const otherOf = (pair: Pair, id: MemberId): MemberId => (pair[0] === id ? pair[1] : pair[0]);

export function effectiveSame(rel: Relation, mark: Mark | undefined): boolean {
  return mark && !mark.undoneBy ? mark.state === 'same' : rel !== 'different';
}

function base(style: Style, same: boolean, valid: boolean): number {
  if (style === 'clash') return same || !valid ? 0 : CLASH_UNIQUE;
  if (same) return NET_SAME;
  return valid ? NET_DIFFERENT : 0;
}

function cell(style: Style, text: string, letter: string, same: boolean, mine: Side, theirs: Side, cat: number): Cell {
  const here = present(text, letter);
  const challenged = here && !same && theirs.judged && theirs.verdicts[cat] === 'really';
  const appealed = here && mine.appeal?.cat === cat;
  const valid = here && (same || !challenged || appealed);
  const points = here ? base(style, same, valid) : 0;
  const all = here && allLetter(text, letter);
  const bonus = all && points > 0;
  return { text, present: here, allLetter: all, challenged, appealed, valid, bonus, points: points + (bonus ? BONUS_ALL_LETTER : 0) };
}

/** Needs both nets. */
export function scoreRound(round: RoundFacts, style: Style, pair: Pair, stem?: StemFn): RoundScore {
  const [a, b] = pair;
  const sideA = round.sides[a]!;
  const sideB = round.sides[b]!;
  const cats = Array.from({ length: CATS_PER_ROUND }, (_, cat): CatView => {
    const textA = sideA.net?.[cat] ?? '';
    const textB = sideB.net?.[cat] ?? '';
    const both = present(textA, round.letter) && present(textB, round.letter);
    const rel = both ? relation(textA, textB, stem) : null;
    const mark = both ? round.marks[cat] : undefined;
    const same = rel !== null && effectiveSame(rel, mark);
    return {
      cat, relation: rel, mark, same,
      cells: {
        [a]: cell(style, textA, round.letter, same, sideA, sideB, cat),
        [b]: cell(style, textB, round.letter, same, sideB, sideA, cat),
      },
    };
  });
  const total = (id: MemberId) => cats.reduce((sum, c) => sum + c.cells[id]!.points, 0);
  const unsettled = (id: MemberId) => !round.sides[id]!.appeal && cats.some((c) => c.cells[id]!.challenged);
  return {
    cats,
    totals: { [a]: total(a), [b]: total(b) },
    matches: cats.filter((c) => c.same).length,
    provisional: !sideA.judged || !sideB.judged || unsettled(a) || unsettled(b),
  };
}

/** The answers of `id` that carry a "Really?" from the partner's locked verdicts. */
export const standingChallenges = (score: RoundScore, id: MemberId): number[] =>
  score.cats.filter((c) => c.cells[id]!.challenged).map((c) => c.cat);

/** Whether `judge` has a say on this category: the partner's answer is there and is not the same as theirs. */
export const needsVerdict = (view: CatView, author: MemberId): boolean => view.cells[author]!.present && !view.same;

const TIER_FROM = [0, 3, 6, 10, 14] as const;
export function netTier(matches: number): Tier {
  let tier: Tier = 0;
  TIER_FROM.forEach((from, i) => {
    if (matches >= from) tier = i as Tier;
  });
  return tier;
}

export function scoreGame(rounds: readonly RoundFacts[], style: Style, pair: Pair, stem?: StemFn): GameFinal {
  const [a, b] = pair;
  const scores = rounds.map((round) => scoreRound(round, style, pair, stem));
  const sum = (pick: (score: RoundScore, i: number) => number) => scores.reduce((n, score, i) => n + pick(score, i), 0);
  const both = (count: (id: MemberId) => number) => ({ [a]: count(a), [b]: count(b) });
  const totals = both((id) => sum((score) => score.totals[id]!));
  const matches = sum((score) => score.matches);
  const lead = totals[a]! - totals[b]!;
  return {
    totals,
    byRound: scores.map((score) => ({ ...score.totals })),
    matches,
    sweeps: scores.flatMap((score, i) => (score.matches === CATS_PER_ROUND ? [rounds[i]!.n] : [])),
    reallys: both((id) => sum((score) => standingChallenges(score, otherOf(pair, id)).length)),
    appeals: both((id) => sum((_, i) => ((rounds[i]!.sides[id]!.appeal?.cat ?? -1) >= 0 ? 1 : 0))),
    winner: style === 'net' ? null : lead === 0 ? 'draw' : lead > 0 ? a : b,
    ...(style === 'net' ? { tier: netTier(matches) } : {}),
  };
}

const points = (text: string): string[] => Array.from(text);
const clip = (text: string, max: number): string =>
  text.length <= max ? text : `${points(text).slice(0, Math.max(0, max - 1)).join('').trimEnd()}…`;

/** "kept 'Bobbing Betty' as a terrible name for a boat", at most 90 characters. The category gives way first. */
export function keeperFeedText({ answer, catText }: Pick<StarDoc, 'answer' | 'catText'>): string {
  const line = (a: string, c: string) => `kept '${a}' as ${c}`;
  const over = line(answer, catText).length - FEED_MAX;
  if (over <= 0) return line(answer, catText);
  const cat = clip(catText, Math.max(12, catText.length - over));
  const still = line(answer, cat).length - FEED_MAX;
  return still <= 0 ? line(answer, cat) : line(clip(answer, Math.max(8, answer.length - still)), cat);
}

export interface PracticeRow {
  text: string;
  present: boolean;
  bonus: boolean;
}
export const practiceRows = (answers: readonly string[], letter: string): PracticeRow[] =>
  answers.map((text) => ({ text, present: present(text, letter), bonus: present(text, letter) && allLetter(text, letter) }));

/** One for every answer kept, one more when every word of it is on the letter: 0 to 12. */
export const practiceScore = (rows: readonly PracticeRow[], kept: readonly boolean[]): number =>
  rows.reduce((sum, row, i) => sum + (row.present && kept[i] ? 1 + (row.bonus ? BONUS_ALL_LETTER : 0) : 0), 0);
