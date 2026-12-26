// What other modules can point at: ideas, plans, stamps and draws (spec 5, "Refs minted").
import type { UsRef } from '@/kits/us-common-kit';

const MODULE = 'us-dates';
type Snapshot = { title?: string; emoji?: string };

/** `title` is what a chip shows when the thing itself is gone. */
const mint = (kind: string, id: string, snap?: Snapshot): UsRef => ({
  module: MODULE, kind, id, title: snap?.title ?? 'A date idea', ...(snap?.emoji ? { emoji: snap.emoji } : {}),
});

export const ideaRef = (cardId: string, snap?: Snapshot): UsRef => mint('idea', cardId, snap);
export const planRef = (planId: string, snap?: Snapshot): UsRef => mint('plan', planId, snap);
export const doneRef = (planId: string, snap?: Snapshot): UsRef => mint('done', planId, snap);
export const drawRef = (drawId: string): UsRef => mint('draw', drawId, { title: 'Date Jar', emoji: '🫙' });
