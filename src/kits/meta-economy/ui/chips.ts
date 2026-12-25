// Which chips a receipt becomes (spec 3.5). Pure, plus the queue the floating layer shows.
import { pick } from '@/core/copy';
import { STRINGS, t } from '../strings';
import type { RewardReceipt } from '../types';

export type ChipKind = 'shells' | 'pearls' | 'bond' | 'half' | 'rest';
export interface ChipSpec {
  kind: ChipKind;
  /** 0 for the two that carry words. */
  amount: number;
  text: string;
  aria: string;
}

const REST = ['rest.1', 'rest.2', 'rest.3', 'rest.4', 'rest.5', 'rest.6'] as const;
const HALF = ['half.1', 'half.2', 'half.3'] as const;
export const restLine = (day: string): string => STRINGS[pick(REST, `rest:${day}`)];

export interface ChipContext {
  /** Bond has had its introduction (level 2). */
  introduced: boolean;
  /** Nobody has joined yet: Pearls are not mentioned. */
  solo: boolean;
  /** This is the one time today the resting line may show. */
  sayResting: boolean;
  day: string;
}

function gain(kind: 'shells' | 'pearls' | 'bond', n: number): ChipSpec {
  return {
    kind, amount: n, text: kind === 'bond' ? t('chip.bond', { n }) : t('chip.shells', { n }),
    aria: kind === 'shells' ? t('aria.gain.shells', { n }) : kind === 'pearls' ? t('aria.gain.pearls', { n }) : t('aria.gain.bond', { n }),
  };
}

export function chipsFor(receipt: RewardReceipt, ctx: ChipContext): ChipSpec[] {
  if (receipt.duplicate || receipt.quiet) return [];
  const out: ChipSpec[] = [];
  if (receipt.shells > 0) out.push(gain('shells', receipt.shells));
  if (receipt.pearls > 0 && !ctx.solo) out.push(gain('pearls', receipt.pearls));
  if (receipt.bondXp > 0 && ctx.introduced) out.push(gain('bond', receipt.bondXp));
  if (receipt.pair === 'half' && !ctx.solo) {
    const text = STRINGS[pick(HALF, receipt.grantId)];
    out.push({ kind: 'half', amount: 0, text, aria: text });
  }
  if (receipt.resting && !receipt.pair && ctx.sayResting) {
    const text = restLine(ctx.day);
    out.push({ kind: 'rest', amount: 0, text, aria: text });
  }
  return out;
}

// ----- the floating layer's queue -----------------------------------------------------------------------------------

export interface FloatingChip extends ChipSpec {
  id: number;
  bornAt: number;
  leaving: boolean;
}

const MERGE_MS = 600;
const HOLD_MS = 900;
const WORDS_HOLD_MS = 2600;
export const LEAVE_MS = 440;

let seq = 0;
let floating: readonly FloatingChip[] = [];
const timers = new Map<number, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();

function change(next: readonly FloatingChip[]): void {
  floating = next;
  listeners.forEach((fn) => fn());
}
function schedule(id: number, ms: number): void {
  clearTimeout(timers.get(id));
  timers.set(id, setTimeout(() => {
    change(floating.map((chip) => (chip.id === id ? { ...chip, leaving: true } : chip)));
    timers.set(id, setTimeout(() => {
      timers.delete(id);
      change(floating.filter((chip) => chip.id !== id));
    }, LEAVE_MS));
  }, ms));
}

/** Show chips under the header. Gains of one kind that follow each other within 600 ms become one chip. Returns the kinds that are new. */
export function float(specs: readonly ChipSpec[]): ChipKind[] {
  const fresh: ChipKind[] = [];
  const at = Date.now();
  let next = [...floating];
  for (const spec of specs) {
    const same = next.find((chip) => chip.kind === spec.kind && !chip.leaving && chip.amount > 0 && spec.amount > 0 && at - chip.bornAt < MERGE_MS);
    if (same) {
      const sum = gain(spec.kind as 'shells' | 'pearls' | 'bond', same.amount + spec.amount);
      next = next.map((chip) => (chip === same ? { ...chip, ...sum, bornAt: at } : chip));
      schedule(same.id, HOLD_MS);
    } else {
      const chip: FloatingChip = { ...spec, id: ++seq, bornAt: at, leaving: false };
      next.push(chip);
      fresh.push(spec.kind);
      schedule(chip.id, spec.amount > 0 ? HOLD_MS : WORDS_HOLD_MS);
    }
  }
  change(next);
  return fresh;
}

export const floatingChips = {
  get: (): readonly FloatingChip[] => floating,
  subscribe(cb: () => void): () => void {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
};

// ----- pairs somebody is looking at --------------------------------------------------------------------------------

const watched = new Map<string, number>();
/** While a chip for this pair is on screen it tells the news itself; the host then stays quiet. */
export function watchPair(id: string): () => void {
  watched.set(id, (watched.get(id) ?? 0) + 1);
  return () => {
    const left = (watched.get(id) ?? 1) - 1;
    if (left > 0) watched.set(id, left);
    else watched.delete(id);
  };
}
export const isWatched = (id: string): boolean => watched.has(id);

// ----- the resting line, once a day ----------------------------------------------------------------------------------

let restClaim: { day: string; by: string } | null = null;
/** The first receipt of the day to ask gets to say it. Asking again with the same id gives the same answer. */
export function claimRest(day: string, by: string): boolean {
  if (restClaim?.day !== day) restClaim = { day, by };
  return restClaim.by === by;
}
