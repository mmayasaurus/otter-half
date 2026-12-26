interface Joined { id: string; joinedAt: number }

/** One fixed order of the two of you, the same on both phones: who joined the Raft first. */
export function comesFirst(one: Joined, other: Joined | null | undefined): boolean {
  if (!other) return true;
  return one.joinedAt < other.joinedAt || (one.joinedAt === other.joinedAt && one.id < other.id);
}
