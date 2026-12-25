// buildRows: the pure list the thread renders: day separators, clusters, system rows, the "Left for you"
// divider and outbox rows (spec 4.3).
import { CLUSTER_GAP_MS, DIVIDER_NO_CURSOR_MAX, isKnownKind, isUnsent } from '../model';
import type { MemberId, Msg } from '../model';

export type Pos = 'single' | 'first' | 'middle' | 'last';
export type SystemVariant = 'unsent' | 'ear' | 'unknown';

export interface OutboxRowItem { key: string; count: number; failed: boolean }

export type Row =
  | { type: 'day'; key: string; day: string }
  | { type: 'divider'; key: string }
  | { type: 'msg'; key: string; msg: Msg; mine: boolean; pos: Pos; showAvatar: boolean; showTime: boolean }
  | { type: 'system'; key: string; msg: Msg; mine: boolean; variant: SystemVariant }
  | { type: 'outbox'; key: string; item: OutboxRowItem };

export interface RowsOpts {
  me: MemberId;
  /** my read cursor captured when the screen mounted; undefined when no cursor exists yet */
  readAtOpen: string | undefined;
  /** viewer-local day of a timestamp, 'YYYY-MM-DD' */
  dayOf(at: number): string;
  /** local day used for outbox rows (they have no timestamp yet) */
  today: string;
}

export function systemVariant(msg: Msg): SystemVariant | null {
  if (isUnsent(msg.d)) return 'unsent';
  if (!isKnownKind(msg.d.kind)) return 'unknown';
  if (msg.d.kind === 'ear') return 'ear';
  return null;
}

/** Counts as "something the partner left": their message, not unsent. */
function isPartnerContent(msg: Msg, me: MemberId): boolean {
  return msg.by !== me && !isUnsent(msg.d);
}

/**
 * The id of the first partner message after my read cursor, or null. With no cursor yet (new device, new
 * member) the divider goes before the oldest loaded partner message only when there are 20 or fewer of them.
 */
export function firstUnread(messages: Msg[], me: MemberId, readAtOpen: string | undefined): string | null {
  if (readAtOpen === undefined) {
    let first: string | null = null;
    let n = 0;
    for (const msg of messages) {
      if (!isPartnerContent(msg, me)) continue;
      if (first === null) first = msg.id;
      n += 1;
      if (n > DIVIDER_NO_CURSOR_MAX) return null;
    }
    return first;
  }
  for (const msg of messages) {
    if (msg.id > readAtOpen && isPartnerContent(msg, me)) return msg.id;
  }
  return null;
}

export function buildRows(messages: Msg[], outbox: OutboxRowItem[], opts: RowsOpts): Row[] {
  const rows: Row[] = [];
  const dividerAt = firstUnread(messages, opts.me, opts.readAtOpen);
  let lastDay = '';
  // index (in rows) of the previous message row when it can still be joined by the next message
  let open: { index: number; by: MemberId; at: number } | null = null;

  for (const msg of messages) {
    const dayKey = opts.dayOf(msg.d.at);
    if (dayKey !== lastDay) {
      rows.push({ type: 'day', key: `day.${dayKey}`, day: dayKey });
      lastDay = dayKey;
      open = null;
    }
    if (msg.id === dividerAt) {
      rows.push({ type: 'divider', key: 'divider' });
      open = null;
    }
    const mine = msg.by === opts.me;
    const variant = systemVariant(msg);
    if (variant) {
      rows.push({ type: 'system', key: msg.id, msg, mine, variant });
      open = null;
      continue;
    }
    const joins: boolean = open !== null && open.by === msg.by && msg.d.at - open.at <= CLUSTER_GAP_MS && msg.d.at >= open.at;
    if (joins && open) {
      const prev = rows[open.index];
      if (prev && prev.type === 'msg') {
        rows[open.index] = { ...prev, pos: prev.pos === 'single' ? 'first' : 'middle', showAvatar: false, showTime: false };
      }
    }
    rows.push({ type: 'msg', key: msg.id, msg, mine, pos: joins ? 'last' : 'single', showAvatar: !mine, showTime: true });
    open = { index: rows.length - 1, by: msg.by, at: msg.d.at };
  }

  if (outbox.length > 0) {
    if (lastDay !== opts.today) rows.push({ type: 'day', key: `day.${opts.today}`, day: opts.today });
    for (const item of outbox) rows.push({ type: 'outbox', key: `outbox.${item.key}`, item });
  }
  return rows;
}

export type DayLabel =
  | { kind: 'today' }
  | { kind: 'yesterday' }
  | { kind: 'weekday'; name: string }
  | { kind: 'date' };

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) / 86_400_000);
}

/** "Today", "Yesterday", the weekday name for the previous 5 days, otherwise a formatted date. */
export function dayLabel(dayKey: string, today: string): DayLabel {
  const diff = dayNumber(today) - dayNumber(dayKey);
  if (diff === 0) return { kind: 'today' };
  if (diff === 1) return { kind: 'yesterday' };
  if (diff >= 2 && diff <= 6) return { kind: 'weekday', name: WEEKDAYS[(((dayNumber(dayKey) + 4) % 7) + 7) % 7]! };
  return { kind: 'date' };
}

/** Local noon of a day key as epoch ms: safe to hand to date formatters in any time zone. */
export function dayKeyToNoon(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12).getTime();
}
