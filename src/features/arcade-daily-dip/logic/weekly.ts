// Numbers behind the Kelp Tug card (spec 4.8). Pure.

export const ROPE_REACH = 6;
export const ROPE_STEP_PX = 18;
export const MAX_BEADS = 8;
export const MAX_LEAVES = 12;

/** Whole knots the bow sits from the middle; positive is toward me. Never far enough to reach an otter. */
export function ropeOffset(my: number, partner: number): number {
  const diff = my - partner;
  return Math.max(-ROPE_REACH, Math.min(ROPE_REACH, diff));
}

/** How many to draw, and how many more there are. */
export function capped(count: number, cap: number): { shown: number; more: number } {
  const n = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  return { shown: Math.min(n, cap), more: Math.max(0, n - cap) };
}
export const beads = (knots: number): { shown: number; more: number } => capped(knots, MAX_BEADS);
export const leaves = (together: number): { shown: number; more: number } => capped(together, MAX_LEAVES);

export type CaptainView = { kind: 'none' } | { kind: 'tie' } | { kind: 'me' } | { kind: 'partner' };

export function captainView(captain: string | undefined, meId: string, partnerId: string | undefined): CaptainView {
  if (captain === undefined) return { kind: 'none' };
  if (captain === 'tie') return { kind: 'tie' };
  if (captain === meId) return { kind: 'me' };
  if (captain === partnerId) return { kind: 'partner' };
  return { kind: 'none' };
}

export function captainLine(view: CaptainView, me: string, partner: string): string | undefined {
  switch (view.kind) {
    case 'none': return undefined;
    case 'tie': return 'Last week: co-captains';
    case 'me': return `Last week's captain: ${me}`;
    case 'partner': return `Last week's captain: ${partner}`;
  }
}

/** "You have 3 knots, Sam has 2" */
export function knotsLabel(my: number, partner: string, theirs: number): string {
  return `You have ${my} ${my === 1 ? 'knot' : 'knots'}, ${partner} has ${theirs}`;
}
