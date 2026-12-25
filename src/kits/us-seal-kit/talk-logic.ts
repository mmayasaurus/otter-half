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

/** Open items oldest first; with includeDone, items talked about in the last 30 days follow, newest first. */
export function selectTalkLater(rows: readonly Row[], q: { where?: TalkWhere; includeDone?: boolean; now: number }): TalkLaterItem[] {
  const items = rows
    .filter((r) => typeof r.data?.deletedAt !== 'number' && r.data?.target && (!q.where || r.data.where === q.where))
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
  return rows.find((r) => r.data?.key === key && r.data.where === where
    && typeof r.data.doneAt !== 'number' && typeof r.data.deletedAt !== 'number');
}
