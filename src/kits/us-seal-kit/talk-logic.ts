// Talk-later list: pure selection rules (spec 4.7).
import type { TalkLaterDoc, TalkLaterItem, TalkWhere } from './types';

export const TALKED_KEEP_MS = 30 * 86_400_000;
export const TALK_TEXT_MAX = 140;

export function cleanTalkText(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  const chars = Array.from(flat);
  return chars.length <= TALK_TEXT_MAX ? flat : `${chars.slice(0, TALK_TEXT_MAX - 1).join('').trimEnd()}…`;
}

interface Row { id: string; data: TalkLaterDoc }

function toItem({ id, data }: Row): TalkLaterItem {
  const item: TalkLaterItem = { id, target: data.target, text: data.text, by: data.by, where: data.where, at: data.at };
  if (typeof data.doneAt === 'number') item.doneAt = data.doneAt;
  if (data.doneBy) item.doneBy = data.doneBy;
  return item;
}

/** The same topic for the same place, saved by both of us at once (or offline): one item in two documents. */
const twins = (a: TalkLaterDoc, b: TalkLaterDoc): boolean => a.key === b.key && a.where === b.where;
const isOpen = (d: TalkLaterDoc | undefined): d is TalkLaterDoc =>
  !!d && typeof d.doneAt !== 'number' && typeof d.deletedAt !== 'number';
const older = (a: Row, b: Row): number => a.data.at - b.data.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** The other open documents behind one open item. Whoever changes the item removes these, so no copy surfaces later. */
export function copiesOf(rows: readonly Row[], id: string): string[] {
  const row = rows.find((r) => r.id === id);
  if (!row || !isOpen(row.data)) return [];
  return rows.filter((r) => r.id !== id && isOpen(r.data) && twins(r.data, row.data)).map((r) => r.id);
}

/** Open items oldest first; with includeDone, items talked about in the last 30 days follow, newest first. */
export function selectTalkLater(rows: readonly Row[], q: { where?: TalkWhere; includeDone?: boolean; now: number }): TalkLaterItem[] {
  const taken = new Set<string>();
  const items = [...rows].filter((r) => r.data).sort(older)
    .filter((r) => typeof r.data?.deletedAt !== 'number' && r.data?.target && (!q.where || r.data.where === q.where))
    .filter(({ data }) => { // of an item saved twice, both phones show the earliest
      if (!isOpen(data)) return true;
      const topic = `${data.where} ${data.key}`;
      if (taken.has(topic)) return false;
      taken.add(topic);
      return true;
    })
    .map(toItem);
  const byId = (a: TalkLaterItem, b: TalkLaterItem): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const open = items.filter((i) => i.doneAt === undefined).sort((a, b) => a.at - b.at || byId(a, b));
  if (!q.includeDone) return open;
  const done = items
    .filter((i) => i.doneAt !== undefined && q.now - i.doneAt <= TALKED_KEEP_MS)
    .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0) || byId(a, b));
  return [...open, ...done];
}

export function findOpen(rows: readonly Row[], key: string, where: TalkWhere): Row | undefined {
  return rows.find((r) => isOpen(r.data) && r.data.key === key && r.data.where === where);
}
