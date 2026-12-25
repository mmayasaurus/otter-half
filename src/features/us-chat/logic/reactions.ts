// Reactions: one emoji per member per message, stored as rx[memberId] (spec 4.5).
import type { MemberId } from '../model';

export interface RxChip { emoji: string; count: number; mine: boolean }

/** One chip per distinct emoji, in a stable order (by member id), so both phones draw the same row. */
export function summarize(rx: Record<MemberId, string> | null | undefined, me: MemberId): RxChip[] {
  if (!rx) return [];
  const out: RxChip[] = [];
  for (const member of Object.keys(rx).sort()) {
    const emoji = rx[member];
    if (!emoji) continue;
    const chip = out.find((c) => c.emoji === emoji);
    if (chip) {
      chip.count += 1;
      chip.mine = chip.mine || member === me;
    } else {
      out.push({ emoji, count: 1, mine: member === me });
    }
  }
  return out;
}

/** What to merge into rx[me]: the emoji, or null to remove mine when I tap my current one again. */
export function toggle(rx: Record<MemberId, string> | null | undefined, me: MemberId, emoji: string): string | null {
  return rx?.[me] === emoji ? null : emoji;
}

/** Most recent first, de-duplicated, at most `max`. */
export function pushRecent(list: readonly string[], value: string, max: number): string[] {
  return [value, ...list.filter((x) => x !== value)].slice(0, max);
}

/** Six slots: my recently used first (up to three), then the defaults that are not already shown. */
export function palette(defaults: readonly string[], recent: readonly string[], size = 6): string[] {
  const out: string[] = [];
  for (const e of [...recent.slice(0, 3), ...defaults]) {
    if (!out.includes(e)) out.push(e);
    if (out.length === size) break;
  }
  return out;
}
