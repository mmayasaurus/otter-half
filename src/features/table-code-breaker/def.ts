// Everything the table shell needs to run this game. The only file that knows about every other one.
import { createElement } from 'react';
import type { BreakdownLine, Seat } from '@/kits/table-core-kit';
import type { TableGameDef } from '@/kits/table-shell-kit';
import { COACH, PRESET_BLURBS, RULES_PAGES, TEXT } from './content';
import { DailyDoor } from './Daily';
import { Demo } from './Demo';
import { CLASSIC, game, roundScore, step, totals } from './rules';
import type { CbEvent, CbMove, CbRules, CbState } from './rules';
import { featsOf } from './solve';
import { LettersSwitch } from './settings';
import { View } from './View';

/** One quiet hint for whoever hesitates. It reads the masked view only, and never says what to play. */
export function coach(view: CbState, me: Seat): string | null {
  const now = step(view, me);
  if (!now) return null;
  if (now.t === 'set') return COACH.hide;
  const rows = view.rounds[now.round]!.rows[me];
  const last = rows.at(-1);
  if (!last) return COACH.start;
  if (last.e + last.n === 0) return COACH.none(new Set(last.c).size);
  if (rows.length === 1) return last.n > last.e ? COACH.adrift : null;
  return rows.length > 4 ? COACH.twins : COACH.oneThing;
}

export function scoreLines(s: CbState): BreakdownLine[] {
  const lines = s.rounds.flatMap((_, r): BreakdownLine[] => {
    const score = roundScore(s, r);
    const shown = (seat: Seat): number | string => (score!.held[seat] ? TEXT.notCracked : score!.counted[seat]);
    return score ? [{ label: TEXT.roundLater(r + 1), values: [shown(0), shown(1)] }] : [];
  });
  return lines.length ? [...lines, { label: TEXT.guessesInAll, values: totals(s) }] : [];
}

export const def: TableGameDef<CbState, CbMove, CbEvent, CbRules> = {
  game,
  ruleSpecs: [{
    key: 'rounds', kind: 'choice', label: 'Rounds', help: 'Best of three, or just the one.', default: 3,
    options: [{ value: 3, label: 'Three' }, { value: 1, label: 'One' }],
  }],
  presets: [
    { id: 'classic', title: 'Classic', kind: 'classic', blurb: PRESET_BLURBS.classic, rules: CLASSIC },
    { id: 'quick', title: 'Single round', kind: 'quick', blurb: PRESET_BLURBS.quick, rules: { ...CLASSIC, rounds: 1 } },
  ],
  headStarts: [
    { id: 'free-2', label: 'Two free guesses', apply: () => ({}) }, // `setup` reads the Head Start itself
    { id: 'free-1', label: 'One free guess', apply: () => ({}) },
  ],
  rulesPages: RULES_PAGES.map(({ title, body, demo }) => ({ title, body, ...(demo ? { demo: () => createElement(Demo, { id: demo }) } : {}) })),
  View,
  scoreLines,
  feats: (final) => featsOf(final),
  coach,
  lobbyTop: DailyDoor,
  layout: { multiStep: true, cellPx: 48, primaryLabel: 'Lock it in', minViewPx: 420, ownSounds: true, hideWhoStarts: true, bothStatus: 'Your go. {name} can play too.' },
  comfort: { extra: LettersSwitch },
};
