// Echoes: old light answers that come back as "still true?" (spec section 4.10). Pure.
import { diffDays } from './days';
import { seeded } from './seeded';
import type { DealInput, EchoSource, LocalDay, Prompt, TopicTag } from './types';

export const DAY_MS = 86_400_000;
export const SHOWN_DAYS = 400;          // a shown prompt (or an echo) is not repeated for this long
export const ECHO_MIN_AGE_DAYS = 180;
type Seen = DealInput['seen'];

export interface EchoContext {
  now: number;
  seen: Seen;
  retired: readonly string[];
  topicsOn: readonly TopicTag[];
  mutes: readonly TopicTag[];
  getPrompt(id: string): Prompt | undefined;
}

/** Section 4.10. */
export function pickEchoFrom<T extends EchoSource>(answered: readonly T[], today: LocalDay, seed: string, ctx: EchoContext): T | null {
  const latest = new Map<string, T>();
  for (const item of answered) {
    if (!item || typeof item.promptId !== 'string' || typeof item.day !== 'string') continue;
    const prev = latest.get(item.promptId);
    if (!prev || item.day > prev.day) latest.set(item.promptId, item);
  }
  const ok: T[] = [];
  for (const item of latest.values()) {
    const p = item.prompt ?? ctx.getPrompt(item.promptId);
    if (!p || p.depth > 2) continue;
    if (!(p.echoable === true || p.pack === 'custom')) continue;
    let age: number;
    try { age = diffDays(item.day, today); } catch { continue; }
    if (age < ECHO_MIN_AGE_DAYS) continue;
    if (ctx.retired.includes(item.promptId)) continue;
    if (!p.topics.every((t) => ctx.topicsOn.includes(t) && !ctx.mutes.includes(t))) continue;
    const echoed = ctx.seen[`echo.${item.promptId}`];
    if (echoed && ctx.now - echoed.at < SHOWN_DAYS * DAY_MS) continue;
    ok.push(item);
  }
  if (ok.length === 0) return null;
  ok.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.promptId < b.promptId ? -1 : a.promptId > b.promptId ? 1 : 0));
  return seeded(seed).pick(ok.slice(0, 10));
}
