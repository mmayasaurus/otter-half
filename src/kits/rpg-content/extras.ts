import type { CallingId, CorePack, Id, MarkId } from '@/kits/rpg-engine';

/** Display-only words that no engine type carries. Ids are Loose Ends unless a comment says otherwise. */
export interface CoreExtras {
  /** Rule-card lines, by rule index. */
  cards: Record<Id, string[]>;
  /** Alt text, for Loose Ends, items, NPCs, materials and Snarls. */
  looks: Record<Id, string>;
  settleLines: Record<Id, string>;
  /** One line per Loose End for the Lost and Settled book. */
  codexLines: Record<Id, string>;
  basicNames: Record<CallingId, string>;
  markShapes: Record<MarkId, string>;
}
export type PackExtras = Partial<CoreExtras>;

/** Names, icons and texts of the three actions every hero has. Their numbers are the engine's. */
export interface ActionText { id: 'basic' | 'guard' | 'rally'; name: string; desc: string; icon: Id }

/** The core pack as this kit really ships it: the engine's `CorePack` plus the display-only parts. */
export interface FullCorePack extends CorePack {
  actions: ActionText[];
  extras: CoreExtras;
}

/**
 * The same words as index lines, so `altText` and any screen can read them from a `ContentIndex`:
 * `look-<id>`, `settle-<id>`, `codex-<id>` and `card-<id>-<rule index>`.
 */
export function extraLines(x: PackExtras | undefined): Record<Id, string> {
  const out: Record<Id, string> = {};
  if (!x) return out;
  const put = (prefix: string, words: Record<Id, string> | undefined) => {
    for (const [id, text] of Object.entries(words ?? {})) out[`${prefix}-${id}`] = text;
  };
  put('look', x.looks);
  put('settle', x.settleLines);
  put('codex', x.codexLines);
  for (const [id, cards] of Object.entries(x.cards ?? {})) cards.forEach((text, i) => (out[`card-${id}-${i}`] = text));
  return out;
}
