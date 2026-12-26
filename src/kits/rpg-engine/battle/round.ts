import type { Action, BattleEvent, BattleState, ContentIndex, Speed, Unit } from '../types';
import { FOCUS_MAX, FOREVER, RULES, TETHER_MAX } from '../constants';
import { arr, clamp, clone, hashOf, int } from '../util';
import {
  addStatus, changeFocus, checkOutcome, dropSpentStatuses, endStatus, endWeather, endWindUp, newAct, removeFoe, runAct,
  runPassive, standUp,
} from './effects';
import { countDown, doFoe, phaseOf, planFoes, showWindUp, tickFuses, type FoePlan } from './foes';
import { aimAt, cashOps, fitOf, moveFor, paySplice, reachable, refundSplice, speedOf, splicePrice, type Move } from './legal';
import {
  behaves, foes, heroes, isReversed, makeCtx, modsOf, partnerOf, pastSoftCap, snarlDefOf, snarlOf, spend, SPEEDS, speedIndex, standing,
  statusDef, statusSum, unitOf, type Ctx, type Pending,
} from './state';

export const LONG_FIGHT_LINE = 'fray-long-one';

// ---- declaring ------------------------------------------------------------------------------------------------

/** The action a hero will really take: as sealed, re-aimed, the second choice, or Guard. */
export function settleOn(s: BattleState, u: Unit, a: Action | undefined, c: ContentIndex, splice: boolean): Action {
  const guard: Action = { use: 'guard', targets: [u.uid] };
  const marks = { ...(a?.fray && { fray: true as const }), ...(a?.rule !== undefined && { rule: a.rule }) };
  for (const choice of [a, a?.orElse && { ...a.orElse, ...marks }] as (Action | undefined)[]) {
    if (!choice || (choice.use === 'splice' && !splice)) continue;
    const fit = fitOf(s, u.uid, choice, c);
    if (fit === 'ok') return choice;
    if (fit === 'reaim') return { ...choice, targets: [aimAt(s, u, undefined, c)?.uid ?? u.uid] };
  }
  return { ...guard, ...(a?.fray && { fray: true as const }) };
}

/** Takes the Guard stance: it holds from here to the end of the round. */
function takeGuard(ctx: Ctx, u: Unit, a: Action, was?: string): void {
  if (!standing(u)) return;
  ctx.events.push({
    t: 'act', uid: u.uid, use: 'guard', speed: 'swift', ...(a.rule !== undefined && { byRule: a.rule }), ...(was !== undefined && { was }),
  });
  u.mem.lastUse = 'guard';
  addStatus(ctx, u, 'guarded', 1, u.uid, true);
  ctx.guarded.push(u.uid);
  if (modsOf(u, 'afterGuardHitPct').length) spend(u, 'patient', 1);
  changeFocus(ctx, u, RULES.guardFocus);
  for (const { mod } of modsOf(u, 'onGuard')) {
    const partner = partnerOf(ctx.s, u.uid);
    runPassive(ctx, u, 'guard', arr(mod.effects), mod.to === 'partner' ? (partner ? [partner] : []) : [u]);
  }
}

/** Checks, pays for and queues one hero's action. Guard happens at once. */
export function declare(ctx: Ctx, u: Unit, planned: Action | undefined, chosen: Action): void {
  const move = moveFor(ctx.c, u, chosen)!;
  const was = planned && planned.use !== chosen.use ? planned.use : undefined;
  if (chosen.use === 'guard') return takeGuard(ctx, u, chosen, was);
  const { speed, commit } = speedOf(ctx.s, u, move, ctx.c);
  commit();
  dropSpentStatuses(ctx, u);
  u.focus = clamp(u.focus - move.cost, 0, FOCUS_MAX);
  u.mem.lastUse = chosen.use;
  ctx.pending.push({ uid: u.uid, action: chosen, speed, cost: move.cost, ...(was !== undefined && { was }) });
}

/** Declares the round's actions. A Splice needs both halves; one alone turns into its `orElse`. */
export function declareAll(ctx: Ctx, plans: Record<string, Action>): void {
  const { s, c } = ctx;
  const pair = heroes(s).filter(standing);
  const wants = pair.map((u) => (Object.hasOwn(plans, u.uid) ? plans[u.uid] : undefined));
  const halves = wants.map((a) => (a?.use === 'splice' ? a.splice : undefined));
  const both =
    pair.length === 2 && halves.includes('open') && halves.includes('finish') && pair.every((u, i) => fitOf(s, u.uid, wants[i], c) !== 'no');
  // Both choices are read off the same opening picture, before either hero pays or takes a stance.
  const chosen = pair.map((u, i) => settleOn(s, u, wants[i], c, both));
  if (both) {
    const price = splicePrice(s);
    paySplice(s, price);
    s.tether = Math.max(0, s.tether - price.cost);
    ctx.splice = price;
    for (const p of pair) p.mem.lastUse = 'splice';
    pair.forEach((u, i) => ctx.pending.push({ uid: u.uid, action: chosen[i]!, speed: 'swift', cost: price.cost }));
    return;
  }
  pair.forEach((u, i) => declare(ctx, u, wants[i], chosen[i]!));
}

// ---- hero actions ---------------------------------------------------------------------------------------------

/** Both heroes reaching for a shy one keeps it here for good. */
function reach(ctx: Ctx, u: Unit, targets: readonly Unit[]): void {
  for (const f of targets) {
    if (f.side !== 'foe' || !standing(f)) continue;
    const by = (ctx.aimed[f.uid] ??= []);
    if (!by.includes(u.uid)) by.push(u.uid);
    if (behaves(ctx.c, f, 'flees-unless-cornered') && heroes(ctx.s).filter(standing).every((h) => by.includes(h.uid))) f.mem.cornered = true;
    // Whoever it was holding on to is free as soon as the other hero touches it.
    for (const h of heroes(ctx.s)) {
      if (h.uid === u.uid) continue;
      for (const st of h.statuses.slice()) {
        if (st.by === f.uid && statusDef(ctx.c, st.id)?.special === 'cannot-target-source') endStatus(ctx, h, st.id);
      }
    }
  }
}

function aimOf(ctx: Ctx, u: Unit, a: Action, move: Move): Unit[] {
  const { s, c } = ctx;
  switch (move.target) {
    case 'foe': {
      const t = aimAt(s, u, a.targets, c);
      return t ? [t] : [];
    }
    case 'allFoes':
      return reachable(s, u, c);
    case 'party':
      return heroes(s);
    case 'partner':
      return heroes(s).filter((h) => h.uid !== u.uid);
    default:
      return [u];
  }
}

export function doHero(ctx: Ctx, p: Pending, o?: { held?: boolean; free?: boolean }): void {
  const { c } = ctx;
  const u = unitOf(ctx.s, p.uid);
  if (!standing(u)) return;
  const a = p.action;
  const move = moveFor(c, u, a);
  if (!move) return;
  if (!o?.held) ctx.acted.push(u.uid);
  ctx.events.push({
    t: 'act', uid: u.uid, use: a.use, speed: p.speed, ...(a.rule !== undefined && { byRule: a.rule }), ...(p.was !== undefined && { was: p.was }),
    ...(o?.held && { held: true }), ...(a.assistOf !== undefined && { assist: true }),
  });
  const targets = aimOf(ctx, u, a, move);
  const partner = partnerOf(ctx.s, u.uid);
  const nothing = a.use === 'rally' ? !partner?.frazzled : !targets.length;
  if (nothing) {
    // Nobody left to do it to: the action comes to nothing and its Focus is given back.
    if (o?.held && p.cost > 0) changeFocus(ctx, u, p.cost);
    else u.focus = clamp(u.focus + (a.use === 'splice' ? 0 : p.cost), 0, FOCUS_MAX);
    return;
  }
  if (!o?.held && a.use !== 'splice' && p.cost > 0) ctx.events.push({ t: 'focus', uid: u.uid, delta: -p.cost });
  if (a.use === 'rally') return standUp(ctx, partner!, RULES.rallyPct);
  reach(ctx, u, targets);
  const half = a.use === 'splice' && a.splice !== undefined ? c.get<{ spliceOpenId: string; spliceFinishId: string }>('calling', u.calling ?? '') : undefined;
  const use = half ? (a.splice === 'open' ? half.spliceOpenId : half.spliceFinishId) : a.use;
  const unlearned = a.fray === true || a.assistOf !== undefined;
  const act = newAct(u, use, p.speed, targets, { unlearned });
  runAct(ctx, act, move.effects);
  for (const f of targets) {
    if (!standing(f) || f.side !== 'foe') continue;
    const power = act.power[f.uid] ?? 0;
    f.mem.echoBy = u.uid;
    f.mem.echoPower = power;
    if (!unlearned && power > 0) f.mem.echoUse = use;
  }
}

/** Both halves, one straight after the other. */
function doSplice(ctx: Ctx): void {
  const { s, c } = ctx;
  delete ctx.splice;
  const open = ctx.pending.find((p) => p.action.splice === 'open')!;
  const finish = ctx.pending.find((p) => p.action.splice === 'finish')!;
  const opener = unitOf(s, open.uid)!;
  const finisher = unitOf(s, finish.uid)!;
  const openId = c.get<{ spliceOpenId: string }>('calling', opener.calling!)!.spliceOpenId;
  const finishId = c.get<{ spliceFinishId: string }>('calling', finisher.calling!)!.spliceFinishId;
  ctx.events.push({ t: 'splice', opener: opener.uid, finisher: finisher.uid, openId, finishId });
  ctx.events.push({ t: 'tether', delta: -open.cost, why: 'spent' });
  const flag = `spliced:${openId}-${finishId}`;
  if (!s.flags.includes(flag)) s.flags.push(flag);
  ctx.pending = ctx.pending.filter((p) => p !== open && p !== finish);
  doHero(ctx, open);
  if (!checkOutcome(ctx)) doHero(ctx, finish);
}

/** Hands back what a Splice cost that is not going to happen: the Tether, and the use of whatever made it cheaper. */
function returnSplice(ctx: Ctx): void {
  if (!ctx.splice) return;
  ctx.s.tether = Math.min(TETHER_MAX, ctx.s.tether + ctx.splice.cost);
  refundSplice(ctx.s, ctx.splice);
  delete ctx.splice;
}

/** On a reversed round a half can be put off or sit down before the Splice comes round. Everything it cost comes back. */
function breakSplice(ctx: Ctx): void {
  const { s, c } = ctx;
  if (!ctx.splice) return;
  const left = ctx.pending.filter((p) => p.action.use === 'splice');
  if (left.length === 2) return;
  const held = arr(s.held).filter((h) => h.action.use === 'splice');
  returnSplice(ctx);
  ctx.pending = ctx.pending.filter((p) => p.action.use !== 'splice');
  for (const p of left) {
    const u = unitOf(s, p.uid)!;
    if (standing(u)) declare(ctx, u, p.action, settleOn(s, u, p.action, c, false));
  }
  for (const h of held) {
    const u = unitOf(s, h.uid)!;
    const next = settleOn(s, u, h.action, c, false);
    if (next.use === 'guard') {
      s.held = arr(s.held).filter((x) => x !== h);
      if (!s.held.length) delete s.held;
      takeGuard(ctx, u, next, 'splice');
      continue;
    }
    const price = moveFor(c, u, next)?.cost ?? 0;
    if (price > 0) changeFocus(ctx, u, -price);
    u.mem.lastUse = next.use;
    h.action = next;
  }
}

const seat = (s: BattleState, uid: string): number => s.units.findIndex((u) => u.uid === uid);
const brings = (ctx: Ctx, p: Pending): number =>
  cashOps(moveFor(ctx.c, unitOf(ctx.s, p.uid)!, p.action)?.effects ?? []).length ? 1 : 0;

/** One speed step: the Splice, then heroes (set-ups before cash-ins), then Loose Ends. False when the fight is over. */
function step(ctx: Ctx, at: Speed, last: boolean, plans: readonly FoePlan[]): boolean {
  const due = (p: Pending): boolean => p.speed === at || last;
  if (at === 'swift' && ctx.pending.some((p) => p.action.use === 'splice')) {
    doSplice(ctx);
    if (checkOutcome(ctx)) return false;
  }
  for (;;) {
    const next = ctx.pending.filter(due).sort((x, y) => brings(ctx, x) - brings(ctx, y) || seat(ctx.s, x.uid) - seat(ctx.s, y.uid))[0];
    if (!next) break;
    ctx.pending = ctx.pending.filter((p) => p !== next);
    doHero(ctx, next);
    if (checkOutcome(ctx)) return false;
  }
  for (const plan of plans) {
    if (plan.move.speed !== at) continue;
    doFoe(ctx, plan);
    breakSplice(ctx);
    if (checkOutcome(ctx)) return false;
  }
  return true;
}

// ---- the end of a round ---------------------------------------------------------------------------------------

function roundEnd(ctx: Ctx): void {
  const { s, c } = ctx;
  // (a) half-undone Knots of a same-round pattern tie themselves again
  if (s.windUp && s.flags.includes('same-round')) {
    for (const k of s.knots) {
      if (k.src !== s.windUp.foe || !k.untied) continue;
      k.untied = false;
      ctx.events.push({ t: 'knot', id: k.id, op: 'retie' });
    }
  }
  // (b) statuses that do something, heroes first
  for (const u of [...heroes(s), ...s.units.filter((x) => x.side === 'foe')]) {
    for (const st of u.statuses.slice()) {
      const effects = arr(statusDef(c, st.id)?.roundEnd);
      if (!effects.length || !standing(u)) continue;
      ctx.events.push({ t: 'status', dst: u.uid, id: st.id, op: 'tick' });
      runPassive(ctx, u, st.id, effects, [u]);
      if (checkOutcome(ctx)) return;
    }
  }
  // (d) the shy ones wander off, unless they were cornered or are the last one here
  if (s.round >= RULES.wanderRound) {
    for (const f of foes(s)) {
      if (behaves(c, f, 'flees-unless-cornered') && !f.mem.cornered && foes(s).length > 1) removeFoe(ctx, f, 'away');
    }
  }
  // (e) to (g) clocks. A Focus gain is decided before a status that stops it runs out.
  tickFuses(ctx);
  const gaining = s.units.filter((u) => standing(u) && statusSum(c, u, 'focusGain') >= 0).map((u) => u.uid);
  for (const u of s.units) {
    if (gaining.includes(u.uid)) continue;
    for (const st of u.statuses) if (st.charges !== undefined && int(statusDef(c, st.id)?.mods?.focusGain) < 0) st.charges = Math.max(0, st.charges - 1);
    dropSpentStatuses(ctx, u);
  }
  countDown(ctx);
  if (s.weather !== undefined && s.weatherTurns !== undefined && s.weatherTurns < FOREVER) {
    s.weatherTurns -= 1;
    if (s.weatherTurns < 1) endWeather(ctx);
  }
  if (s.windUp && s.windUp.lands <= s.round) endWindUp(ctx);
  // (h) long fights lean the pair's way
  if (pastSoftCap(s)) {
    for (const f of foes(s)) {
      const amount = Math.floor((f.maxHp + RULES.fatiguePct - 1) / RULES.fatiguePct);
      f.hp = Math.max(0, f.hp - amount);
      ctx.events.push({ t: 'hit', src: 'field', dst: f.uid, amount });
      if (f.hp === 0) removeFoe(ctx, f, 'settle');
    }
  }
  if (checkOutcome(ctx)) return;
  // (j) a Snarl that has come far enough undone changes its tune
  const snarl = snarlOf(s);
  if (standing(snarl)) {
    const phases = arr(snarlDefOf(c, snarl)?.phases);
    const left = Math.floor((snarl.hp * 100) / snarl.maxHp);
    let at = int(s.phase);
    while (at + 1 < phases.length && phases[at + 1]!.belowPct > left) at++;
    if (at !== int(s.phase)) {
      s.phase = at;
      const phase = phaseOf(ctx)!;
      if (phase.sayLineId !== undefined) ctx.events.push({ t: 'say', uid: snarl.uid, lineId: phase.sayLineId });
      if (phase.knots.onEnter && !s.windUp) s.nextWindAt = s.round + 1;
    }
  }
  // (k) to (m) the next round begins
  s.round += 1;
  for (const u of s.units) {
    const lost = ctx.lost[u.uid];
    if (lost && standing(u)) u.mem.lost = lost;
    else delete u.mem.lost;
    if (ctx.guarded.includes(u.uid) && standing(u)) u.mem.rested = true;
    else delete u.mem.rested;
    if (gaining.includes(u.uid) && standing(u)) u.focus = Math.min(FOCUS_MAX, u.focus + RULES.focusPerRound);
  }
  showWindUp(ctx);
}

// ---- public ---------------------------------------------------------------------------------------------------

/** Plays one round: the same inputs always give the same state and the same events. Never throws, never touches its inputs. */
export function resolveRound(
  s: BattleState, plans: Record<string, Action>, c: ContentIndex, seedKey: string,
): { state: BattleState; events: BattleEvent[] } {
  if (s.outcome) return { state: s, events: [] };
  const ctx = makeCtx(s, c, seedKey);
  const st = ctx.s;
  ctx.events.push({ t: 'round', n: st.round });
  if (st.round === st.softCap + 1) ctx.events.push({ t: 'say', uid: 'fray', lineId: LONG_FIGHT_LINE });
  const foePlans = planFoes(ctx);
  declareAll(ctx, clone(plans ?? {}));

  // Whatever was put off last round happens first, on top of this round's own action.
  const held = arr(st.held);
  delete st.held;
  for (const h of held) {
    const u = unitOf(st, h.uid);
    const move = u && moveFor(c, u, h.action);
    if (!u || !standing(u) || !move) continue;
    doHero(ctx, { uid: h.uid, action: h.action, speed: move.speed, cost: move.cost }, { held: true });
    if (checkOutcome(ctx)) {
      returnSplice(ctx); // it was over before the two of them got to it
      return { state: st, events: ctx.events };
    }
  }
  const order = isReversed(st) ? SPEEDS.slice().sort((x, y) => speedIndex(y) - speedIndex(x)) : SPEEDS;
  for (const at of order) {
    if (!step(ctx, at, at === order[order.length - 1], foePlans)) return { state: st, events: ctx.events };
  }
  roundEnd(ctx);
  return { state: st, events: ctx.events };
}

/** Up to three sealed rounds in a row: exactly a loop over `resolveRound`. */
export function resolveVolley(
  s: BattleState, plans: Record<string, Action[]>, c: ContentIndex, seedKey: string,
): { state: BattleState; events: BattleEvent[]; rounds: number; stop: 'planned-out' | 'outcome' } {
  const uids = heroes(s).map((h) => h.uid);
  const k = clamp(Math.min(...uids.map((uid) => arr(plans?.[uid]).length)), 1, 3);
  let state = s;
  const events: BattleEvent[] = [];
  let rounds = 0;
  while (rounds < k && !state.outcome) {
    const now: Record<string, Action> = {};
    for (const uid of uids) {
      const a = arr(plans?.[uid])[rounds];
      if (a) now[uid] = a;
    }
    const out = resolveRound(state, now, c, seedKey);
    state = out.state;
    events.push(...out.events);
    rounds++;
  }
  return { state, events, rounds, stop: state.outcome ? 'outcome' : 'planned-out' };
}

export function withdraw(s: BattleState): { state: BattleState; events: BattleEvent[] } {
  if (s.outcome) return { state: s, events: [] };
  return { state: { ...clone(s), outcome: 'withdrew' }, events: [{ t: 'end', outcome: 'withdrew' }] };
}

/** Eight hex digits that two phones can compare. */
export const stateHash = (s: BattleState): string => hashOf(s);

