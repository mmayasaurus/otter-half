// Which day a gift idea is for (spec 4.6). Pure; every rule reads the key dates and never writes them.
import { nextKeyDate, type KeyDate, type LocalDay, type MemberId } from '@/kits/us-common-kit';
import { diffDays } from '@/kits/us-plan-kit';
import { OCCASION_GRACE_DAYS, OCCASION_PICK_DAYS, OCCASION_WINDOW_DAYS } from '../constants';
import type { Occ, Row, StashItem } from '../types';

export type StashRow = Row<StashItem>;
export interface Occasion extends Occ { inDays: number }

const KINDS: readonly string[] = ['anniversary', 'birthday', 'visit', 'custom'];
export const eligible = (d: KeyDate, partner: MemberId | null): boolean =>
  d.deletedAt === undefined && KINDS.includes(d.kind) && (d.who === 'both' || (partner !== null && d.who === partner));

const snapshot = (d: KeyDate, day: LocalDay): Occ => ({ dateId: d.id, day, title: d.title, ...(d.emoji ? { emoji: d.emoji } : {}) });

/** Eligible dates that come round within `days`, soonest first and by title on the same day. */
export function occasionsWithin(dates: readonly KeyDate[], partner: MemberId | null, today: LocalDay, days: number): Occasion[] {
  return dates
    .filter((d) => eligible(d, partner))
    .map((d) => {
      const next = nextKeyDate(d, today);
      return { ...snapshot(d, next.day), inDays: next.inDays };
    })
    .filter((o) => o.inDays >= 0 && o.inDays <= days)
    .sort((a, b) => a.inDays - b.inDays || a.title.localeCompare(b.title) || (a.dateId < b.dateId ? -1 : 1));
}
export const pickable = (dates: readonly KeyDate[], partner: MemberId | null, today: LocalDay): Occasion[] => occasionsWithin(dates, partner, today, OCCASION_PICK_DAYS);

export interface Resolved extends Occasion {
  /** the key date was moved, so the stored day is out of date (written back at the next save) */
  moved: boolean;
  /** the same key date's next occurrence after a day that has passed, for "Use for next time" */
  next?: Occ;
}

/** Which occurrence an item belongs to: a kept snapshot wins, so this year's idea never rolls over by itself. */
export function resolveOcc(occ: Occ, dates: readonly KeyDate[], today: LocalDay): Resolved {
  const d = dates.find((x) => x.id === occ.dateId && x.deletedAt === undefined);
  if (!d) return { ...occ, inDays: diffDays(occ.day, today), moved: false };
  const next = nextKeyDate(d, today);
  const upcoming = next.inDays >= 0 ? snapshot(d, next.day) : undefined;
  if (nextKeyDate(d, occ.day).inDays === 0) {
    const inDays = diffDays(occ.day, today);
    return { ...snapshot(d, occ.day), inDays, moved: false, ...(inDays < 0 && upcoming && upcoming.day !== occ.day ? { next: upcoming } : {}) };
  }
  return { ...snapshot(d, next.day), inDays: next.inDays, moved: next.day !== occ.day };
}

export interface StashView {
  /** occasions in the window, with the ideas for exactly that occurrence */
  comingUp: { occ: Occasion; ideas: StashRow[] }[];
  /** the day has just been, and the gift was ready: "Did it go well?" */
  ask: { row: StashRow; occ: Resolved }[];
  groups: { occ: Resolved; ideas: StashRow[] }[];
  /** no occasion, or one that has passed */
  justBecause: { row: StashRow; was?: Resolved }[];
  given: StashRow[];
}

export function stashView(rows: readonly StashRow[], dates: readonly KeyDate[], o: { partner: MemberId | null; today: LocalDay; hidden: Readonly<Record<string, string>> }): StashView {
  const live = rows.filter((r) => r.data.deletedAt === undefined);
  const newest = [...live].sort((a, b) => b.data.createdAt - a.data.createdAt || (a.id < b.id ? -1 : 1));
  const comingUp: StashView['comingUp'] = occasionsWithin(dates, o.partner, o.today, OCCASION_WINDOW_DAYS)
    .filter((c) => o.hidden[c.dateId] !== c.day)
    .map((occ) => ({ occ, ideas: [] }));
  const view: StashView = {
    comingUp, ask: [], groups: [], justBecause: [],
    given: newest.filter((r) => r.data.status === 'given').sort((a, b) => ((b.data.givenDay ?? '') < (a.data.givenDay ?? '') ? -1 : 1)),
  };
  for (const row of newest) {
    if (row.data.status === 'given') continue;
    if (!row.data.occ) {
      view.justBecause.push({ row });
      continue;
    }
    const occ = resolveOcc(row.data.occ, dates, o.today);
    const card = comingUp.find((c) => c.occ.dateId === occ.dateId && c.occ.day === occ.day);
    if (card) card.ideas.push(row);
    else if (occ.inDays >= 0) {
      const group = view.groups.find((g) => g.occ.dateId === occ.dateId && g.occ.day === occ.day);
      if (group) group.ideas.push(row);
      else view.groups.push({ occ, ideas: [row] });
    } else if (-occ.inDays <= OCCASION_GRACE_DAYS && row.data.status !== 'idea') view.ask.push({ row, occ });
    else view.justBecause.push({ row, was: occ });
  }
  view.groups.sort((a, b) => a.occ.inDays - b.occ.inDays || a.occ.title.localeCompare(b.occ.title));
  return view;
}

/** The day the give form starts on: the occasion's, when that was today or in the last two weeks. */
export function givenDayFor(occ: Pick<Resolved, 'day' | 'inDays'> | undefined, today: LocalDay): LocalDay {
  return occ && occ.inDays <= 0 && -occ.inDays <= OCCASION_GRACE_DAYS ? occ.day : today;
}
