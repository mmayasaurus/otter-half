// The card both partners see over the shared list (spec 4.14). Pure, and fed only with documents both can read:
// it can never hint at anything that was not shown. No per-person numbers leave this file.
import { byDay, dayMain } from './calendar';
import { STATES, STATE_LIST } from './content/states';
import { wordLabel } from './content/words';
import { daysBetween } from './days';
import type { LocalDay, MemberId, SeaState, SharedRow } from './types';

export const COUPLE = { days: 28, each: 3, ribbon: 16, together: 3 } as const;

export interface CoupleView {
  /** unattributed, oldest first */
  ribbon: { id: string; state: SeaState }[];
  sentence: string;
  /** newest first; the two glyphs stand in member-id order, so both phones draw the same picture */
  days: { day: LocalDay; states: [SeaState, SeaState] }[];
  word: string | null;
}

const byTime = (a: SharedRow, b: SharedRow): number => a.at - b.at || (a.id < b.id ? -1 : 1);

export function coupleView(shared: readonly SharedRow[], today: LocalDay, pair: readonly [MemberId, MemberId]): CoupleView | null {
  const rows = shared
    .filter((s) => {
      const age = daysBetween(s.day, today);
      return pair.includes(s.by) && age < COUPLE.days && age >= -1; // a day ahead: the other phone may be past midnight
    })
    .sort(byTime);
  const [one, two] = [...pair].sort().map((id) => rows.filter((s) => s.by === id));
  if (one.length < COUPLE.each || two.length < COUPLE.each) return null;

  const count = (s: SeaState): number => rows.filter((r) => r.state === s).length;
  const [first, second] = [...STATE_LIST].sort((a, b) => count(b) - count(a));
  const sentence = count(first) === count(second)
    ? 'Between you, the shared water has been a real mix.'
    : `Between you, the shared water has been mostly ${STATES[first].name.toLowerCase()}.`;

  const dayOne = byDay(one);
  const dayTwo = byDay(two);
  const days: CoupleView['days'] = [];
  for (const day of [...dayOne.keys()].sort().reverse()) {
    const a = dayMain(dayOne.get(day) ?? []);
    const b = dayMain(dayTwo.get(day) ?? []);
    if (a && b && days.length < COUPLE.together) days.push({ day, states: [a, b] });
  }

  const said = (list: readonly SharedRow[]): Set<string> => new Set(list.map((s) => wordLabel(s.word).toLowerCase()).filter(Boolean));
  const theirs = said(two);
  const both = new Set([...said(one)].filter((w) => theirs.has(w)));
  const last = [...rows].reverse().find((s) => both.has(wordLabel(s.word).toLowerCase()));
  return {
    ribbon: rows.slice(-COUPLE.ribbon).map(({ id, state }) => ({ id, state })),
    sentence, days, word: last ? wordLabel(last.word).toLowerCase() : null,
  };
}
