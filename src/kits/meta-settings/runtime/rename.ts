import { session } from '@/core/sdk';

let mine: string | null = null;

/** Renames the Raft and remembers that it was me, so only the other phone is told. */
export async function renameRaft(name: string): Promise<void> {
  mine = name;
  await session.updateSpace({ name });
}

export const iRenamedIt = (name: string): boolean => name === mine;
