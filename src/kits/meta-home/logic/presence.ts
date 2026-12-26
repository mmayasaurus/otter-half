/** What the shell publishes as the place of someone who chose not to be seen (docs/api/shell.md). */
export const UNSEEN = 'unseen';

/** My partner's presence as the Float may use it: a member who chose not to be seen is simply not here. */
export function seenPresence(p: { online: boolean; at: string | null }): { online: boolean; route: string | null } {
  const here = p.online && p.at !== UNSEEN;
  return { online: here, route: here ? p.at : null };
}
