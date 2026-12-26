// One line of quick add → an event or a Someday idea, and what the bar suggests while typing (spec 4.3).
import { addDays, diffDays, normalizeName, type QuickAddResult } from '@/kits/us-plan-kit';
import {
  IDEA_NOTE_MAX, NOTES_MAX, TITLE_MAX, isWrapped, type CalEvent, type LocalDay, type Row, type SomedayIdea,
} from '../model';
import { normalizeSeries } from './expand';
import { clockOf, minutesOf } from './time';

export interface QuickCtx {
  /** the day an undated line lands on: the selected day in Month view, today in Agenda view */
  day: LocalDay;
  tz: string;
  /** minutes before, or null for none */
  defaultRemind: number | null;
}

export type QuickOutcome =
  | { type: 'event'; data: CalEvent }
  | { type: 'idea'; title: string; note?: string; who?: CalEvent['who'] };

const cut = (s: string, max: number): string => Array.from(s.trim()).slice(0, max).join('').trim();

/** An idea has no day, but "weekend away" is still a weekend away: that word stays in its title. */
function ideaTitle(r: QuickAddResult): string {
  const weekend = r.tokens.find((t) => t.kind === 'day' && /weekend/i.test(t.text));
  if (!weekend) return r.title;
  let out = '';
  let at = 0;
  for (const t of r.tokens) {
    out += r.raw.slice(at, t.start) + (t === weekend ? t.text : '');
    at = t.end;
  }
  return (out + r.raw.slice(at)).replace(/\s+/g, ' ').trim();
}

export function fromQuickAdd(r: QuickAddResult, ctx: QuickCtx): QuickOutcome | null {
  const title = cut(r.title, TITLE_MAX);
  if (!title) return null;
  if (r.listHint?.trim().toLowerCase() === 'someday') {
    return { type: 'idea', title: cut(ideaTitle(r), TITLE_MAX), ...(r.note ? { note: cut(r.note, IDEA_NOTE_MAX) } : {}), ...(r.who ? { who: r.who } : {}) };
  }
  const data: CalEvent = { v: 1, title, kind: 'plain', who: r.who ?? 'both', allDay: !r.time, day: r.day ?? ctx.day };
  if (r.time) {
    data.start = r.time;
    data.tz = ctx.tz;
    if (r.minutes && r.minutes > 0) {
      // Up to a day long; one that runs past midnight ends on the next day, as in the editor.
      const end = minutesOf(r.time) + Math.min(r.minutes, 1440);
      data.end = clockOf(end % 1440);
      if (end >= 1440) data.endDay = addDays(data.day, 1);
    }
    if (ctx.defaultRemind !== null) data.remind = [ctx.defaultRemind];
  }
  if (r.note) data.notes = cut(r.note, NOTES_MAX);
  if (r.repeat?.mode === 'schedule') {
    const s = normalizeSeries(data.day, data.endDay, r.repeat);
    if (!s) return null;
    data.day = s.day;
    if (s.endDay) data.endDay = s.endDay;
    data.repeat = s.repeat;
  }
  return { type: 'event', data };
}

export interface Suggestion { label: string; hint: 'from Someday' | 'again'; ideaId?: string }
export const SUGGEST_MAX = 5;
const RECENT_DAYS = 180;

const startsAWord = (title: string, prefix: string): boolean => {
  const words = normalizeName(title);
  return words.startsWith(prefix) || words.includes(` ${prefix}`);
};

/** Someday ideas first, then distinct titles of recent plans; at most five. */
export function suggest(
  prefix: string, ideas: readonly Row<SomedayIdea>[], events: readonly Row<CalEvent>[], today: LocalDay,
): Suggestion[] {
  const p = normalizeName(prefix);
  if (p.length < 2) return [];
  const seen = new Set<string>([p]);
  const out: Suggestion[] = [];
  const offer = (s: Suggestion, again: boolean): void => {
    const name = normalizeName(s.label);
    if (out.length >= SUGGEST_MAX || !startsAWord(s.label, p) || (seen.has(name) && (again || name !== p))) return;
    seen.add(name);
    out.push(s);
  };
  for (const i of ideas) offer({ label: i.data.title, hint: 'from Someday', ideaId: i.id }, false);
  const recent = events
    .filter((e) => e.data.deletedAt == null && !isWrapped(e.data) && e.data.title && Math.abs(diffDays(today, e.data.day)) <= RECENT_DAYS)
    .sort((a, b) => (a.data.day < b.data.day ? 1 : -1));
  for (const e of recent) offer({ label: e.data.title, hint: 'again' }, true);
  return out;
}

/** The live idea a chosen or typed title stands for. */
export function ideaNamed(title: string, ideas: readonly Row<SomedayIdea>[]): Row<SomedayIdea> | undefined {
  const name = normalizeName(title);
  return ideas.find((i) => normalizeName(i.data.title) === name);
}
