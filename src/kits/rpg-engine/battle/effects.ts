import type { Effect, Id, Knot, MarkId, Speed, To, Unit } from '../types';
import { FOCUS_MAX, FOREVER, MARKS, RULES, TETHER_MAX } from '../constants';
import { arr, clamp, int, pct } from '../util';
import { cashOps, restUpPct } from './legal';
import { evalCond } from './orders';
import {
  behaves, dropFlag, flagValue, foes, hasStatus, heroes, modsOf, mostTangled, partnerOf, pastSoftCap, roll, seatOf, setFlag,
  snarlDefOf, snarlOf, spend, spent, standing, statusDef, statusSum, unitOf, weatherRules, withSpecial, type Ctx,
} from './state';

/** One action being carried out. Status ticks and passive riders run through the same executor with `passive` set. */
export interface Act {
  src: Unit;
  use: Id;
  speed: Speed;
  targets: Unit[];
  /** Not an action of its own: no cash bonus, no first-hit bonus, no memory. */
  passive?: true;
  /** Fray's actions and Banked Assists neither teach an `adapts` Loose End nor are resisted by it. */
  unlearned?: boolean;
  redirected?: boolean;
  /** Percent added to every hit of this action. */
  plus: number;
  opened?: boolean;
  cashed: Record<string, { mark: MarkId; bonus: number }>;
  mirrorTried?: boolean;
  tethered?: boolean;
  thenRan?: boolean;
  riders: { effects: readonly Effect[]; targets: Unit[] }[];
  power: Record<string, number>;
}

export const newAct = (src: Unit, use: Id, speed: Speed, targets: Unit[], o?: Partial<Act>): Act => ({
  src, use, speed, targets, plus: 0, cashed: {}, riders: [], power: {}, ...o,
});

// ---- small state changes, each with its event ------------------------------------------------------------------

export function changeFocus(ctx: Ctx, u: Unit, amount: number): void {
  if (!standing(u)) return;
  const now = clamp(u.focus + int(amount), 0, FOCUS_MAX);
  if (now === u.focus) return;
  ctx.events.push({ t: 'focus', uid: u.uid, delta: now - u.focus });
  u.focus = now;
}

export function changeTether(ctx: Ctx, amount: number, why: 'cash' | 'untie' | 'skill' | 'spent'): void {
  const now = clamp(ctx.s.tether + int(amount), 0, TETHER_MAX);
  if (now === ctx.s.tether) return;
  ctx.events.push({ t: 'tether', delta: now - ctx.s.tether, why });
  ctx.s.tether = now;
}

export function addStatus(ctx: Ctx, u: Unit, id: Id, turns: number, by: string, quiet?: true): void {
  const def = statusDef(ctx.c, id);
  if (!def || !standing(u)) return;
  const old = u.statuses.find((st) => st.id === id);
  const st = old ?? { id, turns: 0, stacks: 1, by };
  st.turns = clamp(int(turns, 1), 1, FOREVER);
  st.by = by;
  if (def.charges !== undefined) st.charges = def.charges;
  if (!old) u.statuses.push(st);
  if (!quiet) ctx.events.push({ t: 'status', dst: u.uid, id, op: 'add' });
}

export function endStatus(ctx: Ctx, u: Unit, id: Id): void {
  if (!hasStatus(u, id)) return;
  u.statuses = u.statuses.filter((st) => st.id !== id);
  ctx.events.push({ t: 'status', dst: u.uid, id, op: 'end' });
}

function useCharge(ctx: Ctx, u: Unit, st: Unit['statuses'][number]): void {
  st.charges = Math.max(0, int(st.charges, 1) - 1);
  if (st.charges === 0) endStatus(ctx, u, st.id);
}

/** Ends statuses whose charges ran out while an action was being declared. */
export function dropSpentStatuses(ctx: Ctx, u: Unit): void {
  for (const st of u.statuses.slice()) if (st.charges === 0) endStatus(ctx, u, st.id);
}

export function giveCover(ctx: Ctx, src: string, dst: Unit, amount: number, turns: number): void {
  if (!standing(dst) || amount < 1 || amount < dst.cover) return;
  dst.cover = amount;
  dst.coverTurns = clamp(int(turns, 1), 1, FOREVER);
  ctx.events.push({ t: 'cover', src, dst: dst.uid, amount });
}

// ---- weather --------------------------------------------------------------------------------------------------

const BASE = 'weather-base:';
const BY_BEHAVIOR = 'weather-by-behavior';

export const weatherBlocked = (ctx: Ctx): boolean => heroes(ctx.s).some((h) => modsOf(h, 'noWeather').length > 0);

export function setWeather(ctx: Ctx, id: Id, turns: number, o?: { behavior?: boolean; base?: boolean }): void {
  const { s } = ctx;
  if (!ctx.c.has('weather', id) || weatherBlocked(ctx)) return;
  if (s.weather !== undefined && s.weather !== id) ctx.events.push({ t: 'status', dst: 'field', id: s.weather, op: 'end' });
  s.weather = id;
  s.weatherTurns = clamp(int(turns, 1), 1, FOREVER);
  if (o?.base) setFlag(s, BASE + id);
  if (o?.behavior) setFlag(s, BY_BEHAVIOR);
  else dropFlag(s, BY_BEHAVIOR);
  ctx.events.push({ t: 'status', dst: 'field', id, op: 'add' });
}

/** Clears the sky. A condition's own weather comes back after a passing one. */
export function endWeather(ctx: Ctx): void {
  const { s } = ctx;
  if (s.weather === undefined) return;
  const base = flagValue(s, BASE);
  const was = s.weather;
  const passing = base !== undefined && (base !== was || s.flags.includes(BY_BEHAVIOR));
  ctx.events.push({ t: 'status', dst: 'field', id: was, op: 'end' });
  delete s.weather;
  delete s.weatherTurns;
  dropFlag(s, BY_BEHAVIOR);
  if (passing) setWeather(ctx, base, FOREVER, { base: true });
  else dropFlag(s, BASE);
}

// ---- settling and sitting down --------------------------------------------------------------------------------

function clearUnit(u: Unit): void {
  u.marks = [];
  u.statuses = [];
  u.cover = 0;
  delete u.coverTurns;
}

function dropKnotsOf(ctx: Ctx, uid: string): void {
  const { s } = ctx;
  s.knots = s.knots.filter((k) => k.src !== uid);
  if (s.windUp?.foe === uid) {
    delete s.windUp;
    dropFlag(s, 'same-round');
  }
}

export const endWindUp = (ctx: Ctx): void => {
  if (ctx.s.windUp) dropKnotsOf(ctx, ctx.s.windUp.foe);
};

/** A Loose End leaves the scene, settled or wandered off. */
export function removeFoe(ctx: Ctx, u: Unit, how: 'settle' | 'away'): void {
  if (!standing(u)) return;
  if (how === 'settle') {
    u.settled = true;
    u.hp = 0;
  } else u.away = true;
  clearUnit(u);
  ctx.events.push({ t: how, uid: u.uid });
  dropKnotsOf(ctx, u.uid);
  for (const h of heroes(ctx.s)) {
    for (const st of h.statuses.slice()) {
      if (st.by === u.uid && statusDef(ctx.c, st.id)?.special === 'cannot-target-source') endStatus(ctx, h, st.id);
    }
  }
  if (u.kind === 'snarl') for (const f of foes(ctx.s)) removeFoe(ctx, f, 'settle');
  if (ctx.s.flags.includes(BY_BEHAVIOR) && behaves(ctx.c, u, 'weather') && !foes(ctx.s).some((f) => behaves(ctx.c, f, 'weather'))) endWeather(ctx);
}

/** At 0 Poise a hero sits down: no Focus, no cover, no statuses, and whatever was planned is dropped. */
function frazzle(ctx: Ctx, u: Unit): void {
  const { s } = ctx;
  u.frazzled = true;
  u.hp = 0;
  u.focus = 0;
  clearUnit(u);
  ctx.events.push({ t: 'frazzle', uid: u.uid });
  ctx.pending = ctx.pending.filter((p) => p.uid !== u.uid);
  if (s.held) {
    s.held = s.held.filter((h) => h.uid !== u.uid);
    if (!s.held.length) delete s.held;
  }
  // Their Knots pass to whoever is still standing, in a form that hero can undo.
  const other = partnerOf(s, u.uid);
  for (const k of s.knots) {
    if (k.untied || k.by !== seatOf(s, u.uid)) continue;
    k.by = 'either';
    if (k.need !== 'any' && standing(other) && !leavable(ctx, other).includes(k.need)) k.need = 'any';
  }
}

/** Marks a hero's equipped skills can leave, cheapest skill first, then loadout order. */
export function leavable(ctx: Pick<Ctx, 'c'>, u: Unit): MarkId[] {
  const skills = arr(u.skillIds).flatMap((id, i) => {
    const d = ctx.c.get<{ cost: number; target: 'foe'; effects: Effect[] }>('skill', id);
    return d ? [{ d, i }] : [];
  });
  skills.sort((x, y) => x.d.cost - y.d.cost || x.i - y.i);
  const out: MarkId[] = [];
  for (const { d } of skills) {
    if (d.target !== 'foe' && (d.target as string) !== 'allFoes') continue;
    const visit = (effects: readonly Effect[] | undefined): void => {
      for (const e of arr(effects)) {
        if (e.op === 'mark' && MARKS.includes(e.mark) && !out.includes(e.mark)) out.push(e.mark);
        if (e.op === 'cash' || e.op === 'if') visit(e.then);
        if (e.op === 'if') visit(e.else);
      }
    };
    visit(d.effects);
  }
  return out;
}

export function standUp(ctx: Ctx, u: Unit, base: number): void {
  if (!u.frazzled) return;
  let to = base;
  for (const { mod } of modsOf(u, 'rallyPct')) to = Math.max(to, mod.pct >= 31 ? mod.pct : base + mod.pct);
  delete u.frazzled;
  u.hp = clamp(pct(u.maxHp, Math.min(60, to)), 1, u.maxHp);
  u.focus = 0;
  ctx.events.push({ t: 'rally', uid: u.uid });
  ctx.events.push({ t: 'steady', src: partnerOf(ctx.s, u.uid)?.uid ?? u.uid, dst: u.uid, amount: u.hp });
}

/** Ends the fight when it is over. Settled wins when both would be true. */
export function checkOutcome(ctx: Ctx): boolean {
  const { s } = ctx;
  if (s.outcome) return true;
  const snarl = snarlOf(s);
  if (snarl ? !standing(snarl) : !foes(s).length) s.outcome = 'settled';
  else if (heroes(s).every((h) => !standing(h))) s.outcome = 'regroup';
  if (s.outcome) ctx.events.push({ t: 'end', outcome: s.outcome });
  return s.outcome !== undefined;
}

// ---- hits -----------------------------------------------------------------------------------------------------

/** Bonuses that belong to an action rather than a hit; the once-only ones are used up here. */
function openHits(ctx: Ctx, act: Act): void {
  if (act.opened || act.passive) return;
  act.opened = true;
  const u = act.src;
  if (u.side !== 'hero') return;
  act.plus += restUpPct(ctx.s, u);
  if (spent(u, 'patient')) {
    for (const { mod } of modsOf(u, 'afterGuardHitPct')) act.plus += int(mod.pct);
    spend(u, 'patient', 0);
  }
  if (modsOf(u, 'firstHitPct').length && !spent(u, 'first')) {
    for (const { mod } of modsOf(u, 'firstHitPct')) act.plus += int(mod.pct);
    spend(u, 'first', 1);
  }
}

function strike(ctx: Ctx, act: Act, dst: Unit, power: number): void {
  const { s, c } = ctx;
  const src = act.src;
  if (!standing(dst) || dst.side === src.side) return;
  openHits(ctx, act);
  const cash = act.cashed[dst.uid];
  const tags = { ...(cash && { cashed: cash.mark }), ...(act.redirected && { redirected: true }) };
  const dodge = ctx.plain ? undefined : withSpecial(c, dst, 'avoid-next-hit');
  if (dodge) {
    ctx.events.push({ t: 'hit', src: src.uid, dst: dst.uid, amount: 0, ...tags, note: 'slipped' });
    useCharge(ctx, dst, dodge);
    return;
  }

  const effPower = pct(src.power, Math.max(10, 100 + statusSum(c, src, 'powerPct')));
  const effWard = pct(dst.ward, Math.max(10, 100 + statusSum(c, dst, 'wardPct')));
  const raw = pct(int(power), effPower);
  const mitigated = Math.floor((raw * 100) / (100 + effWard));
  const varied = pct(mitigated, ctx.variance ?? RULES.varianceLow + roll(ctx, src.uid, 'variance', RULES.varianceSpan));
  const plus = act.plus + (cash?.bonus ?? 0) + statusSum(c, src, 'hitDealtPct') + (dst.mem.cornered ? RULES.corneredPct : 0);
  let amount = pct(varied, Math.max(10, 100 + plus));

  let note: 'no-grip' | 'misted' | 'guarded' | undefined;
  const taken = statusSum(c, dst, 'hitTakenPct');
  if (taken) amount = pct(amount, Math.max(10, 100 + taken));
  if (dst.side === 'hero') {
    for (const r of weatherRules(ctx)) if (r.k === 'heroHitTakenPct') amount = pct(amount, 100 + int(r.pct));
    if (s.foeHitPct !== undefined) amount = pct(amount, s.foeHitPct);
  }
  if (!act.passive && !act.unlearned && behaves(c, dst, 'adapts') && dst.mem.echoUse === act.use) {
    amount = pct(amount, RULES.adaptsPct);
    note = 'no-grip';
  }
  const mist = withSpecial(c, dst, 'halve-next-hit');
  if (mist && !ctx.plain) {
    amount = pct(amount, 50);
    note ??= 'misted';
    useCharge(ctx, dst, mist);
  }
  if (hasStatus(dst, 'guarded')) {
    amount = pct(amount, RULES.guardTakenPct);
    note ??= 'guarded';
  }
  amount = Math.max(1, amount);

  const covered = Math.min(dst.cover, amount);
  dst.cover -= covered;
  if (dst.cover === 0) delete dst.coverTurns;
  const lost = Math.min(dst.hp, amount - covered);
  dst.hp -= lost;
  ctx.events.push({
    t: 'hit', src: src.uid, dst: dst.uid, amount, ...tags, ...(covered > 0 && { covered }), ...(note && { note }),
  });
  if (dst.side === 'foe' && lost > 0) {
    const tally = (ctx.lost[dst.uid] ??= {});
    tally[src.uid] = (tally[src.uid] ?? 0) + lost;
  }
  if (dst.hp > 0) return;
  if (dst.side === 'foe') removeFoe(ctx, dst, 'settle');
  else {
    const last = modsOf(dst, 'lastStand')[0];
    if (last && !spent(dst, 'stand')) {
      spend(dst, 'stand', 1);
      dst.hp = 1;
    } else frazzle(ctx, dst);
  }
}

function steady(ctx: Ctx, act: Act, dst: Unit, power: number): void {
  if (!standing(dst) || (dst.side === 'foe' && pastSoftCap(ctx.s))) return;
  let plus = 0;
  for (const { mod } of modsOf(act.src, 'steadyPct')) plus += int(mod.pct);
  for (const r of weatherRules(ctx)) if (r.k === 'steadyPct') plus += int(r.pct);
  if (!act.passive) plus += restUpPct(ctx.s, act.src);
  const worth = Math.max(1, pct(pct(int(power), act.src.power), Math.max(10, 100 + plus)));
  const amount = Math.min(worth, dst.maxHp - dst.hp);
  if (amount < 1) return;
  dst.hp += amount;
  ctx.events.push({ t: 'steady', src: act.src.uid, dst: dst.uid, amount });
}

// ---- marks and cashing in -------------------------------------------------------------------------------------

function leaveMark(ctx: Ctx, act: Act, dst: Unit, mark: MarkId, turns: number): void {
  if (!standing(dst) || dst.side !== 'foe' || act.src.side !== 'hero' || !MARKS.includes(mark)) return;
  const fits = (m: MarkId | 'any'): boolean => m === 'any' || m === mark;
  let t = int(turns, 1);
  t += Math.min(2, modsOf(act.src, 'markTurns').reduce((n, { mod }) => n + (fits(mod.mark) ? int(mod.plus) : 0), 0));
  for (const r of weatherRules(ctx)) if (r.k === 'markTurns' && r.mark === mark) t += int(r.plus);
  for (const r of arr(ctx.s.rules)) if (r.k === 'markTurns') t += int(r.delta);
  t = clamp(t, 1, FOREVER);
  const old = dst.marks.find((m) => m.id === mark);
  if (old) {
    old.turns = Math.max(old.turns, t);
    old.by = act.src.uid;
  } else dst.marks.push({ id: mark, turns: t, by: act.src.uid });
  ctx.events.push({ t: 'mark', dst: dst.uid, id: mark, op: 'add' });

  const mine = ctx.s.knots.filter((k) => k.src === dst.uid && !k.untied && mayTouch(ctx, k, act.src));
  const knot = mine.find((k) => k.need === mark) ?? mine.find((k) => k.need === 'any');
  if (knot) untie(ctx, knot);
}

type CashOp = Extract<Effect, { op: 'cash' }>;

function cashIn(ctx: Ctx, act: Act, dst: Unit, mark: MarkId, basePct: number, then: readonly Effect[] | undefined): void {
  const u = act.src;
  const m = dst.marks.find((x) => x.id === mark)!;
  dst.marks = dst.marks.filter((x) => x !== m);
  let bonus = int(basePct);
  for (const { mod } of modsOf(u, 'cashBonusPct')) if (mod.mark === 'any' || mod.mark === mark) bonus += int(mod.pct);
  act.cashed[dst.uid] = { mark, bonus };
  ctx.events.push({ t: 'mark', dst: dst.uid, id: mark, op: 'cash' });
  const partners = partnerOf(ctx.s, u.uid)?.uid === m.by;
  if (partners && !act.tethered) {
    act.tethered = true;
    changeTether(ctx, 1, 'cash');
  }
  if (then && !act.thenRan) {
    act.thenRan = true;
    act.riders.push({ effects: then, targets: act.targets });
  }
  for (const { mod, i } of modsOf(u, 'onCash')) {
    if ((mod.mark !== 'any' && mod.mark !== mark) || (mod.partnerMark && !partners)) continue;
    const key = (mod.perRound ? 'r' : 'm') + i;
    if (mod.perUntangling && spent(u, 'm' + i)) continue;
    if (mod.perRound && spent(u, key) === ctx.s.round) continue;
    if (mod.perUntangling) spend(u, 'm' + i, 1);
    if (mod.perRound) spend(u, key, ctx.s.round);
    act.riders.push({ effects: arr(mod.effects), targets: [dst] });
  }
  if (partners) for (const r of arr(ctx.s.rules)) if (r.k === 'onPartnerCash') partnerCashRule(ctx, u, r);
}

/** "The first cash-in of a partner's mark": counted per hero for `self`, for the pair for `both`. */
function partnerCashRule(ctx: Ctx, u: Unit, r: { who: 'self' | 'both'; focus: number; once: 'round' | 'battle' }): void {
  const tally = r.who === 'self' ? u : heroes(ctx.s)[0]!;
  const key = 'pc-' + r.who + '-' + r.once;
  if (r.once === 'round' ? spent(tally, key) === ctx.s.round : spent(tally, key) > 0) return;
  spend(tally, key, ctx.s.round);
  for (const h of r.who === 'self' ? [u] : heroes(ctx.s)) changeFocus(ctx, h, r.focus);
}

/** Two heroes of one Calling: when nothing matched, one mark the partner left can be cashed at half the bonus. */
export function mirrorMark(ctx: Pick<Ctx, 's'>, u: Unit, targets: readonly Unit[]): { dst: Unit; mark: MarkId } | undefined {
  const partner = partnerOf(ctx.s, u.uid);
  if (!partner || u.calling === undefined || partner.calling !== u.calling) return undefined;
  for (const mark of MARKS) {
    const dst = targets.find((t) => standing(t) && t.side === 'foe' && t.marks.some((m) => m.id === mark && m.by === partner.uid));
    if (dst) return { dst, mark };
  }
  return undefined;
}

function runCash(ctx: Ctx, act: Act, e: CashOp, all: readonly Effect[], targets: readonly Unit[]): void {
  if (act.passive || act.src.side !== 'hero') return;
  if (!act.mirrorTried) {
    act.mirrorTried = true;
    const ops = cashOps(all);
    const plain = targets.some((t) => standing(t) && t.marks.some((m) => ops.some((o) => o.mark === m.id)));
    const mirror = plain ? undefined : mirrorMark(ctx, act.src, targets);
    if (mirror) return cashIn(ctx, act, mirror.dst, mirror.mark, RULES.mirrorCashPct, e.then);
  }
  for (const dst of targets) {
    if (!standing(dst) || dst.side !== 'foe' || act.cashed[dst.uid]) continue;
    if (dst.marks.some((m) => m.id === e.mark)) cashIn(ctx, act, dst, e.mark, e.bonusPct, e.then);
  }
}

// ---- Knots ----------------------------------------------------------------------------------------------------

export const mayTouch = (ctx: Pick<Ctx, 's'>, k: Knot, u: Unit): boolean =>
  k.by === undefined || k.by === 'either' || k.by === seatOf(ctx.s, u.uid);

function untie(ctx: Ctx, knot: Knot): void {
  const { s } = ctx;
  knot.untied = true;
  ctx.events.push({ t: 'knot', id: knot.id, op: 'untie' });
  const src = unitOf(s, knot.src);
  if (!standing(src) || s.knots.some((k) => k.src === knot.src && !k.untied)) return;
  const acted = ctx.acted.includes(src.uid);
  if (src.kind === 'snarl') {
    ctx.events.push({ t: 'stagger', uid: src.uid });
    changeTether(ctx, 1, 'untie');
    const line = snarlDefOf(ctx.c, src)?.staggerLineId;
    if (line !== undefined) ctx.events.push({ t: 'say', uid: src.uid, lineId: line });
    endWindUp(ctx);
    addStatus(ctx, src, 'staggered', FOREVER, knot.src, true);
  } else {
    // A fuse: undoing it costs the Loose End this round's action, if it still has one.
    if (!acted) {
      ctx.events.push({ t: 'stagger', uid: src.uid });
      addStatus(ctx, src, 'staggered', FOREVER, knot.src, true);
    }
    changeTether(ctx, 1, 'untie');
  }
}

function untieSome(ctx: Ctx, act: Act, n: number, targets: readonly Unit[]): void {
  const u = act.src;
  if (u.side !== 'hero') return;
  const open = (): Knot[] => ctx.s.knots.filter((k) => !k.untied && mayTouch(ctx, k, u));
  const aimed = targets.some((t) => t.side === 'foe') ? open().filter((k) => targets.some((t) => t.uid === k.src)) : open();
  if (!aimed.length) return;
  let left = int(n);
  if (spent(u, 'untie') !== ctx.s.round) {
    for (const { mod } of modsOf(u, 'untiePlus')) left += int(mod.n);
    spend(u, 'untie', ctx.s.round);
  }
  const snarl = snarlOf(ctx.s)?.uid;
  for (const k of [...aimed.filter((x) => x.src === snarl), ...aimed.filter((x) => x.src !== snarl)]) {
    if (left-- <= 0) break;
    untie(ctx, k);
  }
}

// ---- the executor ---------------------------------------------------------------------------------------------

function whoFor(ctx: Ctx, act: Act, to: To | undefined, targets: Unit[]): Unit[] {
  const own = act.src;
  if (to === undefined) return targets;
  if (to === 'self') return [own];
  const side = ctx.s.units.filter((u) => u.side === own.side);
  if (to === 'party') return side;
  if (own.side === 'hero') return side.filter((u) => u !== own);
  const kin = side.filter((u) => u !== own && standing(u)).sort((a, b) => a.hp - b.hp);
  return kin.slice(0, 1);
}

function cleanse(ctx: Ctx, targets: readonly Unit[], tag: string): void {
  if (tag === 'weather') return endWeather(ctx);
  const builtin = ['guarded', 'covering', 'decoy', 'staggered'];
  for (const u of targets) {
    if (!standing(u)) continue;
    if (tag !== 'marks') {
      for (const st of u.statuses.slice()) {
        if (tag === 'all' ? st.id !== 'guarded' : !builtin.includes(st.id) && statusDef(ctx.c, st.id)?.tag === tag) endStatus(ctx, u, st.id);
      }
    }
    if (tag === 'marks' || tag === 'all') {
      for (const m of u.marks) ctx.events.push({ t: 'mark', dst: u.uid, id: m.id, op: 'fade' });
      u.marks = [];
    }
  }
}

function putOff(ctx: Ctx, dst: Unit): void {
  const { s } = ctx;
  if (!standing(dst)) return;
  if (dst.side === 'hero') {
    const p = ctx.pending.find((x) => x.uid === dst.uid);
    if (!p) return; // already acted: Swift skills get in first
    ctx.pending = ctx.pending.filter((x) => x !== p);
    (s.held ??= []).push({ uid: p.uid, action: p.action, from: s.round });
    // Focus was paid when the round began; the log shows it leaving now, with the action itself still to come.
    if (p.cost > 0) ctx.events.push({ t: 'focus', uid: p.uid, delta: -p.cost });
    return;
  }
  if (s.windUp?.foe === dst.uid) {
    if (s.windUp.delayed) return;
    s.windUp.lands += 1;
    s.windUp.delayed = true;
    return;
  }
  if (!hasStatus(dst, 'staggered')) addStatus(ctx, dst, 'staggered', FOREVER, dst.uid);
}

export function runEffects(ctx: Ctx, act: Act, effects: readonly Effect[], targets: Unit[], all: readonly Effect[] = effects): void {
  for (const e of arr(effects)) {
    if (e === null || typeof e !== 'object') continue;
    switch (e.op) {
      case 'hit': {
        const aim = act.passive && targets.every((t) => t.side === act.src.side) ? tickTarget(ctx, act.src) : targets;
        const times = clamp(int(e.hits, 1), 1, 12);
        for (const dst of aim) {
          if (standing(dst) && dst.side !== act.src.side) act.power[dst.uid] = (act.power[dst.uid] ?? 0) + int(e.power) * times;
          for (let i = 0; i < times; i++) strike(ctx, act, dst, e.power);
        }
        break;
      }
      case 'steady':
        for (const dst of whoFor(ctx, act, e.to, targets)) if (dst.side === act.src.side) steady(ctx, act, dst, e.power);
        break;
      case 'cover':
        for (const dst of whoFor(ctx, act, e.to, targets)) {
          if (dst.side === act.src.side) giveCover(ctx, act.src.uid, dst, pct(int(e.power), act.src.power), e.turns);
        }
        break;
      case 'mark':
        for (const dst of targets) leaveMark(ctx, act, dst, e.mark, e.turns);
        break;
      case 'cash':
        runCash(ctx, act, e, all, targets);
        break;
      case 'status':
        for (const dst of whoFor(ctx, act, e.to, targets)) addStatus(ctx, dst, e.id, e.turns, act.src.uid);
        break;
      case 'cleanse':
        cleanse(ctx, whoFor(ctx, act, e.to, targets), e.tag);
        break;
      case 'focus':
        for (const dst of whoFor(ctx, act, e.to, targets)) changeFocus(ctx, dst, e.amount);
        break;
      case 'tether':
        changeTether(ctx, e.amount, 'skill');
        break;
      case 'untie':
        untieSome(ctx, act, e.n, targets);
        break;
      case 'redirect':
        addStatus(ctx, act.src, 'covering', 1, act.src.uid);
        break;
      case 'decoy':
        addStatus(ctx, act.src, 'decoy', 2, act.src.uid);
        break;
      case 'delay':
        for (const dst of targets) if (dst.side !== act.src.side) putOff(ctx, dst);
        break;
      case 'rally':
        if (act.src.side === 'hero') for (const h of heroes(ctx.s)) if (h.frazzled && h !== act.src) standUp(ctx, h, int(e.pct, RULES.rallyPct));
        break;
      case 'weather':
        setWeather(ctx, e.id, e.turns);
        break;
      case 'if':
        runEffects(ctx, act, arr(evalCond(ctx.s, act.src.uid, e.cond) ? e.then : e.else), targets, all);
        break;
      default: // an op from a newer pack: skipped
    }
  }
}

/** Whoever a status that hits goes for: the most tangled Loose End, or the hero with the most Poise. */
const tickTarget = (ctx: Ctx, src: Unit): Unit[] => {
  const t = mostTangled(src.side === 'hero' ? foes(ctx.s) : heroes(ctx.s).filter(standing));
  return t ? [t] : [];
};

/** Runs an action's effects, then its riders: what cashing set off comes after the hits it powered. */
export function runAct(ctx: Ctx, act: Act, effects: readonly Effect[]): void {
  runEffects(ctx, act, effects, act.targets);
  for (const r of act.riders) {
    const rider = newAct(act.src, act.use, act.speed, r.targets, { passive: true });
    rider.cashed = act.cashed;
    rider.plus = act.plus;
    runEffects(ctx, rider, r.effects, r.targets);
  }
}

/** Runs the effects of a passive source: a status tick or an `onGuard` mod. */
export function runPassive(ctx: Ctx, src: Unit, use: Id, effects: readonly Effect[], targets: Unit[]): void {
  runEffects(ctx, newAct(src, use, 'swift', targets, { passive: true }), effects, targets);
}
