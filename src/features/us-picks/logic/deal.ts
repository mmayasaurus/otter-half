// Dealing a handful from a deck or a big saved set, with a memory (spec 4.3).
import { rng } from '@/core/gamekit';
import { FAVOURITES_PER_HANDFUL, FAVOURITE_DAYS, HANDFUL, REPEAT_DAYS, type LocalDay, type PickDoc } from '../types';
import { titleKey } from './options';

export interface Dealable { id: string; title: string; apart?: boolean; retired?: boolean }
export interface Memory { lastWonDay?: LocalDay; lastOfferedAt?: number }
/** By deck card id for cards ('food-012'), and by title for the options of saved sets. */
export interface History { bySrc: ReadonlyMap<string, Memory>; byTitle: ReadonlyMap<string, Memory> }

const dayNumber = (day: LocalDay): number => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
export const daysBetween = (from: LocalDay, to: LocalDay): number => dayNumber(to) - dayNumber(from);

/** What was offered and what won, from every pick still in the book. */
export function historyOf(picks: readonly PickDoc[], dayKey: (ts: number) => LocalDay): History {
  const bySrc = new Map<string, Memory>();
  const byTitle = new Map<string, Memory>();
  const note = (map: Map<string, Memory>, key: string, offeredAt: number, wonDay?: LocalDay): void => {
    const old = map.get(key) ?? {};
    const won = wonDay && (!old.lastWonDay || wonDay > old.lastWonDay) ? wonDay : old.lastWonDay;
    map.set(key, { lastOfferedAt: Math.max(old.lastOfferedAt ?? 0, offeredAt), ...(won ? { lastWonDay: won } : {}) });
  };
  for (const p of picks) {
    if (p.deletedAt) continue;
    const winner = p.status === 'decided' ? p.result?.winner : undefined;
    for (const id of p.order) {
      const o = p.options[id];
      if (!o) continue;
      const wonDay = winner === id && p.result ? dayKey(p.result.at) : undefined;
      if (o.src) note(bySrc, o.src, p.createdAt, wonDay);
      note(byTitle, titleKey(o.title), p.createdAt, wonDay);
    }
  }
  return { bySrc, byTitle };
}

export type Standing = 'resting' | 'favourite' | 'other';
export function standing(m: Memory | undefined, today: LocalDay): Standing {
  if (!m?.lastWonDay) return 'other';
  const ago = daysBetween(m.lastWonDay, today);
  if (ago <= REPEAT_DAYS) return 'resting';
  return ago <= FAVOURITE_DAYS ? 'favourite' : 'other';
}

export interface DealInput<C extends Dealable> {
  cards: readonly C[];
  hidden: ReadonlySet<string>;
  memory(card: C): Memory | undefined;
  today: LocalDay;
  apart: boolean;
  seed: string;
  size?: number;
  /** the "Deal old favourites" setting */
  favourites?: boolean;
}

export function dealHandful<C extends Dealable>(p: DealInput<C>): C[] {
  const { size = HANDFUL, favourites = true } = p;
  const r = rng(p.seed);
  let pool = p.cards.filter((c) => !c.retired && !p.hidden.has(c.id));
  if (p.apart) {
    const near = pool.filter((c) => c.apart !== false);
    if (near.length >= size) pool = near;
  }
  const groups: Record<Standing, C[]> = { resting: [], favourite: [], other: [] };
  for (const c of pool) groups[standing(p.memory(c), p.today)].push(c);
  const offered = (c: C): number => p.memory(c)?.lastOfferedAt ?? 0;
  const won = (c: C): string => p.memory(c)?.lastWonDay ?? '';

  const favs = r.fork('favourites').shuffle(groups.favourite);
  const quota = favourites ? Math.min(FAVOURITES_PER_HANDFUL, size) : 0;
  const hand = favs.slice(0, quota);
  const others = r.fork('others').shuffle(groups.other).sort((a, b) => offered(a) - offered(b));
  const resting = [...groups.resting].sort((a, b) => (won(a) < won(b) ? -1 : won(a) > won(b) ? 1 : 0));
  for (const c of [...others, ...favs.slice(quota), ...resting]) {
    if (hand.length >= size) break;
    hand.push(c);
  }
  return r.fork('hand').shuffle(hand);
}
