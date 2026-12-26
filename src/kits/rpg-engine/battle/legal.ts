import type {
  Action, ActionOption, BattleState, CallingDef, ContentIndex, Effect, Id, MarkId, SkillDef, Speed, SpliceHalfDef, Unit,
} from '../types';
import { MARKS, SPLICE_COST } from '../constants';
import { arr, clamp, int, isObj } from '../util';
import {
  copyState, foes, heroes, leastTangled, modsOf, partnerOf, speedIndex, SPEEDS, spend, spent, standing, statusDef, unitOf, weatherRules, withSpecial,
} from './state';

export type TargetKind = SkillDef['target'];
/** What an action would do, whoever wrote it: a skill, one of the engine's own three, or half a Splice. */
export interface Move { name: string; cost: number; speed: Speed; target: TargetKind; effects: readonly Effect[]; skill: boolean }

export const BASIC: Move = { name: 'Basic move', cost: 0, speed: 'steady', target: 'foe', effects: [{ op: 'hit', power: 100 }], skill: false };
export const GUARD: Move = { name: 'Guard', cost: 0, speed: 'swift', target: 'self', effects: [], skill: false };
export const RALLY: Move = { name: 'Rally', cost: 1, speed: 'swift', target: 'partner', effects: [], skill: false };

export const skillDef = (c: ContentIndex, id: Id): SkillDef | undefined => c.get<SkillDef>('skill', id);
export const callingOf = (c: ContentIndex, u: Unit | undefined): CallingDef | undefined =>
  u?.calling === undefined ? undefined : c.get<CallingDef>('calling', u.calling);

export function halfOf(c: ContentIndex, u: Unit, half: 'open' | 'finish'): SpliceHalfDef | undefined {
  const calling = callingOf(c, u);
  const id = half === 'open' ? calling?.spliceOpenId : calling?.spliceFinishId;
  return id === undefined ? undefined : c.get<SpliceHalfDef>('spliceHalf', id);
}

/** Every effect of a list, nested ones included, in order. */
export function flatEffects(effects: readonly Effect[] | undefined): Effect[] {
  const out: Effect[] = [];
  for (const e of arr(effects)) {
    if (!isObj(e)) continue;
    out.push(e);
    if (e.op === 'cash') out.push(...flatEffects(e.then));
    if (e.op === 'if') out.push(...flatEffects(e.then), ...flatEffects(e.else));
  }
  return out;
}
export const hitPower = (effects: readonly Effect[]): number =>
  flatEffects(effects).reduce((n, e) => (e.op === 'hit' ? n + int(e.power) * Math.max(1, int(e.hits, 1)) : n), 0);
export const cashOps = (effects: readonly Effect[]): Extract<Effect, { op: 'cash' }>[] =>
  flatEffects(effects).filter((e): e is Extract<Effect, { op: 'cash' }> => e.op === 'cash');
export const hasOp = (effects: readonly Effect[], ...ops: Effect['op'][]): boolean => flatEffects(effects).some((e) => ops.includes(e.op));
/** Marks a skill can leave on a Loose End. */
export const marksLeft = (d: { target?: TargetKind; effects: readonly Effect[] }): MarkId[] =>
  d.target !== undefined && d.target !== 'foe' && d.target !== 'allFoes'
    ? []
    : flatEffects(d.effects).flatMap((e) => (e.op === 'mark' && MARKS.includes(e.mark) ? [e.mark] : []));

export function moveFor(c: ContentIndex, u: Unit, a: Pick<Action, 'use' | 'splice' | 'assistOf'>): Move | undefined {
  if (a.use === 'basic') return BASIC;
  if (a.use === 'guard') return GUARD;
  if (a.use === 'rally') return RALLY;
  if (a.use === 'splice') {
    const half = a.splice === undefined ? undefined : halfOf(c, u, a.splice);
    if (!half) return undefined;
    const target = half.target ?? (a.splice === 'open' ? 'allFoes' : 'foe');
    return { name: half.nameFragment, cost: 0, speed: 'swift', target, effects: arr(half.effects), skill: false };
  }
  const d = skillDef(c, a.use);
  return d && { name: d.name, cost: a.assistOf === undefined ? int(d.cost) : 0, speed: d.speed, target: d.target, effects: arr(d.effects), skill: true };
}

/** Loose Ends this hero may touch: all that stand, except one that holds on to the hero. */
export function reachable(s: BattleState, hero: Unit, c: ContentIndex): Unit[] {
  const barred = hero.statuses.filter((st) => statusDef(c, st.id)?.special === 'cannot-target-source').map((st) => st.by);
  return foes(s).filter((f) => !barred.includes(f.uid));
}

/** What a Splice costs right now, and which mod (if any) makes it cheaper. */
export function splicePrice(s: BattleState): { cost: number; from?: { uid: string; key: string } } {
  let minus = 0;
  let from: { uid: string; key: string } | undefined;
  for (const h of heroes(s)) {
    for (const { mod, i } of modsOf(h, 'spliceCost')) {
      const key = 'm' + i;
      if (spent(h, key) < mod.uses && mod.minus > minus) {
        minus = mod.minus;
        from = { uid: h.uid, key };
      }
    }
  }
  const cost = Math.max(1, SPLICE_COST - minus);
  return from ? { cost, from } : { cost };
}

export const paySplice = (s: BattleState, price: ReturnType<typeof splicePrice>): void => {
  const u = unitOf(s, price.from?.uid);
  if (u && price.from) spend(u, price.from.key, spent(u, price.from.key) + 1);
};

/** Takes a payment back: the use of the mod that made it cheaper is there again, as if nothing had been spent. */
export const refundSplice = (s: BattleState, price: ReturnType<typeof splicePrice>): void => {
  const u = unitOf(s, price.from?.uid);
  if (!u?.mem.spent || !price.from) return;
  const left = spent(u, price.from.key) - 1;
  if (left > 0) return spend(u, price.from.key, left);
  delete u.mem.spent[price.from.key];
  if (!Object.keys(u.mem.spent).length) delete u.mem.spent;
};

/**
 * The speed an action resolves at: its own, then the weather, then statuses, then gear, then a rest.
 * `commit` uses up the charges and uses that shaped it.
 */
export function speedOf(s: BattleState, u: Unit, move: Move, c: ContentIndex): { speed: Speed; commit: () => void } {
  let at = speedIndex(move.speed);
  const uses: (() => void)[] = [];
  if (move.skill) {
    for (const r of weatherRules({ s, c })) if (r.k === 'heroSpeed' && SPEEDS[at] === r.from) at = speedIndex(r.to);
    let shift = 0;
    let always = false;
    for (const st of u.statuses) {
      const by = statusDef(c, st.id)?.mods?.speedShift;
      if (!by) continue;
      if (by === 2) always = true;
      else shift += by;
      if (st.charges !== undefined) uses.push(() => (st.charges = Math.max(0, st.charges! - 1)));
    }
    at = always ? 2 : clamp(at + shift, 0, 2);
    const faster = modsOf(u, 'speedUp').filter(({ mod, i }) => SPEEDS[at] === mod.from && spent(u, 'm' + i) < mod.uses);
    const top = faster.sort((x, y) => speedIndex(x.mod.to) - speedIndex(y.mod.to) || x.i - y.i)[0];
    if (top) {
      at = speedIndex(top.mod.to);
      uses.push(() => spend(u, 'm' + top.i, spent(u, 'm' + top.i) + 1));
    }
  }
  if (restUpPct(s, u) > 0) at = 0;
  return { speed: SPEEDS[at]!, commit: () => uses.forEach((f) => f()) };
}

/** The bonus of a `restUp` condition for a hero who Guarded last round; 0 when it does not apply. */
export const restUpPct = (s: BattleState, u: Unit): number =>
  u.side === 'hero' && u.mem.rested ? arr(s.rules).reduce((n, r) => (r.k === 'restUp' ? n + int(r.pct) : n), 0) : 0;

// ---- options --------------------------------------------------------------------------------------------------

function choicesFor(s: BattleState, u: Unit, move: Move, c: ContentIndex): string[][] {
  const partner = partnerOf(s, u.uid);
  switch (move.target) {
    case 'foe':
      return reachable(s, u, c).map((f) => [f.uid]);
    case 'allFoes': {
      const all = reachable(s, u, c).map((f) => f.uid);
      return all.length ? [all] : [];
    }
    case 'partner':
      return partner ? [[partner.uid]] : [];
    case 'party':
      return [heroes(s).filter((h) => standing(h) || hasOp(move.effects, 'rally')).map((h) => h.uid)];
    default:
      return [[u.uid]];
  }
}

function optionFor(s: BattleState, u: Unit, use: Id, c: ContentIndex, splice?: 'open' | 'finish', assistOf?: string): ActionOption | undefined {
  const move = moveFor(c, u, { use, ...(splice && { splice }), ...(assistOf !== undefined && { assistOf }) });
  if (!move) return undefined;
  const partner = partnerOf(s, u.uid);
  const choices = use === 'rally' ? (partner?.frazzled ? [[partner.uid]] : []) : choicesFor(s, u, move, c);
  const out: ActionOption = {
    use, name: move.name, cost: move.cost, speed: speedOf(s, u, move, c).speed, targetKind: move.target, targetChoices: choices,
  };
  if (splice) out.splice = splice;
  let reason: ActionOption['disabled'];
  if (use !== 'guard') {
    if (!standing(u)) reason = 'frazzled';
    else if (move.cost > u.focus) reason = 'focus';
    else if (use === 'splice' && s.tether < splicePrice(s).cost) reason = 'tether';
    else if ((use === 'splice' || (use !== 'rally' && move.target === 'partner' && !hasOp(move.effects, 'rally'))) && !standing(partner)) reason = 'partner-down';
    else if (!choices.length) reason = 'no-target';
  }
  if (reason) {
    out.disabled = reason;
    out.targetChoices = [];
  }
  return out;
}

/** The options on a state that is already a clean copy (see `copyState`). */
export function optionsOf(s: BattleState, heroUid: string, c: ContentIndex): ActionOption[] {
  const u = unitOf(s, heroUid);
  if (!u || u.side !== 'hero') return [];
  const list = [
    optionFor(s, u, 'basic', c),
    ...arr(u.skillIds).map((id) => optionFor(s, u, id, c)),
    optionFor(s, u, 'guard', c),
    optionFor(s, u, 'rally', c),
    optionFor(s, u, 'splice', c, 'open'),
    optionFor(s, u, 'splice', c, 'finish'),
  ].filter((o): o is ActionOption => o !== undefined);
  if (standing(u) && withSpecial(c, u, 'repeat-last')) {
    // Tied in a loop: last round's move again, or Guard. When that move cannot be had, the basic move will do.
    const last = u.mem.lastUse;
    const again = last !== 'splice' && list.some((o) => o.use === last && !o.disabled) ? last : 'basic';
    for (const o of list) {
      if (o.use === again || o.use === 'guard') continue;
      o.disabled = 'looped';
      o.targetChoices = [];
    }
  }
  return list;
}

type Fit = 'ok' | 'reaim' | 'no';

/** Whether an action can be done as sealed, after re-aiming, or not at all. */
export function fitOf(s: BattleState, heroUid: string, a: Action | undefined, c: ContentIndex): Fit {
  const u = unitOf(s, heroUid);
  if (!u || u.side !== 'hero' || typeof a?.use !== 'string') return 'no';
  let option: ActionOption | undefined;
  if (a.assistOf !== undefined) {
    if (skillDef(c, a.use)?.calling !== u.calling) return 'no';
    option = optionFor(s, u, a.use, c, undefined, a.assistOf);
  } else option = optionsOf(s, heroUid, c).find((o) => o.use === a.use && o.splice === a.splice);
  if (!option || option.disabled) return 'no';
  if (option.targetKind !== 'foe') return 'ok';
  const targets = arr(a.targets);
  if (option.targetChoices.length === 1 && targets.length !== 1) return 'ok';
  if (targets.length !== 1) return 'reaim';
  if (option.targetChoices.some((t) => t[0] === targets[0])) return 'ok';
  const gone = unitOf(s, targets[0]);
  if (gone?.side === 'foe' && !standing(gone)) return 'ok';
  return option.targetChoices.length === 1 && gone === undefined ? 'ok' : 'reaim';
}

/** Everything a hero could do now, in tray order. What is not possible is listed with the reason. */
export const legalActions = (s: BattleState, heroUid: string, c: ContentIndex): ActionOption[] => optionsOf(copyState(s), heroUid, c);

/** What a driver calls before it seals a plan: everything `legalActions` offers, and targets that have since settled. */
export const isLegal = (s: BattleState, heroUid: string, a: Action, c: ContentIndex): boolean => fitOf(copyState(s), heroUid, a, c) === 'ok';

/** The Loose End an action goes to: the chosen one, or the least tangled one the hero may touch. */
export function aimAt(s: BattleState, u: Unit, targets: readonly string[] | undefined, c: ContentIndex): Unit | undefined {
  const open = reachable(s, u, c);
  return open.find((f) => f.uid === targets?.[0]) ?? leastTangled(open);
}
