// Good Tide rules: validation, curiosity chips, cheers, excerpts (spec 4.10). Pure: randomness is injected.
import { CHIPS, SELF_LINES, type ChipFamily, type CuriosityChip } from './catalog';
import { ASK_MAX, MORE_MAX, WIN_MAX } from './constants';
import type { CheerKind, MemberId, Row, Win, WinReply, WinSize } from './types';

/** The slice of a seeded generator these rules need (`rng(seed)` from '@/core/gamekit' fits). */
export interface Dice {
  int(min: number, max: number): number;
}
export type DiceFactory = (seed: string) => Dice;

/** First line of a text, trimmed to `max` characters with an ellipsis when cut. */
export function firstLine(text: string, max: number): string {
  const line = (text ?? '').split(/\r?\n/).map((s) => s.trim()).find((s) => s.length > 0) ?? '';
  if (line.length <= max) return line;
  return `${line.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
}

export const excerpt = (text: string): string => firstLine(text, 24);

export function cleanWinText(text: string): string {
  return (text ?? '').replace(/\s+\n/g, '\n').trim().slice(0, WIN_MAX).trim();
}
export function validWinText(text: string): boolean {
  const t = (text ?? '').trim();
  return t.length >= 1 && t.length <= WIN_MAX;
}
export function cleanMore(text: string): string {
  return (text ?? '').trim().slice(0, MORE_MAX).trim();
}
export function cleanAsk(text: string): string {
  return (text ?? '').replace(/\s+/g, ' ').trim().slice(0, ASK_MAX).trim();
}

export const DEFAULT_CHEER: Record<WinSize, CheerKind> = {
  minnow: 'tail-drum',
  dolphin: 'splash-dance',
  whale: 'victory-lap',
};
export function defaultCheer(size: WinSize): CheerKind {
  return DEFAULT_CHEER[size] ?? 'tail-drum';
}

/** Material variant of a trophy's plinth, fixed when the win is created. */
export function trophyVariant(winId: string, dice: DiceFactory): number {
  return dice(winId).int(0, 5);
}

/**
 * Three curiosity chips for a win: always one `feel` and one `story`; the third family alternates
 * `next` / `you` with the parity of `roll`. Deterministic for (winId, roll), so both phones agree and a
 * reload shows the same three. "Other questions" increments `roll`.
 */
export function pickChips(winId: string, roll: number, dice: DiceFactory, pool: CuriosityChip[] = CHIPS): CuriosityChip[] {
  const r = dice(`${winId}:${roll}`);
  const third: ChipFamily = roll % 2 === 0 ? 'next' : 'you';
  const families: ChipFamily[] = ['feel', 'story', third];
  const out: CuriosityChip[] = [];
  for (const family of families) {
    const options = pool.filter((c) => c.family === family);
    if (options.length === 0) continue;
    // Rotate with the roll as well, so a reroll always changes at least the feel and story chips.
    const index = (r.int(0, options.length - 1) + Math.floor(roll / 2)) % options.length;
    out.push(options[index]);
  }
  return out;
}

/** Selecting chips: up to two; tapping a selected one clears it; a third tap replaces the oldest. */
export function toggleAsk(selected: readonly string[], id: string, max = 2): string[] {
  if (selected.includes(id)) return selected.filter((s) => s !== id);
  const next = [...selected, id];
  return next.length > max ? next.slice(next.length - max) : next;
}

/** A line about the sharer's otter for the self-celebration panel. */
export function selfLine(size: WinSize, winId: string, dice: DiceFactory): string {
  const lines = SELF_LINES[size] ?? SELF_LINES.minnow;
  return lines[dice(`self:${winId}`).int(0, lines.length - 1)];
}

export function canEditWin(win: Win, me: MemberId): boolean {
  return win.by === me && !win.reply && !win.deletedAt;
}
export function canReply(win: Win, me: MemberId): boolean {
  return win.by !== me && !win.reply && !win.deletedAt;
}

/** After the first reply only `asks`, `ask` and `text` may change; the cheer is fixed. */
export function replyPatch(
  existing: WinReply | undefined,
  by: MemberId,
  at: number,
  input: { cheer: CheerKind; asks: string[]; ask?: string; text?: string },
): Partial<WinReply> {
  const asks = Array.from(new Set(input.asks)).slice(0, 2);
  const ask = input.ask ? cleanAsk(input.ask) : '';
  const text = input.text ? input.text.trim().slice(0, WIN_MAX) : '';
  if (!existing) {
    return { by, at, cheer: input.cheer, asks, ...(ask ? { ask } : {}), ...(text ? { text } : {}) };
  }
  return { asks, ...(ask ? { ask } : {}), ...(text ? { text } : {}) };
}

/** Wins on the shelf, newest first. */
export function shelfWins(wins: Row<Win>[]): Row<Win>[] {
  return wins
    .filter((w) => w.data && typeof w.data.text === 'string' && !w.data.deletedAt)
    .sort((a, b) => b.data.at - a.data.at || (a.id < b.id ? 1 : -1));
}

/** Rows of three for the shelf planks. */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** The first question asked about a win, for the notification body. */
export function firstQuestion(reply: Pick<WinReply, 'asks' | 'ask'>, pool: CuriosityChip[] = CHIPS): string | undefined {
  for (const id of reply.asks ?? []) {
    const chip = pool.find((c) => c.id === id);
    if (chip) return chip.text;
  }
  return reply.ask || undefined;
}
