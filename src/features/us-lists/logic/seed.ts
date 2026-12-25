// First open ever (spec 4.1): two shared lists with fixed ids and positions, so two phones seeding at the same
// moment write identical patches and converge on exactly one "Groceries" and one "To-dos".
import type { BatchOp } from '@/core/sdk';
import { COLL, SEEDED_LISTS } from '../constants';

export function seedOps(hasDoc: (id: string) => boolean): BatchOp[] {
  return SEEDED_LISTS.filter((l) => !hasDoc(l.id)).map((l) => ({
    op: 'merge' as const,
    coll: COLL.lists,
    id: l.id,
    patch: { kind: l.kind, title: l.title, emoji: l.emoji, pos: l.pos },
  }));
}
