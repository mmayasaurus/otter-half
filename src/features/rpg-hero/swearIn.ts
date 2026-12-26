// The signing, step by step. The first write is the one that counts; everything after it is best effort and repaired by the sheet.
import { defaultLoadout, defaultOrders, knownSkillsAt } from '@/kits/rpg-content';
import { rollItem, validateBuild } from '@/kits/rpg-engine';
import type { ContentIndex, HeroBuild, Id, MemberId } from '@/kits/rpg-engine';
import type { RpgApi, RpgMomentsApi } from '@/kits/rpg-save';
import { cleanName } from '@/kits/rpg-ui';
import { ID, NAME_MAX, originOf } from './core';
import type { HeroDraft } from './draft';
import { firstIncomplete } from './draft';
import { legalSpread } from './growth';

export interface SaveDeps {
  rpg: Pick<RpgApi, 'createHero' | 'setOrders' | 'grant' | 'equip'>;
  moments: Pick<RpgMomentsApi, 'firstTry' | 'resolved'>;
  index: ContentIndex; me: MemberId; level: number;
  /** The campaign's seed as far as this phone knows it. A Common item rolls nothing with it, so a guess changes nothing. */
  seed(): string | undefined;
}

export function buildFrom(d: HeroDraft, c: ContentIndex, level: number): Omit<HeroBuild, 'memberId' | 'equip'> {
  if (firstIncomplete(d) !== 'sign' || !d.calling || !d.traits || !d.origin) throw new RangeError('rpg-hero: this Tender is not finished');
  return {
    name: cleanName(d.name, NAME_MAX), calling: d.calling, origin: d.origin, temperaments: [d.temperaments[0]!, d.temperaments[1]!],
    look: d.look, traits: d.traits, knownSkillIds: knownSkillsAt(c, d.calling, level), skillIds: defaultLoadout(c, d.calling, level),
  };
}

/** Codes that would mean a mistake in this module. Points left over are normal for whoever joins a party that is already under way. */
export function buildFaults(b: Omit<HeroBuild, 'memberId' | 'equip'>, c: ContentIndex, level: number): string[] {
  return validateBuild({ ...b, memberId: 'draft', equip: {} }, level, c)
    .filter((code) => code !== 'trait-unspent' && !(code === 'trait-total' && legalSpread(b.traits, level)));
}

export const mementoKey = (me: MemberId): string => `origin.${me}`;
/** The Origin's Memento, once, and into its slot. Used by the signing and, when that was cut short, by the first visit to the sheet. */
export async function giveMemento(x: Pick<SaveDeps, 'rpg' | 'index' | 'me' | 'seed'>, originId: Id): Promise<void> {
  const base = originOf(x.index, originId)?.mementoId;
  if (!base) return;
  const item = rollItem(base, 0, 1, x.seed() ?? 'first-line', mementoKey(x.me), x.index);
  const r = await x.rpg.grant({ items: [item] }, mementoKey(x.me), { to: x.me });
  const uid = r.items[x.me]?.[0];
  if (!r.duplicate && uid) await x.rpg.equip('memento', uid);
}

/** Rejects with an RpgError when the register could not be signed; the draft stays as it is then. */
export async function swearIn(x: SaveDeps, d: HeroDraft): Promise<void> {
  const build = buildFrom(d, x.index, x.level);
  const faults = buildFaults(build, x.index, x.level);
  if (faults.length && import.meta.env.DEV) throw new Error(`rpg-hero: the wizard made a Tender with ${faults.join(', ')}`);
  await x.rpg.createHero(build);
  const quietly = (what: string, job: Promise<unknown>): Promise<unknown> =>
    job.catch((err: unknown) => console.warn(`[rpg-hero] ${what} waits for the next visit`, err));
  await quietly('orders', x.rpg.setOrders(defaultOrders(x.index, build.calling, x.level)));
  await quietly('the Memento', giveMemento(x, build.origin));
  void quietly('the first-try reward', x.moments.firstTry(ID));
  void quietly('the invitation', x.moments.resolved(`hero.${x.me}`));
}
