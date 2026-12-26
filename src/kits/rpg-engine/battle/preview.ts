import type { Action, ActionPreview, BattleState, CallingId, ContentIndex, Effect, FoeIntent, HitNote, MarkId, SpliceHalfDef, Unit } from '../types';
import { arr } from '../util';
import { changeTether } from './effects';
import { intentsOf, moveDef, planFoe } from './foes';
import { fitOf, flatEffects, moveFor, paySplice, reachable, speedOf, splicePrice } from './legal';
import { declare, doHero, settleOn } from './round';
import { behaves, copyState, foes, heroes, isReversed, makeCtx, speedIndex, standing, statusDef, unitOf, type Ctx } from './state';

/** Plays one hero's action on a copy, with nothing else going on. */
function rehearse(s: BattleState, uid: string, a: Action, c: ContentIndex, variance: number, sturdy: boolean): Ctx {
  const ctx = makeCtx(s, c, '', { variance });
  const u = unitOf(ctx.s, uid)!;
  if (sturdy) for (const f of foes(ctx.s)) f.hp = f.maxHp = f.maxHp + 1_000_000;
  if (a.use === 'splice') {
    const price = splicePrice(ctx.s);
    paySplice(ctx.s, price);
    changeTether(ctx, -price.cost, 'spent');
    ctx.pending = [{ uid, action: a, speed: 'swift', cost: 0 }];
  } else declare(ctx, u, a, a);
  for (const p of ctx.pending.splice(0)) doHero(ctx, p);
  return ctx;
}

/** What each Loose End might do to this hero this round, whoever a tie falls on. */
function troubles(s: BattleState, u: Unit, c: ContentIndex): { intent: FoeIntent; effects: readonly Effect[] }[] {
  const ctx = makeCtx(s, c, '', { ties: [] });
  return foes(ctx.s).flatMap((f) => { // one at a time: `ties` is about the Loose End planned last
    const plan = planFoe(ctx, f);
    const intent = intentsOf(ctx, [plan], true)[0]!;
    const mine = plan.targets.includes(u.uid) || (plan.move.target === 'hero' && ctx.ties!.includes(u.uid));
    return mine ? [{ intent, effects: flatEffects(moveDef(c, plan.use)?.effects) }] : [];
  });
}

/**
 * What an action would do if nothing else happened first: the real executor, run at both ends of the variance.
 * For half a Splice the cost is Tether, shown in `tetherDelta`.
 */
export function previewAction(state: BattleState, heroUid: string, a: Action, c: ContentIndex): ActionPreview {
  const s = copyState(state);
  const hero = unitOf(s, heroUid);
  const nothing: ActionPreview = {
    use: String(a?.use ?? 'guard'), speed: 'steady', cost: 0, focusAfter: hero?.focus ?? 0,
    hits: [], steadies: [], covers: [], marks: [], unties: 0, tetherDelta: 0, warnings: [],
  };
  if (!hero || hero.side !== 'hero' || !a) return nothing;
  const move = moveFor(c, hero, a);
  if (!move) return nothing;
  const speed = speedOf(s, hero, move, c).speed;
  const out: ActionPreview = { ...nothing, speed, cost: move.cost };
  if (s.outcome || fitOf(s, heroUid, a, c) === 'no') return out;
  const chosen = settleOn(s, hero, { ...a, targets: arr(a.targets).slice() }, c, true);

  const low = rehearse(s, heroUid, chosen, c, 90, true);
  const high = rehearse(s, heroUid, chosen, c, 110, true);
  const real = rehearse(s, heroUid, chosen, c, 90, false);
  const total = (ctx: Ctx, uid: string, take: (e: { amount: number; covered?: number }) => number): number =>
    ctx.events.reduce((n, e) => (e.t === 'hit' && e.src === heroUid && e.dst === uid ? n + take(e) : n), 0);
  const past = (e: { amount: number; covered?: number }): number => e.amount - (e.covered ?? 0);

  for (const f of foes(s)) {
    const first = low.events.find((e) => e.t === 'hit' && e.dst === f.uid && e.src === heroUid);
    if (first?.t !== 'hit') continue;
    const tag = low.events.find((e) => e.t === 'hit' && e.dst === f.uid && e.cashed !== undefined);
    const cashes: MarkId | undefined = tag?.t === 'hit' ? tag.cashed : undefined;
    const note: HitNote | undefined = first.note;
    out.hits.push({
      uid: f.uid, min: total(low, f.uid, (e) => e.amount), max: total(high, f.uid, (e) => e.amount),
      ...(cashes && { cashes }), cashReady: cashes !== undefined,
      settles: total(low, f.uid, past) >= f.hp ? 'yes' : total(high, f.uid, past) >= f.hp ? 'maybe' : 'no',
      ...(note && { note }),
    });
  }
  for (const e of real.events) {
    if (e.t === 'steady') {
      const had = out.steadies.find((x) => x.uid === e.dst);
      if (had) had.amount += e.amount;
      else out.steadies.push({ uid: e.dst, amount: e.amount });
    } else if (e.t === 'cover') {
      out.covers = [...out.covers.filter((x) => x.uid !== e.dst), { uid: e.dst, amount: e.amount }];
    } else if (e.t === 'mark' && e.op === 'add') {
      const turns = unitOf(real.s, e.dst)?.marks.find((m) => m.id === e.id)?.turns;
      if (turns !== undefined && !out.marks.some((x) => x.uid === e.dst && x.id === e.id)) out.marks.push({ uid: e.dst, id: e.id, turns });
    } else if (e.t === 'knot' && e.op === 'untie') out.unties += 1;
    else if (e.t === 'tether') out.tetherDelta += e.delta;
  }
  out.focusAfter = unitOf(real.s, heroUid)!.focus;

  const warn = (w: ActionPreview['warnings'][number]): void => {
    if (!out.warnings.includes(w)) out.warnings.push(w);
  };
  const when = (at: FoeIntent['speed']): number => (isReversed(s) ? 2 - speedIndex(at) : speedIndex(at));
  for (const { intent, effects } of troubles(s, hero, c)) {
    const gone = out.hits.some((h) => h.uid === intent.uid && h.settles === 'yes') && when(speed) <= when(intent.speed);
    if (gone) continue;
    if (effects.some((e) => e.op === 'status' && statusDef(c, e.id)?.special === 'repeat-last')) warn('looped-extra');
    if (chosen.use !== 'guard' && when(intent.speed) < when(speed) && effects.some((e) => e.op === 'delay')) warn('will-be-put-off');
  }
  if (out.hits.some((h) => h.note === 'no-grip')) warn('no-grip');
  const both = heroes(s).filter(standing).length > 1;
  const touched = move.target === 'foe' ? chosen.targets : move.target === 'allFoes' ? reachable(s, hero, c).map((f) => f.uid) : [];
  for (const f of foes(s)) {
    if (both && touched.includes(f.uid) && behaves(c, f, 'flees-unless-cornered') && !f.mem.cornered && foes(s).length > 1) warn('not-cornered');
  }
  return out;
}

/** The two halves of a Splice and the name they make together. */
export function spliceOf(
  opener: CallingId, finisher: CallingId, c: ContentIndex,
): { open: SpliceHalfDef; finish: SpliceHalfDef; name: string } {
  const open = c.spliceHalf(opener, 'open');
  const finish = c.spliceHalf(finisher, 'finish');
  return { open, finish, name: `${open.nameFragment} ${finish.nameFragment}` };
}
