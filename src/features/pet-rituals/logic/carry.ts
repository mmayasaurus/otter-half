// The one line parked for tomorrow: which day it lands on, and what happens to the line before it. Pure.
import { day } from '@/core/services';
import { nightKey } from '@/kits/pet-cove-kit';
import type { CareItem, CareItemInput } from '@/kits/pet-cove-kit';
import { LANTERN, MODULE } from '../constants';

/** The local day after the night `atMs` belongs to: before and after midnight alike. */
export const carryDay = (atMs: number): string => day.add(nightKey(atMs), 1);

export const cleanLine = (text: string): string =>
  [...text.replace(/\s+/g, ' ').trim()].slice(0, LANTERN.lineMax).join('').trim();

/** What `planCarry` needs to know about an item carried earlier. */
export type Carried = Pick<CareItem, 'id' | 'schedule'>;
export interface CarryPlan { archive: string[]; upsert?: { title: string; date: string }; update?: { id: string; title: string } }

/** One line is ever carried at a time. `existing` are my unarchived items of this module. */
export function planCarry(existing: readonly Carried[], line: string, atMs: number): CarryPlan {
  const title = cleanLine(line);
  const date = carryDay(atMs);
  const tonights = existing.filter((i) => i.schedule.date === date);
  if (!title) return { archive: tonights.map((i) => i.id) };
  if (tonights.length) return { archive: [], update: { id: tonights[0].id, title } };
  return { archive: existing.map((i) => i.id), upsert: { title, date } };
}

/** The private once-item behind a parked line. */
export const carryItem = (owner: string, title: string, date: string): CareItemInput => ({
  owner, mode: 'mine', module: MODULE, title, icon: '🏮', kind: 'goal',
  schedule: { kind: 'once', date, part: 'morning' }, share: 'me',
});
