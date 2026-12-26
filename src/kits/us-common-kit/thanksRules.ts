// Thanks — pure rules (spec 4.7): notes and stamps, hold-for-jar-day, the courtesy seal.
import { nextWeekday } from './days';
import { stampId } from './ids';
import { snapshotRef } from './keepRules';
import { cut } from './text';
import { CARE_CURRENTS } from './content/careCurrents';
import type { LocalDay, MemberId, Thanks, ThanksInput, ThanksQuery, ThanksView } from './types';
import { refKey } from './ids';

export type ThanksDoc = Omit<Thanks, 'id'>;

export const THANKS_TEXT_MAX = 500;
export const THANKS_PART_MAX = 280;

/** The first local day on or after `today` whose weekday is jar day. */
export function openDayFor(today: LocalDay, jarDay: number): LocalDay {
  return nextWeekday(today, jarDay);
}

/** True when the note is not held, or its open day has come, or it has been opened. */
export function canOpenThanks(t: Pick<Thanks, 'holdForJarDay' | 'openDay' | 'openedAt'>, today: LocalDay): boolean {
  if (!t.holdForJarDay || !t.openDay) return true;
  return today >= t.openDay || t.openedAt != null;
}

/** What one member may see of a thank-you: its reader gets held notes sealed, body withheld. */
export function viewThanks(t: Thanks, viewer: MemberId, today: LocalDay): ThanksView {
  if (t.to !== viewer || t.from === viewer || canOpenThanks(t, today)) return { ...t, sealed: false };
  const { text: _text, parts: _parts, current: _current, about: _about, ...rest } = t;
  return { ...rest, sealed: true };
}

export type ThanksPlan =
  | { ok: false; why: string }
  | { ok: true; kind: 'note'; doc: ThanksDoc }
  | { ok: true; kind: 'stamp'; id: string; doc: ThanksDoc };

/** Validate and shape what giveThanks writes. */
export function planThanks(input: ThanksInput, ctx: {
  me: MemberId; partner: MemberId | null; tag: string; today: LocalDay; jarDay: number; at: number;
}): ThanksPlan {
  if (!ctx.partner) return { ok: false, why: 'no partner yet' };
  if (!input || input.to !== ctx.partner) return { ok: false, why: '`to` must be the partner' };
  const doc: ThanksDoc = { from: ctx.me, to: ctx.partner, at: ctx.at, kind: input.kind };
  if (input.current && input.current in CARE_CURRENTS) doc.current = input.current;
  if (input.about) doc.about = snapshotRef(input.about);

  if (input.kind === 'stamp') {
    if (!input.about) return { ok: false, why: 'a stamp needs `about`' };
    return { ok: true, kind: 'stamp', id: stampId(input.about, ctx.tag), doc };
  }
  if (input.kind !== 'note') return { ok: false, why: 'unknown kind' };

  const text = typeof input.text === 'string' ? cut(input.text, THANKS_TEXT_MAX) : '';
  const parts: NonNullable<Thanks['parts']> = {};
  for (const key of ['did', 'says', 'meant'] as const) {
    const part = typeof input.parts?.[key] === 'string' ? cut(input.parts[key] as string, THANKS_PART_MAX) : '';
    if (part) parts[key] = part;
  }
  if (!text && Object.keys(parts).length === 0) return { ok: false, why: 'a note needs text or at least one part' };
  if (text) doc.text = text;
  if (Object.keys(parts).length) doc.parts = parts;
  if (input.holdForJarDay) {
    doc.holdForJarDay = true;
    doc.openDay = openDayFor(ctx.today, ctx.jarDay);
  }
  return { ok: true, kind: 'note', doc };
}

/** Filter, seal for the viewer, newest first. Asking by `about` leaves sealed notes out: a match would give away what they are about. */
export function queryThanks(all: Thanks[], q: ThanksQuery, viewer: MemberId, today: LocalDay): ThanksView[] {
  const aboutKey = q.about ? refKey(q.about) : null;
  return all
    .filter((t) => (!q.to || t.to === q.to) && (!q.from || t.from === q.from))
    .filter((t) => (q.since == null || t.at >= q.since) && (!q.kind || t.kind === q.kind))
    .sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1))
    .map((t) => viewThanks(t, viewer, today))
    .filter((t) => !aboutKey || (t.about != null && refKey(t.about) === aboutKey));
}
