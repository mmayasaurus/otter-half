// Who: stored values are a member id or 'both'. "Mine, yours, ours" exist only at render time (spec 4.1).
import type { MemberId, Who } from './types';

interface Named { id: string; name: string; color: string }

export function whoLabel(who: Who, me: MemberId): 'mine' | 'yours' | 'ours' {
  if (who === 'both') return 'ours';
  return who === me ? 'mine' : 'yours';
}

/** 'Mine' | "Sam's" | 'Ours' ("Partner's" while not paired). */
export function whoName(who: Who, me: Named, partner: Named | null): string {
  const label = whoLabel(who, me.id);
  if (label === 'ours') return 'Ours';
  if (label === 'mine') return 'Mine';
  return possessive(partner?.name);
}

export function possessive(name: string | undefined | null): string {
  const n = name?.trim();
  return n ? `${n}'s` : "Partner's";
}

/** A member's colour, or the blended "ours" colour; my colour when not paired. */
export function colorFor(who: Who, me: Named, partner: Named | null): string {
  if (who === 'both') return partner ? `color-mix(in oklab, ${me.color} 50%, ${partner.color} 50%)` : me.color;
  if (who === me.id) return me.color;
  return partner?.color ?? me.color;
}

/** The values WhoChips may offer, in order: mine, partner's, ours. Never a value the caller cannot store. */
export function whoOptions(me: Named, partner: Named | null, allowBoth: boolean): Who[] {
  const out: Who[] = [me.id];
  if (partner) out.push(partner.id);
  if (allowBoth) out.push('both');
  return out;
}
