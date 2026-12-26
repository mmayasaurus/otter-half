// Seats, Fray's loaned kit, the party snapshot a battle starts from, and the settings that are really in effect.
import { deriveStats, levelFromXp, rollInt } from '@/kits/rpg-engine';
import type {
  ContentIndex, HeroBuild, HeroLook, HeroStats, Id, ItemInstance, MemberId, PartySnapshot, Slot, StandingOrders, Tuning,
} from '@/kits/rpg-engine';
import { CALLING_ORDER, FRAY_ID } from './constants';
import type { ContentPort } from './env';
import { STRINGS } from './strings';
import type { Campaign, ExpeditionDoc, HeroDoc, Seat } from './types';

/** Used only when content has none for a Calling. */
export const DEFAULT_ORDERS: StandingOrders = {
  stance: 'steady',
  rules: [
    { when: { k: 'partnerFrazzled' }, use: 'rally', target: 'partner' },
    { when: { k: 'selfPoiseBelow', pct: 35 }, use: 'guard', target: 'self' },
    { when: { k: 'always' }, use: 'basic', target: 'threatening' },
  ],
};

/** Never drawn: screens show the Fray mascot when the second place is a loan. */
export const FRAY_LOOK: HeroLook = {
  kin: 'otter', fur: 'driftwood-gray', face: 'otter-soft', ears: 'otter-round', tail: 'otter-rudder',
  palette: { main: '#777C8E', accent: '#E3E3E6', trim: '#D98A2B' },
};

export function ordersFor(content: ContentPort, c: ContentIndex, h: Pick<HeroBuild, 'calling'>, level: number): StandingOrders {
  try {
    const orders = content.defaultOrders(c, h.calling, level);
    return orders?.rules?.length ? orders : DEFAULT_ORDERS;
  } catch {
    return DEFAULT_ORDERS; // a Calling this build's content does not know
  }
}

const firstIds = (c: ContentIndex, kind: string, n: number): Id[] => (c.all(kind) as { id: Id }[]).slice(0, n).map((d) => d.id);

/** The stand-in for a partner without a Tender: the same on both phones, and it keeps up with the party. */
export function frayBuild(content: ContentPort, c: ContentIndex, camp: Pick<Campaign, 'seed'>, mine: HeroBuild, level: number): HeroBuild {
  const others = CALLING_ORDER.filter((id) => id !== mine.calling);
  const calling = others[rollInt(camp.seed, 'fray|calling', others.length)]!;
  const [t1 = '', t2 = t1] = firstIds(c, 'temperament', 2);
  return {
    memberId: FRAY_ID, name: STRINGS['hero.fray'], calling, origin: firstIds(c, 'origin', 1)[0] ?? '', temperaments: [t1, t2],
    look: FRAY_LOOK, traits: { brawn: 1, finesse: 1, wits: 1, heart: 1 },
    skillIds: content.defaultLoadout(c, calling, level), knownSkillIds: content.knownSkillsAt(c, calling, level), equip: {},
  };
}

/** The HeroBuild inside a stored hero. */
export function buildOf(h: HeroDoc): HeroBuild {
  const { v: _v, seat: _seat, createdAt: _createdAt, ...build } = h;
  return build;
}

export interface PartySources {
  camp: Campaign;
  heroes: Partial<Record<Seat, HeroDoc>>;
  item(uid: string): ItemInstance | undefined;
  tuning: Tuning;
}

const SEATS: readonly Seat[] = ['a', 'b'];

export const seatOf = (camp: Pick<Campaign, 'seats'>, memberId: MemberId): Seat | null =>
  (camp.seats.a === memberId ? 'a' : camp.seats.b === memberId ? 'b' : null);

/** What a hero wears, slot by slot. An item that has changed hands no longer counts. */
export function wornBy(h: HeroBuild, item: PartySources['item']): Partial<Record<Slot, ItemInstance>> {
  const out: Partial<Record<Slot, ItemInstance>> = {};
  for (const [slot, uid] of Object.entries(h.equip ?? {})) {
    const it = uid ? item(uid) : undefined;
    if (it && it.ownerId === h.memberId) out[slot as Slot] = it;
  }
  return out;
}

export interface PartyHero { build: HeroBuild; stats: HeroStats; uid: Seat }

/** Both places in seat order, with Fray's loaned kit in an empty one. Empty until one Tender exists. */
export function partyHeroes(content: ContentPort, c: ContentIndex, s: PartySources): PartyHero[] {
  const level = levelFromXp(s.camp.partyXp).level;
  const real = SEATS.map((seat) => s.heroes[seat]);
  const anyone = real.find((h) => h !== undefined);
  if (!anyone) return [];
  const builds = real.map((h) => (h ? buildOf(h) : frayBuild(content, c, s.camp, buildOf(anyone), level)));
  const gear = builds.map((b) => Object.values(wornBy(b, s.item)));
  return SEATS.map((uid, i) => ({
    uid, build: builds[i]!, stats: deriveStats(builds[i]!, level, gear[i]!, s.camp.knacks, c, gear[1 - i]!),
  }));
}

export function partySnapshot(
  content: ContentPort, c: ContentIndex, s: PartySources, e?: Pick<ExpeditionDoc, 'tether' | 'buffs'>,
): PartySnapshot | undefined {
  const heroes = partyHeroes(content, c, s);
  if (!heroes.length) return undefined;
  return { level: levelFromXp(s.camp.partyXp).level, heroes, tether: e?.tether ?? 0, tuning: s.tuning, buffs: e?.buffs ?? [] };
}

/** One partner asking for gentler is enough; knottier and the open table need both to have said yes. */
export function effectiveTuning(wanted: Tuning, knottierAgreed: boolean): Tuning {
  if (wanted === 'gentler') return 'gentler';
  return wanted === 'knottier' && knottierAgreed ? 'knottier' : 'standard';
}
