// Care entries that could not be logged yet. Pure operations over the stored list, oldest first.
import type { OutboxRecord } from '../types';

export const OUTBOX_MAX = 10;
export const OUTBOX_DAYS = 7;

export function pushOutbox(list: OutboxRecord[], record: OutboxRecord): OutboxRecord[] {
  return [...list.filter((r) => r.tryId !== record.tryId), record].slice(-OUTBOX_MAX);
}

export function pruneOutbox(list: OutboxRecord[], nowMs: number): OutboxRecord[] {
  return list.filter((r) => nowMs - r.at <= OUTBOX_DAYS * 86_400_000).slice(-OUTBOX_MAX);
}

/** Takes the oldest record out before it is sent, so a killed page can never log it twice. */
export function takeOutbox(list: OutboxRecord[]): { record: OutboxRecord | null; rest: OutboxRecord[] } {
  const [record, ...rest] = list;
  return { record: record ?? null, rest };
}

/** Puts a record that was refused back at the front, under its own try id. A full list still loses its oldest. */
export function restoreOutbox(list: OutboxRecord[], record: OutboxRecord): OutboxRecord[] {
  return [record, ...list.filter((r) => r.tryId !== record.tryId)].slice(-OUTBOX_MAX);
}

export function cleanOutbox(raw: unknown): OutboxRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (r): r is OutboxRecord =>
      typeof r === 'object' && r !== null && typeof (r as OutboxRecord).tryId === 'string' && Number.isFinite((r as OutboxRecord).at) && 
      typeof (r as OutboxRecord).input?.kind === 'string' && typeof (r as OutboxRecord).plain?.kind === 'string',
  );
}
