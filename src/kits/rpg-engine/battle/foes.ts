import type {
  Action, BattleState, ContentIndex, Effect, FoeIntent, Id, Knot, KnotPattern, KnotSlot, MarkId, MoveDef, Order, Speed, TargetRule, Unit,
} from '../types';
import { FOCUS_MAX, FOREVER, RULES, SIGNATURE_MOVES, TUNING } from '../constants';
import { arr, clamp, int, pct } from '../util';
import {
  addStatus, changeFocus, dropSpentStatuses, endStatus, endWindUp, leavable, newAct, runAct, setWeather, weatherBlocked,
} from './effects';
import { flatEffects, hasOp, hitPower } from './legal';
import { evalRules, foeTarget } from './orders';
import {
  behaves, dropFlag, foes, hasStatus, heroes, leastTangled, looseEndOf, makeCtx, seatOf, setFlag, snarlDefOf, snarlOf, standing, statusDef,
  statusSum, unitOf, weatherRules, withSpecial, type Ctx,
} from './state';

// ---- moves ----------------------------------------------------------------------------------------------------

const BASIC: MoveDef = { id: 'basic', name: 'Bother', speed: 'steady', target: 'hero', effects: [{ op: 'hit', power: 100 }], card: 'Bothers one of you.' };
const GUARD: MoveDef = { id: 'guard', name: 'Curl Up', speed: 'swift', target: 'self', effects: [], card: 'Keeps its head down.' };
const LOUD: MoveDef = { id: 'commotion', name: 'Commotion', speed: 'slow', target: 'heroes', effects: [{ op: 'hit', power: 150 }], card: 'Loud, but harmless.' };

export const moveDef = (c: ContentIndex, id: Id): MoveDef | undefined =>
  c.get<MoveDef>('move', id) ?? (id === 'basic' ? BASIC : id === 'guard' ? GUARD : undefined);

/**
 * What one Loose End is going to do this round, settled in full before anybody acts. Driven moves (a mimic, a same-again) are looked
 * up here and not when they are carried out: what the heroes do in the meantime counts from the next round on.
 */
export interface FoePlan {
  uid: string; use: Id; move: MoveDef; targets: string[]; ruleIndex: number | null; cost: number; kind: 'move' | 'payload' | 'lost';
  effects: readonly Effect[];
  /** Percent added to its hits. */
  plus: number;
}

const heldBy = (ctx: Ctx, u: Unit): Unit | undefined =>
  heroes(ctx.s).find((h) => standing(h) && h.statuses.some((st) => st.by === u.uid && statusDef(ctx.c, st.id)?.special === 'cannot-target-source'));
const isHeld = (c: ContentIndex, h: Unit): boolean => withSpecial(c, h, 'cannot-target-source') !== undefined;
const latches = (c: ContentIndex, m: MoveDef): boolean =>
  flatEffects(m.effects).some((e) => e.op === 'status' && statusDef(c, e.id)?.special === 'cannot-target-source');

function targetsOf(ctx: Ctx, u: Unit, move: MoveDef, rule: TargetRule): string[] | undefined {
  if (ctx.ties) ctx.ties = []; // only the last choice made counts
  switch (move.target) {
    case 'heroes':
      return heroes(ctx.s).filter(standing).map((h) => h.uid);
    case 'self':
      return [u.uid];
    case 'kin':
      return [(leastTangled(foes(ctx.s).filter((f) => f !== u)) ?? u).uid];
    default: {
      const t = move.id === 'mv-squeeze' ? heldBy(ctx, u) : foeTarget(ctx, u, rule);
      return t && [t.uid];
    }
  }
}

/** The move of a rule if this Loose End can use it now; undefined skips the rule. */
export function foeMoveOption(ctx: Ctx, u: Unit, rule: Order): { action: Action; cost: number } | undefined {
  const { s, c } = ctx;
  const move = moveDef(c, rule.use);
  if (!move) return undefined;
  const cost = clamp(Math.max(int(move.cost), rule.when.k === 'focusAtLeast' ? int(rule.when.n) : 0), 0, FOCUS_MAX);
  if (cost > u.focus) return undefined;
  if (move.drivenBy === 'weather') {
    const id = looseEndOf(c, u)?.params?.weatherId;
    if (id === undefined || !c.has('weather', id) || s.weather === id || weatherBlocked(ctx)) return undefined;
  }
  const targets = targetsOf(ctx, u, move, rule.target);
  if (!targets?.length) return undefined;
  if (latches(c, move) && (heldBy(ctx, u) || targets.some((t) => isHeld(c, unitOf(s, t)!)))) return undefined;
  return { action: { use: rule.use, targets }, cost };
}

function signatureOf(ctx: Ctx, u: Unit, ai: readonly Order[]): { action: Action; cost: number } | undefined {
  const { s, c } = ctx;
  const moves = arr(looseEndOf(c, u)?.behaviors).flatMap((b) => SIGNATURE_MOVES[b] ?? []);
  if (!moves.length || ai.some((r) => moves.includes(r.use))) return undefined;
  const index = s.units.filter((x) => x.kind === 'looseEnd').findIndex((x) => x.uid === u.uid);
  const at = s.round - 2 - index;
  if (at < 0 || at % 3 !== 0) return undefined;
  for (const use of moves) {
    const target: TargetRule = use === 'mv-put-it-off' ? 'mostFocus' : 'mostTangled';
    const found = c.has('move', use) ? foeMoveOption(ctx, u, { when: { k: 'always' }, use, target }) : undefined;
    if (found) return found;
  }
  return undefined;
}

export const phaseOf = (ctx: Pick<Ctx, 's' | 'c'>): { ai: Order[]; knots: KnotPattern; sayLineId?: Id } | undefined =>
  arr(snarlDefOf(ctx.c, snarlOf(ctx.s))?.phases)[int(ctx.s.phase)];

/** What a move turns into for this Loose End: its effects, the extra percent it brings, and whom it goes for instead. */
function effectsOf(ctx: Ctx, u: Unit, move: MoveDef): { effects: readonly Effect[]; plus: number; targets?: string[] } {
  const { s, c } = ctx;
  if (move.drivenBy === 'mimic') {
    const by = unitOf(s, u.mem.echoBy);
    if (!by) return { effects: BASIC.effects, plus: 0 };
    const power = clamp(pct(int(u.mem.echoPower), RULES.mimicPct), 40, 150);
    // Whoever touched it last may have sat down since: then the other hero hears it.
    const to = standing(by) ? by : heroes(s).find(standing) ?? by;
    return { effects: [{ op: 'hit', power }], plus: 0, targets: [to.uid] };
  }
  if (move.drivenBy === 'adapts') {
    const last = u.mem.lastUse === undefined ? undefined : moveDef(c, u.mem.lastUse);
    return last && !last.drivenBy ? { effects: last.effects, plus: RULES.sameAgainPct } : { effects: BASIC.effects, plus: 0 };
  }
  if (move.drivenBy === 'weather' || move.drivenBy === 'fuse') return { effects: [], plus: 0 };
  return { effects: arr(move.effects), plus: 0 };
}

export function planFoe(ctx: Ctx, u: Unit): FoePlan {
  const { s, c } = ctx;
  const plan = (use: Id, move: MoveDef, targets: string[], o?: Partial<FoePlan>): FoePlan => ({
    uid: u.uid, use, move, targets, ruleIndex: null, cost: 0, kind: 'move', ...effectsOf(ctx, u, move), ...o,
  });
  const both = heroes(s).filter(standing).map((h) => h.uid);
  if (hasStatus(u, 'staggered')) return plan('staggered', { ...GUARD, id: 'staggered', name: 'Off Balance', speed: 'steady' }, [], { kind: 'lost' });
  if (s.windUp?.foe === u.uid && s.windUp.lands <= s.round) {
    const move = moveDef(c, s.windUp.effectId) ?? LOUD;
    return plan(s.windUp.effectId, { ...move, speed: 'slow' }, targetsOf(ctx, u, move, 'mostTangled') ?? both, { kind: 'payload' });
  }
  const def = looseEndOf(c, u);
  if (behaves(c, u, 'fuse') && u.mem.fuse === 1) {
    const use = def?.params?.fuseMoveId ?? 'mv-commotion';
    const move = moveDef(c, use) ?? { ...LOUD, id: use };
    return plan(use, move, targetsOf(ctx, u, move, 'mostTangled') ?? both);
  }
  const ai = arr(def?.ai ?? phaseOf(ctx)?.ai);
  const signature = signatureOf(ctx, u, ai);
  if (signature) return plan(signature.action.use, moveDef(c, signature.action.use)!, signature.action.targets, { cost: signature.cost });
  const found = evalRules(ctx, u, ai);
  if (found) {
    return plan(found.action.use, moveDef(c, found.action.use)!, found.action.targets, { cost: found.cost ?? 0, ruleIndex: found.ruleIndex });
  }
  return plan('basic', BASIC, targetsOf(ctx, u, BASIC, 'mostTangled') ?? []);
}

export const planFoes = (ctx: Ctx): FoePlan[] => foes(ctx.s).map((u) => planFoe(ctx, u));

// ---- carrying a move out --------------------------------------------------------------------------------------

export function doFoe(ctx: Ctx, plan: FoePlan): void {
  const { s } = ctx;
  const u = unitOf(s, plan.uid);
  if (!standing(u) || ctx.acted.includes(u.uid)) return;
  ctx.acted.push(u.uid);
  if (hasStatus(u, 'staggered')) {
    if (s.windUp?.foe === u.uid && s.windUp.lands <= s.round) endWindUp(ctx);
    return endStatus(ctx, u, 'staggered');
  }
  if (plan.kind === 'lost') return;
  if (plan.kind === 'payload' && (s.windUp?.lands ?? 0) > s.round) {
    // Somebody bought a round: the wind-up lands later, and until then the Snarl acts as it usually would.
    const now = planFoe(ctx, u);
    return carryOut(ctx, u, { ...now, move: { ...now.move, speed: 'slow' } });
  }
  carryOut(ctx, u, plan);
}

function carryOut(ctx: Ctx, u: Unit, plan: FoePlan): void {
  const { s, c } = ctx;
  const { move } = plan;
  ctx.events.push({ t: 'act', uid: u.uid, use: plan.use, speed: move.speed, ...(plan.ruleIndex !== null && { byRule: plan.ruleIndex }) });
  if (plan.cost > 0) changeFocus(ctx, u, -plan.cost);
  if (plan.kind === 'payload') endWindUp(ctx);
  const { effects, plus } = plan;
  if (move.drivenBy !== 'adapts') u.mem.lastUse = plan.use;
  if (move.drivenBy === 'weather') {
    const id = looseEndOf(c, u)?.params?.weatherId;
    return id === undefined ? undefined : setWeather(ctx, id, FOREVER, { behavior: true });
  }
  if (move.id === 'guard' && plan.use === 'guard') {
    addStatus(ctx, u, 'guarded', 1, u.uid, true);
    return changeFocus(ctx, u, RULES.guardFocus);
  }

  let aim = plan.targets.map((id) => unitOf(s, id)).filter((x): x is Unit => x !== undefined);
  let redirected = false;
  if (move.target === 'hero' && aim[0]?.side === 'hero') {
    // Somebody who has sat down since is left alone: the other hero gets the attention.
    let t = standing(aim[0]) ? aim[0] : heroes(s).find(standing);
    if (!t) return;
    const step = heroes(s).filter((h) => standing(h) && hasStatus(h, 'covering'));
    if (!ctx.plain && step.length === 1 && step[0] !== t) {
      t = step[0]!;
      redirected = true;
    }
    aim = [t];
  }
  if (!ctx.plain && plan.kind !== 'payload' && hasOp(effects, 'hit')) {
    // One hero's decoy takes the whole move, or that hero's half of a move on both.
    const fooled = aim.filter((h) => h.side === 'hero' && standing(h) && hasStatus(h, 'decoy')).slice(0, move.target === 'hero' ? 1 : 2);
    for (const h of fooled) {
      ctx.events.push({ t: 'hit', src: u.uid, dst: h.uid, amount: 0, ...(redirected && { redirected }), note: 'decoyed' });
      endStatus(ctx, h, 'decoy');
    }
    aim = aim.filter((h) => !fooled.includes(h));
  }
  if (!aim.length) return;
  runAct(ctx, newAct(u, plan.use, move.speed, aim, { redirected, plus }), effects);
  dropSpentStatuses(ctx, u);
}

// ---- telegraphs -----------------------------------------------------------------------------------------------

/** What a move is worth against each target before Guard and cover, at both ends of the variance. */
function worth(ctx: Ctx, plan: FoePlan): [number, number] | undefined {
  const totals = [90, 110].map((variance) => {
    const x = makeCtx(ctx.s, ctx.c, ctx.seedKey, { variance, plain: true });
    for (const h of heroes(x.s)) {
      h.cover = 0;
      h.hp = h.maxHp = 1_000_000;
    }
    doFoe(x, plan);
    const per: Record<string, number> = {};
    for (const e of x.events) if (e.t === 'hit' && e.src === plan.uid) per[e.dst] = (per[e.dst] ?? 0) + e.amount;
    return Object.values(per);
  });
  return totals[0]!.length ? [Math.min(...totals[0]!), Math.max(...totals[1]!)] : undefined;
}

function tellOf(plan: FoePlan): FoeIntent['tell'] {
  if (plan.kind === 'payload') return 'windup';
  if (plan.kind === 'lost') return 'none';
  const { effects, plus } = plan;
  const power = pct(hitPower(effects), 100 + plus);
  if (power >= (plan.move.target === 'heroes' ? 100 : 130)) return 'heavy';
  if (power > 0 && !plan.move.drivenBy) return 'light';
  if (plan.move.drivenBy || hasOp(effects, 'status', 'delay')) return 'trick';
  return 'support';
}

export function intentsOf(ctx: Ctx, plans: readonly FoePlan[], firm: boolean): FoeIntent[] {
  return plans.map((p) => {
    const amount = p.kind === 'lost' ? undefined : worth(ctx, p);
    return {
      uid: p.uid, use: p.use, name: p.move.name, speed: p.move.speed as Speed, targets: p.targets.slice(), tell: tellOf(p),
      ...(amount && { amount }), firm: firm || (p.kind === 'payload' && !ctx.s.flags.includes('likely-wind-up')), ruleIndex: p.ruleIndex,
    };
  });
}

/** Moves the clocks on by one round in which nobody does anything: Focus, fuses, wind-ups, durations. */
function idle(ctx: Ctx, plans: readonly FoePlan[]): void {
  const { s, c } = ctx;
  for (const p of plans) {
    const u = unitOf(s, p.uid)!;
    if (p.kind === 'lost') endStatus(ctx, u, 'staggered');
    else if (p.move.drivenBy !== 'adapts') u.mem.lastUse = p.use;
    u.focus = clamp(u.focus - p.cost, 0, FOCUS_MAX);
    if (p.kind === 'payload') endWindUp(ctx);
  }
  const rested = s.units.filter((u) => standing(u) && statusSum(c, u, 'focusGain') >= 0);
  tickFuses(ctx);
  countDown(ctx);
  s.round += 1;
  ctx.rolls = {};
  ctx.acted = [];
  for (const u of s.units) delete u.mem.lost;
  for (const u of rested) u.focus = Math.min(FOCUS_MAX, u.focus + RULES.focusPerRound);
  if (showWindUp(ctx)) setFlag(s, 'likely-wind-up');
}

/** What every standing Loose End is about to do. Row 0 is what will happen; later rows are what looks likely. */
export function foeIntents(s: BattleState, c: ContentIndex, seedKey: string, rounds: 1 | 2 | 3): FoeIntent[][] {
  const ctx = makeCtx(s, c, seedKey);
  const out: FoeIntent[][] = [];
  for (let r = 0; r < clamp(int(rounds, 1), 1, 3); r++) {
    const plans = s.outcome ? [] : planFoes(ctx);
    out.push(intentsOf(ctx, plans, r === 0));
    if (r + 1 < rounds && !s.outcome) idle(ctx, plans);
  }
  return out;
}

// ---- clocks shared by the real round end and the look ahead ---------------------------------------------------

export function tickFuses(ctx: Ctx): void {
  for (const u of foes(ctx.s)) {
    if (!behaves(ctx.c, u, 'fuse')) continue;
    const knot = ctx.s.knots.find((k) => k.src === u.uid);
    const now = int(u.mem.fuse, RULES.fuse);
    if (knot?.untied) {
      knot.untied = false;
      u.mem.fuse = RULES.fuse;
      ctx.events.push({ t: 'knot', id: knot.id, op: 'retie' });
    } else u.mem.fuse = now <= 1 ? RULES.fuse : now - 1;
  }
}

/** Marks, statuses and cover lose a round; whatever runs out says so. */
export function countDown(ctx: Ctx): void {
  const { s } = ctx;
  const rules = weatherRules(ctx);
  const rain = rules.filter((r): r is Extract<(typeof rules)[number], { k: 'roundEndMark' }> => r.k === 'roundEndMark');
  for (const u of s.units) {
    if (!standing(u)) continue;
    const kept: Unit['marks'] = [];
    for (const m of u.marks) {
      const still = m.turns >= FOREVER || rules.some((r) => r.k === 'markNoFade' && r.mark === m.id);
      const turns = still ? m.turns : m.turns - 1;
      if (turns >= 1) kept.push({ ...m, turns });
      else if (!rain.some((r) => r.mark === m.id)) ctx.events.push({ t: 'mark', dst: u.uid, id: m.id, op: 'fade' });
    }
    u.marks = kept;
    // Marks the weather leaves at the end of a round belong to the next one, so they are not counted down here.
    if (u.side === 'foe') {
      for (const r of rain) {
        const old = u.marks.find((m) => m.id === r.mark);
        const turns = clamp(int(r.turns, 1), 1, FOREVER);
        if (old) old.turns = Math.max(old.turns, turns);
        else {
          u.marks.push({ id: r.mark, turns, by: 'field' });
          ctx.events.push({ t: 'mark', dst: u.uid, id: r.mark, op: 'add' });
        }
      }
    }
    for (const st of u.statuses.slice()) {
      if (st.turns >= FOREVER) continue;
      st.turns -= 1;
      if (st.turns >= 1) continue;
      // The Guard stance is told by its own `act`; it needs no line when it is over.
      if (st.id === 'guarded') u.statuses = u.statuses.filter((x) => x !== st);
      else endStatus(ctx, u, st.id);
    }
    if (u.cover > 0 && u.coverTurns !== undefined && u.coverTurns < FOREVER) {
      u.coverTurns -= 1;
      if (u.coverTurns < 1) {
        u.cover = 0;
        delete u.coverTurns;
        ctx.events.push({ t: 'cover', src: u.uid, dst: u.uid, amount: 0 });
      }
    }
  }
}

// ---- wind-ups and Knots ---------------------------------------------------------------------------------------

const COUNTED: Record<number, ('a' | 'b' | 'either')[]> = { 1: ['either'], 2: ['a', 'b'], 3: ['a', 'b', 'either'], 4: ['a', 'b', 'a', 'b'] };

/** The Knots of a pattern, shaped so that the pair in front of it can undo every one of them. */
export function makeKnots(ctx: Ctx, pattern: KnotPattern, src: string): Knot[] {
  const { s } = ctx;
  const slots: KnotSlot[] = pattern.knots ? arr(pattern.knots).map((k) => ({ ...k })) : arr(COUNTED[int(pattern.count)]).map((by) => ({ by }));
  if (TUNING[s.tuning]?.extraKnots && slots.length > 0 && slots.length < 5) slots.push({ by: 'either' });
  const pair = heroes(s).map((u) => ({
    seat: seatOf(s, u.uid),
    marks: leavable(ctx, u),
    up: standing(u),
    unties: arr(u.skillIds).some((id) => hasOp(arr(ctx.c.get<{ effects: Effect[] }>('skill', id)?.effects), 'untie')),
  }));
  const able = pair.filter((h) => h.marks.length > 0 || h.unties);
  const out: Knot[] = [];
  for (const slot of slots) {
    let by = slot.by ?? 'either';
    let owners = able.filter((h) => h.up && (by === 'either' || h.seat === by));
    if (!owners.length) {
      // Nobody it could be for is up and able: anybody who is up, or else whoever could once they are Rallied.
      by = 'either';
      owners = able.some((h) => h.up) ? able.filter((h) => h.up) : able;
    }
    if (!owners.length) continue;
    let need: MarkId | 'any' = slot.need ?? 'any';
    if (slot.pick !== undefined) {
      const marks = owners.find((h) => h.marks.length > 0)?.marks ?? [];
      need = marks[slot.pick] ?? marks[0] ?? 'any';
    } else if (need !== 'any' && !owners.some((h) => h.marks.includes(need as MarkId))) need = 'any';
    out.push({ id: `${src}r${s.round}k${out.length}`, need, by, untied: false, src });
  }
  return out;
}

/** Shows a wind-up that is due at the start of this round. */
export function showWindUp(ctx: Ctx): boolean {
  const { s } = ctx;
  const u = snarlOf(s);
  const pattern = phaseOf(ctx)?.knots;
  if (!standing(u) || !pattern || s.windUp || s.outcome || s.round < int(s.nextWindAt, 2)) return false;
  const lands = s.round + Math.max(1, int(pattern.rounds, 1)) - 1;
  s.windUp = { foe: u.uid, lands, effectId: pattern.effectId };
  s.nextWindAt = Math.max(s.round + Math.max(1, int(pattern.every, 1)), lands + 1);
  const knots = makeKnots(ctx, pattern, u.uid);
  s.knots.push(...knots);
  if (pattern.sameRound) setFlag(s, 'same-round');
  else dropFlag(s, 'same-round');
  for (const k of knots) ctx.events.push({ t: 'knot', id: k.id, op: 'show' });
  return true;
}
