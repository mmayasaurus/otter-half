// The Countdown Shelf: cards, day marks, prep progress and hidden-note visibility (spec 3.6, 4.9).
import { addDays, diffDays } from '@/kits/us-plan-kit';
import { nextKeyDate, type KeyDate, type Milestone } from '@/kits/us-common-kit';
import type { LocalDay, MemberId, PrepDoc, PrepItem, Row, SlotIndex } from '../model';
import { inYear } from './expand';

export const PASSED_KEEP_DAYS = 30;

export interface DateCard { date: KeyDate; day: LocalDay; inDays: number; turning?: number }

export const DATE_EMOJI: Record<KeyDate['kind'], string> = { anniversary: '🦦', birthday: '🎂', custom: '🎏', countdown: '⏳', visit: '🧳' };
export const dateEmoji = (d: Pick<KeyDate, 'emoji' | 'kind'>): string => d.emoji || DATE_EMOJI[d.kind];

function card(d: KeyDate, today: LocalDay): DateCard {
  const n = nextKeyDate(d, today);
  // Only birthdays and anniversaries say a number; "turning 3" means nothing for a tradition.
  const counts = d.kind === 'birthday' || d.kind === 'anniversary';
  return { date: d, day: n.day, inDays: n.inDays, ...(counts && n.turning !== undefined ? { turning: n.turning } : {}) };
}

const nearest = (a: DateCard, b: DateCard): number => a.inDays - b.inDays || a.date.title.localeCompare(b.date.title);

/** Everything ahead (nearest first) and the one-off days that have gone (newest first, for 30 days). */
export function shelfCards(dates: readonly KeyDate[], today: LocalDay): { coming: DateCard[]; passed: DateCard[] } {
  const all = dates.filter((d) => d.deletedAt == null).map((d) => card(d, today));
  return {
    coming: all.filter((c) => c.inDays >= 0).sort(nearest),
    passed: all.filter((c) => c.inDays < 0 && c.inDays >= -PASSED_KEEP_DAYS).sort((a, b) => b.inDays - a.inDays || a.date.title.localeCompare(b.date.title)),
  };
}

/** The strip on Home: nearest first, with the next visit in front while you two are apart. */
export function stripCards(coming: readonly DateCard[], apart: boolean, max = 6): DateCard[] {
  const visit = apart ? coming.find((c) => c.date.kind === 'visit') : undefined;
  return (visit ? [visit, ...coming.filter((c) => c !== visit)] : [...coming]).slice(0, max);
}

/** "turning 31" or "5 years". */
export function turningText(c: Pick<DateCard, 'turning'> & { date: Pick<KeyDate, 'kind'> }): string | null {
  if (c.turning === undefined) return null;
  return c.date.kind === 'birthday' ? `turning ${c.turning}` : c.turning === 1 ? '1 year' : `${c.turning} years`;
}

/** A key date or milestone on one particular day of the grid or the agenda. */
export interface DayMark {
  key: string;
  day: LocalDay;
  kind: 'date' | 'milestone';
  title: string;
  emoji: string;
  /** "turning 31" */
  detail?: string;
  dateId?: string;
}

export function dayMarks(dates: readonly KeyDate[], milestones: readonly Milestone[], from: LocalDay, to: LocalDay): DayMark[] {
  const out: DayMark[] = [];
  const sinceShown = dates.some((d) => d.fixed === 'together-since' && d.deletedAt == null);
  for (const d of dates) {
    if (d.deletedAt != null) continue;
    const emoji = dateEmoji(d);
    const add = (day: LocalDay, turning?: number): void => {
      if (day < from || day > to) return;
      const detail = turning !== undefined && turning >= 1 && !d.noYear && (d.kind === 'birthday' || d.kind === 'anniversary')
        ? turningText({ turning, date: d }) ?? undefined : undefined;
      out.push({ key: `${d.id}.${day}`, day, kind: 'date', title: d.title, emoji, detail, dateId: d.id });
    };
    if (!d.yearly) add(d.day);
    else {
      const first = Number(d.day.slice(0, 4));
      for (let y = Math.max(first, Number(from.slice(0, 4))); y <= Number(to.slice(0, 4)); y++) add(inYear(d.day, y), y - first);
    }
  }
  for (const m of milestones) {
    // The anniversary itself already says how many years it is.
    if (m.day < from || m.day > to || (sinceShown && m.kind === 'years')) continue;
    out.push({ key: m.id, day: m.day, kind: 'milestone', title: m.label, emoji: '✦' });
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.kind === b.kind ? a.title.localeCompare(b.title) : a.kind === 'date' ? -1 : 1));
}

export function marksByDay(marks: readonly DayMark[]): Map<LocalDay, DayMark[]> {
  const map = new Map<LocalDay, DayMark[]>();
  for (const m of marks) map.set(m.day, [...(map.get(m.day) ?? []), m]);
  return map;
}

// ── prep and notes ─────────────────────────────────────────────────────────────────────────────────────────

const isItem = (r: Row<PrepDoc>): r is Row<PrepItem> => r.data.t === 'item';
const isSlot = (r: Row<PrepDoc>): r is Row<SlotIndex> => r.data.t === 'slot';

/** The checklist of a date as one member sees it: items marked "only" for the other member are left out. */
export function visibleItems(docs: readonly Row<PrepDoc>[], dateId: string, me: MemberId): Row<PrepItem>[] {
  return docs
    .filter(isItem)
    .filter((r) => r.data.dateId === dateId && r.data.deletedAt == null && (r.data.only == null || r.data.only === me))
    .sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0) || (a.id < b.id ? -1 : 1));
}

/** Ticked for this time round? A yearly date's list reads as fresh again once its day has gone. */
export const isDone = (item: Pick<PrepItem, 'doneFor'>, occ: LocalDay): boolean => item.doneFor === occ;

export function prepProgress(docs: readonly Row<PrepDoc>[], dateId: string, occ: LocalDay, me: MemberId): { done: number; total: number } {
  const items = visibleItems(docs, dateId, me);
  return { done: items.filter((r) => isDone(r.data, occ)).length, total: items.length };
}

/** Note slots this member may know about: their own, and the other's only from the day itself. */
export function visibleSlots(docs: readonly Row<PrepDoc>[], me: MemberId, today: LocalDay): Row<SlotIndex>[] {
  return docs.filter(isSlot).filter((r) => r.data.by === me || r.data.occ <= today)
    .sort((a, b) => (a.data.occ < b.data.occ ? 1 : a.data.occ > b.data.occ ? -1 : a.id < b.id ? -1 : 1));
}

/** A removed date can be put back for this long; until then a note for it stays where it is. */
export const NOTE_WAITS_DAYS = 30;

/**
 * My unopened notes whose key date has a new day or a new name (`isStale` compares the envelope's words), and those whose
 * date is gone for good (`day` null). `dates` includes removed ones. Everything else is left alone, because a note is
 * somebody's words: a date that was only just removed, one that has no day ahead any more, one this phone has not heard
 * of yet. While its date is off the shelf nobody can reach the note.
 */
export function movedSlots(
  docs: readonly Row<PrepDoc>[], dates: readonly KeyDate[], me: MemberId, today: LocalDay, now: number,
  isStale: (slot: Row<SlotIndex>, title: string) => boolean = () => false,
): { slot: Row<SlotIndex>; day: LocalDay | null; title: string }[] {
  const byId = new Map(dates.map((d) => [d.id, d]));
  const out: { slot: Row<SlotIndex>; day: LocalDay | null; title: string }[] = [];
  for (const slot of docs.filter(isSlot)) {
    if (slot.data.by !== me || slot.data.occ <= today) continue;
    const d = byId.get(slot.data.dateId);
    if (!d) continue;
    if (d.deletedAt != null) {
      if (now - d.deletedAt > NOTE_WAITS_DAYS * 86_400_000) out.push({ slot, day: null, title: d.title });
      continue;
    }
    const { day } = nextKeyDate(d, today);
    if (day >= today && (day !== slot.data.occ || isStale(slot, d.title))) out.push({ slot, day, title: d.title });
  }
  return out;
}

/** My note for the coming time round. One that is still on its way to a new day counts, so a second is never offered. */
export function myNoteFor(slots: readonly Row<SlotIndex>[], dateId: string, me: MemberId, day: LocalDay, today: LocalDay): Row<SlotIndex> | undefined {
  const mine = slots.filter((s) => s.data.dateId === dateId && s.data.by === me);
  return mine.find((s) => s.data.occ === day) ?? mine.find((s) => s.data.occ > today);
}

/** The heading over a count: a day word for the near ones. */
export function countWords(inDays: number): { big: string; small: string } {
  if (inDays === 0) return { big: 'Today', small: '' };
  if (inDays === 1) return { big: 'Tomorrow', small: '' };
  if (inDays < 0) return { big: String(-inDays), small: inDays === -1 ? 'day ago' : 'days ago' };
  return { big: String(inDays), small: 'days' };
}

export const daysAhead = (day: LocalDay, today: LocalDay): number => diffDays(day, today);
export const horizon = (today: LocalDay, days: number): LocalDay => addDays(today, days);
