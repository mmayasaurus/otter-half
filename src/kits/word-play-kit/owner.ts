// Finder attribution: colour + initial + pattern, never colour alone.
import { createContext, useCallback, useContext, useMemo } from 'react';
import { useSession } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import type { MemberId } from '@/kits/word-kit';
import type { OwnerStyle } from './types';

export interface OwnerMember {
  id: string;
  name: string;
  color: string;
  joinedAt: number;
}

/** A member as the kit's cameos need them (a session Member, or a made-up one on the demo page). */
export type KitPerson = OwnerMember & Pick<Member, 'otter'>;

/** A member's colour as the kit draws it: lifted towards the ink at night so a deep colour still shows (see play.css). */
export const drawn = (color: string) => `color-mix(in srgb, ${color}, var(--wpk-lift, var(--oh-ink) 0%))`;

const NEUTRAL = 'var(--oh-ink-3)';

function initialOf(name: string, letters: number): string {
  const chars = Array.from(name.trim()).slice(0, letters);
  if (!chars.length) return '?';
  return chars[0].toLocaleUpperCase() + chars.slice(1).join('').toLocaleLowerCase();
}

export function unknownOwner(memberId: MemberId): OwnerStyle {
  return { memberId, name: 'Someone', color: NEUTRAL, initial: '?', pattern: 'solid', isMe: false };
}

/** Pure: styles for one or two members. First to join is solid, second is dashed. */
export function ownerStyles(members: readonly OwnerMember[], meId: string): Record<MemberId, OwnerStyle> {
  const byJoin = [...members].sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
  let initials = byJoin.map((m) => initialOf(m.name, 1));
  const clash = () => new Set(initials).size < initials.length;
  if (clash()) initials = byJoin.map((m) => initialOf(m.name, 2));
  // Identical names, or names that share their first two letters: number them in joining order.
  if (clash()) initials = byJoin.map((_, i) => String(i + 1));
  const out: Record<MemberId, OwnerStyle> = {};
  byJoin.forEach((m, i) => {
    out[m.id] = {
      memberId: m.id,
      name: m.name,
      color: m.color || NEUTRAL,
      initial: initials[i],
      pattern: i === 0 ? 'solid' : 'dashed',
      isMe: m.id === meId,
    };
  });
  return out;
}

/** Internal: lets the demo page show two members without a signed-in session. */
export const DemoMembersContext = createContext<{ me: KitPerson; partner: KitPerson } | null>(null);

/** The two of you (internal). Both null while signed out. */
export function useKitPeople(): { me: KitPerson | null; partner: KitPerson | null } {
  const { me, partner } = useSession();
  return useContext(DemoMembersContext) ?? { me, partner };
}

export function useOwnerStyle(): (memberId: MemberId) => OwnerStyle {
  const { me, partner } = useKitPeople();
  const styles = useMemo(() => ownerStyles([me, partner].filter((m) => m !== null), me?.id ?? ''), [me, partner]);
  return useCallback((id: MemberId) => styles[id] ?? unknownOwner(id), [styles]);
}
