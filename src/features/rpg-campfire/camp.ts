// The five actions, who does what, and what the fifteen pairs give. Pure.
import type { Id } from '@/kits/rpg-engine';
import type { ExpeditionPatch } from '@/kits/rpg-save';
import type { ActionId, CampResult, Gain, Seat, Side, Stance, Supplies } from './types';

/** Table order: combo ids and rows follow it. */
export const ACTIONS: readonly ActionId[] = ['cook', 'mend', 'scout', 'tinker', 'tale'];
export const LIMIT = { tether: 5, grit: 3, supply: 9, supplyKinds: 12, buffs: 8, paws: 3 } as const;
const PATCH_SUPPLY = 'sturdy-patch';

const BY_STANCE: Record<Stance, readonly [ActionId, ActionId]> = {
  bold: ['scout', 'tale'], steady: ['cook', 'tinker'], careful: ['mend', 'cook'],
};
/** What a hero does unasked: the first of their two usual jobs that is still free. */
export const byStance = (stance: Stance, taken?: ActionId): ActionId => BY_STANCE[stance].find((x) => x !== taken) ?? BY_STANCE[stance][0];

export const comboIdOf = (a: ActionId, b: ActionId): string => [a, b].sort((x, y) => ACTIONS.indexOf(x) - ACTIONS.indexOf(y)).join('+');
export const COMBO_IDS: readonly string[] = ACTIONS.flatMap((a, i) => ACTIONS.slice(i).map((b) => comboIdOf(a, b)));
export const otherSeat = (s: Seat): Seat => (s === 'a' ? 'b' : 'a');
const isAction = (x: unknown): x is ActionId => ACTIONS.includes(x as ActionId);

/** Sealed picks stand. A side without one follows its stance around the other side. */
export function settleCamp(picks: Partial<Record<Seat, ActionId>>, stances: Record<Seat, Stance>): CampResult {
  const a: Side = isAction(picks.a) ? { action: picks.a, by: 'self' }
    : { action: byStance(stances.a, isAction(picks.b) ? picks.b : undefined), by: 'stance' };
  const b: Side = isAction(picks.b) ? { action: picks.b, by: 'self' } : { action: byStance(stances.b, a.action), by: 'stance' };
  return { a, b, comboId: comboIdOf(a.action, b.action) };
}

/** A member whose side was settled by stance speaks up. null: that side already chose for itself. */
export function changeSide(camp: CampResult, seat: Seat, action: ActionId): CampResult | null {
  if (camp[seat].by === 'self') return null;
  const next = { ...camp, [seat]: { action, by: 'self' } satisfies Side };
  return { ...next, comboId: comboIdOf(next.a.action, next.b.action) };
}

/** Ids of the supplies carried, fewest first: Tinker improves what is running low. */
export function tinkerSupply(supplies: Record<Id, number>): Id {
  const carried = Object.entries(supplies).filter(([, n]) => n > 0).sort(([i, n], [j, m]) => n - m || (i < j ? -1 : 1));
  return carried[0]?.[0] ?? PATCH_SUPPLY;
}

type Give = { k: 'tether' } | { k: 'grit' } | { k: 'supply'; id: Id } | { k: 'buff'; id: Id | null };
type KnowsBuff = (id: Id) => boolean;

/** Never a buff the loaded content does not know. */
const known = (has: KnowsBuff, ...ids: Id[]): Id | null => ids.find(has) ?? null;
function ownEffect(action: ActionId, supply: Id, has: KnowsBuff): Give {
  switch (action) {
    case 'cook': return { k: 'buff', id: known(has, 'warm-supper', 'fair-weather') };
    case 'mend': return { k: 'buff', id: known(has, 'patched') };
    case 'scout': return { k: 'buff', id: known(has, 'scouted', 'straight-story') };
    case 'tinker': return { k: 'supply', id: supply };
    case 'tale': return { k: 'tether' };
  }
}
function extraOf(comboId: string, supply: Id, has: KnowsBuff): Give[] {
  switch (comboId) {
    case 'cook+cook': case 'cook+tale': case 'tale+tale': return [{ k: 'tether' }];
    case 'mend+mend': case 'cook+scout': return [{ k: 'grit' }];
    case 'scout+scout': case 'scout+tinker': return [{ k: 'buff', id: known(has, 'straight-story') }];
    case 'tinker+tinker': case 'mend+tinker': return [{ k: 'supply', id: supply }];
    default: return [];
  }
}

/** Puts one gain where it fits, or moves it down the chain once: Tether, Grit, a Sturdy Patch, nothing. */
function land(at: Required<Supplies>, give: Give): Gain {
  const fitsSupply = (id: Id): boolean =>
    (at.supplies[id] ?? 0) < LIMIT.supply && ((at.supplies[id] ?? 0) > 0 || Object.keys(at.supplies).length < LIMIT.supplyKinds);
  const supply = (id: Id): Gain => {
    at.supplies = { ...at.supplies, [id]: (at.supplies[id] ?? 0) + 1 };
    return { k: 'supply', id, n: 1 };
  };
  if (give.k === 'buff' && give.id !== null && !at.buffs.includes(give.id) && at.buffs.length < LIMIT.buffs) {
    at.buffs = [...at.buffs, give.id];
    return { k: 'buff', id: give.id };
  }
  if (give.k === 'supply' && fitsSupply(give.id)) return supply(give.id);
  if ((give.k === 'tether' || give.k === 'buff') && at.tether < LIMIT.tether) {
    at.tether += 1;
    return { k: 'tether', n: 1 };
  }
  if (give.k !== 'supply' && at.grit < LIMIT.grit) {
    at.grit += 1;
    return { k: 'grit', n: 1 };
  }
  return fitsSupply(PATCH_SUPPLY) ? supply(PATCH_SUPPLY) : { k: 'full' };
}

/** Same things together, in the order they first came. */
function tally(gains: Gain[]): Gain[] {
  const out: Gain[] = [];
  for (const g of gains) {
    const same = out.find((o) => o.k === g.k && ('id' in o ? 'id' in g && o.id === g.id : true));
    if (!same) out.push({ ...g });
    else if ('n' in same && 'n' in g) same.n += g.n;
  }
  return out;
}

export interface Applied { patch: ExpeditionPatch | null; gains: Gain[] }

/** What this camp does to this expedition. `null` for the expedition: a stop off the path, where the company is the point. */
export function applyCamp(expedition: Supplies | null | undefined, camp: Pick<CampResult, 'a' | 'b' | 'comboId'> | null | undefined, hasBuff: KnowsBuff): Applied {
  if (!expedition) return { patch: null, gains: [{ k: 'company' }] };
  // somebody with a Knack for it may hold four: sitting down never costs one
  const paws = Math.max(expedition.paws, LIMIT.paws);
  const at = { supplies: { ...expedition.supplies }, buffs: [...expedition.buffs], tether: expedition.tether, grit: expedition.grit, paws };
  const gains: Gain[] = [];
  if (camp) {
    const supply = tinkerSupply(expedition.supplies);
    const own = [...new Set([camp.a.action, camp.b.action])].sort((x, y) => ACTIONS.indexOf(x) - ACTIONS.indexOf(y));
    for (const give of [...own.map((x) => ownEffect(x, supply, hasBuff)), ...extraOf(camp.comboId, supply, hasBuff)]) gains.push(land(at, give));
  }
  if (paws > expedition.paws) gains.push({ k: 'paws', n: paws });
  if (!camp) return { patch: { paws }, gains };
  return { patch: at, gains: tally(gains) };
}

/** What one action would give right now, for its row. */
export function previewAction(expedition: Supplies | null | undefined, action: ActionId, hasBuff: KnowsBuff): Gain {
  if (!expedition) return { k: 'company' };
  const at = { ...expedition, supplies: { ...expedition.supplies }, buffs: [...expedition.buffs] };
  return land(at, ownEffect(action, tinkerSupply(expedition.supplies), hasBuff));
}
