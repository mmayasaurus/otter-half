// Pure half of the gentle tally: document ids and the derived view (spec 4.10).
import { countDays, hasDay, masksOf, monthOf, orMasks } from './bits';
import { RHYTHM } from './config';
import { addDays } from './daykey';
import type { TallyDays, TallyDoc } from './docs';
import type { DayKey, DayMark, MemberId } from './types';

export type TallyWho = 'me' | 'raft';

/** Short, stable, collision-safe tail for scopes that do not fit a document id as they are. */
function fold(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193) >>> 0;
    b = Math.imul(b ^ text.charCodeAt(i), 0x85ebca6b) >>> 0;
  }
  return a.toString(36) + b.toString(36);
}

/** `<module-id>.<name>`: lower-case letters, digits, dots and dashes, at most 40 characters. */
export const isTallyScope = (scope: string): boolean => /^[a-z0-9][a-z0-9.-]{0,39}$/.test(scope);

/**
 * `{scope}.raft`, or `{scope}.{memberId}` for a member's own private tally. A badly formed scope is a mistake in
 * the calling module: it throws in development, and in production it is folded into a valid name instead of losing data.
 */
export function tallyId(scope: string, who: TallyWho, me: MemberId, strict: boolean = import.meta.env.DEV): string {
  const tail = who === 'raft' ? 'raft' : me;
  if (isTallyScope(scope)) return `${scope}.${tail}`;
  if (strict) throw new Error(`[meta-rhythm] "${scope}" is not a tally scope: use '<module-id>.<name>', a-z 0-9 . -, at most 40 characters`);
  return `${scope.toLowerCase().replace(/[^a-z0-9.-]+/g, '-').slice(0, 24)}-${fold(scope)}.${tail}`;
}

/** The patch that marks one day for one member. Merging it can only add. */
export const tallyDay = (day: DayKey): TallyDays => ({ [monthOf(day)]: { [day.slice(8, 10)]: 1 } });

export interface TallyView { total: number; daysTakenPart: number; last7: DayMark[] }

export function tallyView(
  doc: TallyDoc | undefined, who: TallyWho, me: MemberId, members: readonly MemberId[], now: DayKey,
  ashoreOn: (day: DayKey, id: MemberId) => boolean,
): TallyView {
  const byMember = new Map(members.map((id) => [id, masksOf(doc?.days?.[id])]));
  const masks = (id: MemberId) => byMember.get(id);
  const last7: DayMark[] = [];
  for (let i = RHYTHM.chartDays - 1; i >= 0; i--) {
    const day = addDays(now, -i);
    const people = who === 'me' ? [me] : members;
    const hits = people.filter((id) => hasDay(masks(id), day)).length;
    const away = people.some((id) => ashoreOn(day, id));
    last7.push(who === 'raft' && members.length > 1 && hits === members.length ? 'both' : hits > 0 ? 'one' : away ? 'ashore' : 'none');
  }
  return {
    total: Number(doc?.total) || 0,
    daysTakenPart: countDays(who === 'me' ? masks(me) : orMasks(...members.map(masks))),
    last7,
  };
}
