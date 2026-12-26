// defineDeck: validation once at module load, plus the defaults every other file reads.
import { BUCKET_TARGET, CUSTOM_RATE } from './constants';
import type { Deck, DeckDef } from './types';

const ID_RE = /^[a-z0-9-]+\.[a-z0-9.-]+$/;

/** Validates a deck definition and freezes it. Throws on a malformed definition (see spec 3.2). */
export function defineDeck<P>(def: DeckDef<P>): Deck<P> {
  const fail = (why: string): never => { throw new Error(`defineDeck(${def?.id ?? '?'}): ${why}`); };
  if (!def || typeof def.id !== 'string') fail('a deck needs an id');
  if (!ID_RE.test(def.id) || def.id.endsWith('.') || def.id.includes('..')) {
    fail('id must be "<module-id>.<name>" using only a-z, 0-9, "." and "-"');
  }
  if (def.id.length > 40) fail('id must be at most 40 characters');
  if (!Array.isArray(def.packs) || def.packs.length === 0) fail('a deck needs at least one pack');
  const seen = new Set<string>();
  for (const p of def.packs) {
    if (seen.has(p.id)) fail(`duplicate pack id "${p.id}"`);
    seen.add(p.id);
    if (p.kind === 'warm' && p.maxHeat !== 2) fail(`warm pack "${p.id}" must have maxHeat 2`);
    else if (p.kind === 'hot' && p.maxHeat !== 3) fail(`hot pack "${p.id}" must have maxHeat 3`);
    else if (p.kind !== 'warm' && p.kind !== 'hot' && p.maxHeat > 1) {
      fail(`pack "${p.id}" of kind "${p.kind}" cannot have maxHeat above 1`);
    }
  }
  const we = def.spacing?.wildcardEvery;
  if (we) {
    const [lo, hi] = we;
    if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo < 2 || hi < lo) {
      fail('spacing.wildcardEvery must be [lo, hi] with 2 <= lo <= hi');
    }
  }
  const deck = Object.freeze({ def });
  defined.set(def.id, deck as unknown as Deck<unknown>);
  known = null;
  for (const cb of [...watchers]) cb();
  return deck;
}

/** Every deck defined in this page session. A game's decks appear when its code is first loaded. */
const defined = new Map<string, Deck<unknown>>();
let known: readonly Deck<unknown>[] | null = null;
const watchers = new Set<() => void>();

/** In the order they were defined; the same array until another deck is defined. */
export function knownDecks(): readonly Deck<unknown>[] { return (known ??= [...defined.values()]); }
export function watchDecks(cb: () => void): () => void {
  watchers.add(cb);
  return () => { watchers.delete(cb); };
}

/** The bottle limit of a deck, for the hooks that only know it by its id. */
export function definedMaxLen(deckId: string): number | undefined { return defined.get(deckId)?.def.custom?.maxLen; }

export interface DeckSpacing { noRepeatCategory: boolean; noConsecutiveDive: boolean; wildcardEvery?: [number, number] }

/** Spacing with the defaults applied. */
export function spacingOf<P>(def: DeckDef<P>): DeckSpacing {
  return {
    noRepeatCategory: def.spacing?.noRepeatCategory ?? true,
    noConsecutiveDive: def.spacing?.noConsecutiveDive ?? true,
    wildcardEvery: def.spacing?.wildcardEvery,
  };
}

/** Number of seen-set buckets for a deck. */
export function bucketsOf<P>(def: DeckDef<P>): number {
  if (def.buckets && def.buckets >= 1) return Math.floor(def.buckets);
  const sum = def.packs.reduce((a, p) => a + (p.count || 0), 0);
  return Math.max(1, Math.ceil(sum / BUCKET_TARGET));
}

export function customRate<P>(def: DeckDef<P>): number {
  return Math.max(3, def.custom?.rate ?? CUSTOM_RATE);
}
/** The part of a deck id before the first dot. */
export function moduleOf(deckId: string): string {
  const i = deckId.indexOf('.');
  return i < 0 ? deckId : deckId.slice(0, i);
}
/** The Ours pile is its own little deck with its own seen state. */
export function oursKey(deckId: string): string { return `${deckId}.ours`; }
