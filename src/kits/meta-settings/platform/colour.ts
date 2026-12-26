// Two people, two colours: what to do when both take the same one in the same moment.
import type { Member } from '@/core/sdk';

export type Wearer = Pick<Member, 'id' | 'color' | 'joinedAt'>;

export const sameColour = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** What this phone has seen us wear since it opened. */
export interface Worn {
  /** My colours, oldest first. */
  mine: string[];
  /** We have been seen in two different colours, so being alike now is an accident and not how we arrived. */
  apart: boolean;
}

export function wearing(before: Worn | null, me: Wearer, partner: Wearer): Worn {
  const mine = before?.mine ?? [];
  const last = mine.at(-1);
  return {
    mine: last !== undefined && sameColour(last, me.color) ? mine : [...mine, me.color].slice(-8),
    apart: (before?.apart ?? false) || !sameColour(me.color, partner.color),
  };
}

const cameLater = (a: Wearer, b: Wearer): boolean => a.joinedAt > b.joinedAt || (a.joinedAt === b.joinedAt && a.id > b.id);

/** The colour I change to, or null when nothing has to change here. Both phones agree on who gives way. */
export function colourToWear(worn: Worn, me: Wearer, partner: Wearer, all: readonly string[]): string | null {
  if (!worn.apart || !sameColour(me.color, partner.color) || !cameLater(me, partner)) return null;
  const free = (c: string) => !sameColour(c, partner.color);
  const known = (c: string) => all.some((k) => sameColour(k, c));
  return worn.mine.findLast((c) => free(c) && known(c)) ?? all.find(free) ?? null;
}
