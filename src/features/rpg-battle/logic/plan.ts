// Building a plan of one to three rounds. Everything here is a question to the engine; nothing here is a rule of its own.
import { legalActions, previewAction, resolveRound, stateHash } from '@/kits/rpg-engine';
import type { Action, ActionOption, ActionPreview, BattleState, ContentIndex, Unit } from '@/kits/rpg-engine';
import type { PlanPayload } from '@/kits/rpg-save';
import { otherSeat, type Draft, type Seat, type Slot, type SlotIndex } from './types';
import { foesOf, unit, upright } from './units';

const STAND_PCT = 30;
export const EMPTY_DRAFT: Draft = { slots: [], active: 0, signals: [] };

export const actionOf = (s: Slot): Action => ({
  use: s.use, targets: s.targets, ...(s.splice && { splice: s.splice }), ...(s.orElse && { orElse: { use: s.orElse.use, targets: s.orElse.targets } }),
});

/** Where a hero stands once a paw was held out: what the later slots of a Frazzled hero are planned on. */
function raised(s: BattleState, me: Seat): BattleState {
  return {
    ...s, units: s.units.map((u) => (u.uid === me && u.frazzled ? { ...u, frazzled: false, hp: Math.max(1, Math.floor((u.maxHp * STAND_PCT) / 100)), focus: 1 } : u)),
  };
}

export interface Projection {
  state: BattleState;
  /** The rounds before it may well be the last ones. */
  over: boolean;
  /** Somebody has to help me up first. */
  raised: boolean;
}

const memo = new Map<string, Projection>();
/**
 * What the board may look like when slot `n` is played: my own moves, and a partner who only Guards. For legality,
 * Focus, Tether and target lists; never shown as a promise.
 */
export function project(state: BattleState, slots: readonly Slot[], n: number, me: Seat, c: ContentIndex): Projection {
  if (n <= 0) return { state, over: false, raised: false };
  const key = `${stateHash(state)}/${me}/${n}/${JSON.stringify(slots.slice(0, n))}`;
  const known = memo.get(key);
  if (known) return known;
  let s = state;
  let over = false;
  for (let i = 0; i < n; i++) {
    const slot = slots[i];
    const mine: Action = slot ? actionOf(slot) : { use: 'guard', targets: [me] };
    const other = otherSeat(me);
    const next = resolveRound(s, { [me]: mine, [other]: { use: 'guard', targets: [other] } }, c, 'preview').state;
    // once it is over there is nothing to aim at: the choices stay those of the round before
    if (next.outcome) {
      over = true;
      s = { ...s, round: s.round + 1 };
    } else s = next;
  }
  const down = Boolean(unit(s, me)?.frazzled);
  const out: Projection = { state: down ? raised(s, me) : s, over, raised: down };
  if (memo.size > 120) memo.clear();
  memo.set(key, out);
  return out;
}

export const sameMove = (o: ActionOption, s: Pick<Slot, 'use' | 'splice'>): boolean => o.use === s.use && o.splice === s.splice;
export const optionFor = (options: readonly ActionOption[], s: Pick<Slot, 'use' | 'splice'>): ActionOption | undefined => options.find((o) => sameMove(o, s));
const sameTargets = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);
const share = (u: Unit): number => u.hp / Math.max(1, u.maxHp);

/** Who a move is for when nobody has said yet. */
export function defaultTargets(option: ActionOption, state: BattleState, others: readonly Slot[], me: Seat, c: ContentIndex): string[] {
  const choices = option.targetChoices;
  if (option.targetKind !== 'foe' || choices.length < 2) return choices[0] ?? [];
  const legal = (uid: string | undefined): string[] | undefined => choices.find((t) => t[0] === uid);
  const shared = others.map((s) => s.targets[0]).find((uid) => legal(uid) && unit(state, uid)?.side === 'foe');
  if (shared) return legal(shared)!;
  const ready = choices.find((t) =>
    previewAction(state, me, { use: option.use, targets: t, ...(option.splice && { splice: option.splice }) }, c).hits.some((h) => h.uid === t[0] && h.cashReady));
  if (ready) return ready;
  const lowest = foesOf(state).filter((u) => upright(u) && legal(u.uid)).sort((x, y) => share(x) - share(y))[0];
  return legal(lowest?.uid) ?? choices[0] ?? [];
}

const GUARD = (me: Seat): NonNullable<Slot['orElse']> => ({ use: 'guard', targets: [me] });

/** What happens if the first choice cannot. A round planned from afar falls back to Guard, half a Splice to the basic move. */
export function defaultOrElse(slot: Slot, index: number, me: Seat, state: BattleState): Slot['orElse'] {
  if (slot.use === 'splice') {
    const aim = slot.targets.find((uid) => unit(state, uid)?.side === 'foe') ?? foesOf(state).find(upright)?.uid;
    return aim ? { use: 'basic', targets: [aim] } : GUARD(me);
  }
  return index > 0 && slot.use !== 'guard' ? GUARD(me) : undefined;
}
export const withFallback = (slot: Slot, to: 'basic' | 'guard', me: Seat, state: BattleState): Slot => {
  const aim = slot.targets.find((uid) => unit(state, uid)?.side === 'foe') ?? foesOf(state).find(upright)?.uid;
  return { ...slot, orElse: to === 'basic' && aim ? { use: 'basic', targets: [aim] } : GUARD(me) };
};

export function slotFrom(option: ActionOption, targets: string[], index: number, me: Seat, state: BattleState): Slot {
  const slot: Slot = { use: option.use, targets, ...(option.splice && { splice: option.splice }) };
  const orElse = defaultOrElse(slot, index, me, state);
  return orElse ? { ...slot, orElse } : slot;
}

/** Is this slot still something the hero could do there? */
export function fits(slot: Slot, options: readonly ActionOption[]): boolean {
  const o = optionFor(options, slot);
  if (!o || o.disabled) return false;
  return o.targetKind !== 'foe' || o.targetChoices.some((t) => sameTargets(t, slot.targets));
}

/** Later slots are planned on top of earlier ones: what no longer fits is taken out, and what follows it too. */
export function settleDraft(draft: Draft, state: BattleState, me: Seat, c: ContentIndex, max: 1 | 3): Draft {
  const kept: Slot[] = [];
  const down = Boolean(unit(state, me)?.frazzled);
  for (const slot of draft.slots.slice(0, max)) {
    const i = kept.length;
    if (i === 0 && down) {
      kept.push({ use: 'guard', targets: [me] });
      continue;
    }
    const at = project(state, kept, i, me, c);
    if (!fits(slot, legalActions(at.state, me, c))) break;
    kept.push(slot);
  }
  if (down && !kept.length) kept.push({ use: 'guard', targets: [me] });
  const slots = kept.length === draft.slots.length && kept.every((s, i) => s === draft.slots[i]) ? draft.slots : kept;
  const active = Math.min(draft.active, Math.min(slots.length, max - 1)) as SlotIndex;
  const assist = draft.assist && draft.assist.round < Math.max(1, slots.length) ? draft.assist : undefined;
  const { assist: _old, ...rest } = draft;
  return { ...rest, slots, active, ...(assist && { assist }) };
}

export function putSlot(draft: Draft, index: SlotIndex, slot: Slot, state: BattleState, me: Seat, c: ContentIndex, max: 1 | 3): Draft {
  const slots = draft.slots.slice();
  slots[Math.min(index, slots.length)] = slot;
  return settleDraft({ ...draft, slots }, state, me, c, max);
}
/** Takes a round out, and the ones after it: a plan has no holes. */
export const clearFrom = (draft: Draft, index: SlotIndex): Draft => ({ ...draft, slots: draft.slots.slice(0, index), active: index });

/** What I had planned past the round the exchange stopped at becomes my next draft. */
export function carryForward(planned: readonly Action[], played: number, state: BattleState, me: Seat, c: ContentIndex, max: 1 | 3): Slot[] {
  if (state.outcome || unit(state, me)?.frazzled) return [];
  const left = planned.slice(Math.max(0, played)).map((a): Slot => ({
    use: a.use, targets: a.targets.slice(), ...(a.splice && { splice: a.splice }), ...(a.orElse && { orElse: a.orElse }), carried: true,
  }));
  const out: Slot[] = [];
  for (const slot of left.slice(0, max)) {
    const at = project(state, out, out.length, me, c);
    // an illegal one goes, and so do the ones built on it
    if (!fits(slot, legalActions(at.state, me, c))) break;
    out.push(slot);
  }
  return out;
}

export function toPayload(draft: Draft): PlanPayload {
  const [signal] = draft.signals;
  return { actions: draft.slots.map(actionOf), ...(signal && { signal }), ...(draft.assist && { assist: draft.assist }) };
}
export function draftFrom(p: PlanPayload | undefined, signals: Draft['signals']): Draft {
  if (!p) return { ...EMPTY_DRAFT, signals };
  const slots = p.actions.map((a): Slot => ({ use: a.use, targets: a.targets, ...(a.splice && { splice: a.splice }), ...(a.orElse && { orElse: a.orElse }) }));
  return { slots, active: 0, signals: signals.length ? signals : p.signal ? [p.signal] : [], ...(p.assist && { assist: p.assist }) };
}

/** The most the Loose Ends mean to do to a hero this round reaches the end of its Poise. */
export function mayFrazzle(state: BattleState, me: Seat, intents: readonly { targets: string[]; amount?: [number, number] }[], preview?: ActionPreview): boolean {
  const u = unit(state, me);
  if (!u || u.frazzled) return false;
  const coming = intents.reduce((n, i) => (i.targets.includes(me) ? n + (i.amount?.[1] ?? 0) : n), 0);
  const cover = Math.max(u.cover, preview?.covers.find((x) => x.uid === me)?.amount ?? 0);
  return coming > 0 && coming - cover >= u.hp;
}
