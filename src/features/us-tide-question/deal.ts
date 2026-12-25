// Tide Question — choosing the day's prompt and a swap replacement. Pure: the prompt kit's dealer and the
// member's private "allowed for me" check are passed in, so the same history gives the same deal on both phones.
import type { AnswerForm, Depth, Prompt } from '@/kits/us-prompt-kit';
import { hasMark, usedPromptIds } from './logic';
import { MAX_SWAPS, SWIM_SPACING, V1_FORMS } from './model';
import type { LocalDay, TideDay } from './model';

export interface DealRequest {
  kind: 'daily';
  maxDepth: Depth;
  apart?: boolean;
  forms: AnswerForm[];
  seed: string;
  exclude?: string[];
}

export interface DealCtx {
  spaceId: string;
  dayId: LocalDay;
  /** every cached day doc */
  days: TideDay[];
  /** the lower of the two depth dials */
  effectiveDepth: Depth;
  /** "we're apart right now" from the Together profile */
  apart: boolean;
  dealOne(o: DealRequest): Prompt | null | undefined;
  allowedForMe(p: Prompt): boolean;
}

const SALTS = 8;

/** Never deeper than the dial, never Dive, and no Swim when one of the 3 day docs just before was Swim. */
export function maxDepthFor(ctx: Pick<DealCtx, 'days' | 'dayId' | 'effectiveDepth'>): Depth {
  let max = Math.min(ctx.effectiveDepth, 3);
  const before = ctx.days
    .filter((d) => d.day < ctx.dayId && !!d.promptId)
    .sort((a, b) => (a.day < b.day ? 1 : -1))
    .slice(0, SWIM_SPACING);
  if (before.some((d) => d.depth === 3)) max = Math.min(max, 2);
  return Math.max(1, max) as Depth;
}

function deal(ctx: DealCtx, maxDepth: Depth, seed: string, exclude: Set<string> | null): Prompt | null {
  const p = ctx.dealOne({
    kind: 'daily', maxDepth, apart: ctx.apart, forms: [...V1_FORMS], seed,
    ...(exclude && exclude.size > 0 ? { exclude: [...exclude].sort() } : {}),
  });
  if (!p || p.depth > maxDepth || p.depth >= 4 || !V1_FORMS.includes(p.form)) return null;
  return p;
}

/**
 * The prompt for a day nobody has dealt yet. Tries 8 salted seeds for a prompt that is new to this Raft and
 * allowed for this member; if the pool has run dry it falls back to the last allowed (then the last) candidate.
 */
export function chooseDeal(ctx: DealCtx): Prompt | null {
  const used = usedPromptIds(ctx.days);
  const maxDepth = maxDepthFor(ctx);
  let lastAllowed: Prompt | null = null;
  let last: Prompt | null = null;
  for (const exclude of [used, null]) {
    for (let salt = 0; salt < SALTS; salt++) {
      const p = deal(ctx, maxDepth, `${ctx.spaceId}:${ctx.dayId}:${salt}`, exclude);
      if (!p) continue;
      const allowed = ctx.allowedForMe(p);
      if (allowed && !used.has(p.id)) return p;
      last = p;
      if (allowed) lastAllowed = p;
    }
    if (lastAllowed) return lastAllowed;
  }
  return last;
}

/**
 * The replacement for a swap, or null when the day cannot be swapped (an answer is in, three swaps are used,
 * it is not a pack question) or nothing else fits. Never deeper than the current question and never a prompt
 * this day has already shown.
 */
export function nextSwap(ctx: DealCtx, current: TideDay): Prompt | null {
  if (hasMark(current) || current.pairedAt || current.source !== 'pack') return null;
  if (current.passed.length >= MAX_SWAPS) return null;
  const used = usedPromptIds(ctx.days);
  const mine = new Set<string>([current.promptId, ...current.passed]);
  for (const id of mine) used.add(id);
  const maxDepth = Math.max(1, Math.min(maxDepthFor(ctx), current.depth)) as Depth;
  const gen = current.passed.length + 1;
  let fallback: Prompt | null = null;
  for (const exclude of [used, mine]) {
    for (let salt = 0; salt < SALTS; salt++) {
      const p = deal(ctx, maxDepth, `${ctx.spaceId}:${ctx.dayId}:s${gen}:${salt}`, exclude);
      if (!p || mine.has(p.id) || !ctx.allowedForMe(p)) continue;
      if (!used.has(p.id)) return p;
      fallback = fallback ?? p;
    }
    if (fallback) return fallback;
  }
  return null;
}
