import type {
  Action, ActionOption, AutoUse, BattleState, Cond, ContentIndex, HeroBuild, Id, MarkId, Order, RuleCtx, SkillDef, StandingOrders,
  TargetRule, Unit,
} from '../types';
import { MARKS, SIGNALS, STANCES } from '../constants';
import { arr, int } from '../util';
import { mayTouch, mirrorMark } from './effects';
import { foeIntents, foeMoveOption } from './foes';
import { callingOf, cashOps, flatEffects, hasOp, hitPower, optionsOf, marksLeft, reachable, skillDef } from './legal';
import {
  best, foes, heroes, leastTangled, makeCtx, mostTangled, partnerOf, roll, standing, statusDef, unitOf, withSpecial, type Ctx,
} from './state';

const AUTO: readonly AutoUse[] = ['auto:cash', 'auto:setup', 'auto:protect', 'auto:untie', 'auto:big'];
const isAuto = (use: Id): use is AutoUse => (AUTO as readonly string[]).includes(use);

// ---- conditions -----------------------------------------------------------------------------------------------

const poisePct = (u: Unit): number => Math.floor((u.hp * 100) / Math.max(1, u.maxHp));

export function evalCond(s: BattleState, uid: string, cond: Cond, ctx?: RuleCtx): boolean {
  const u = unitOf(s, uid);
  if (!u || !cond) return false;
  const hero = u.side === 'hero';
  switch (cond.k) {
    case 'always':
      return true;
    case 'selfPoiseBelow':
      return poisePct(u) < cond.pct;
    case 'partnerPoiseBelow':
      return hero
        ? [partnerOf(s, uid)].some((p) => standing(p) && poisePct(p) < cond.pct)
        : foes(s).some((f) => f.uid !== uid && poisePct(f) < cond.pct);
    case 'partnerFrazzled':
      return hero && partnerOf(s, uid)?.frazzled === true;
    case 'foeHasMark':
      return hero && foes(s).some((f) => f.marks.some((m) => m.id === cond.mark));
    case 'foeCountAtLeast':
      return (hero ? foes(s) : heroes(s).filter(standing)).length >= cond.n;
    case 'focusAtLeast':
      return u.focus >= cond.n;
    case 'tetherAtLeast':
      return s.tether >= cond.n;
    case 'knotsShowing':
      return s.knots.some((k) => !k.untied);
    case 'partnerSignal':
      return hero && ctx?.partnerSignal === cond.signal;
    default:
      return false;
  }
}

// ---- targets --------------------------------------------------------------------------------------------------

/** Loose Ends break ties by a keyed roll, so two fresh heroes are bothered evenly. */
function topHero(ctx: Ctx, by: Unit, score: (u: Unit) => number): Unit | undefined {
  const open = heroes(ctx.s).filter(standing);
  if (!open.length) return undefined;
  const top = Math.max(...open.map(score));
  const tied = open.filter((u) => score(u) === top);
  if (tied.length === 1) return tied[0];
  if (ctx.ties) for (const u of tied) if (!ctx.ties.includes(u.uid)) ctx.ties.push(u.uid);
  return tied[roll(ctx, by.uid, 'target', tied.length)];
}

export function foeTarget(ctx: Ctx, u: Unit, rule: TargetRule): Unit | undefined {
  switch (rule) {
    case 'leastTangled':
      return topHero(ctx, u, (h) => -h.hp);
    case 'mostFocus':
      return topHero(ctx, u, (h) => h.focus);
    case 'threatening':
    case 'markedForMe':
    case 'sameAsPartner': {
      const lost = u.mem.lost ?? {};
      return heroes(ctx.s).some((h) => standing(h) && lost[h.uid]) ? topHero(ctx, u, (h) => lost[h.uid] ?? 0) : foeTarget(ctx, u, 'mostTangled');
    }
    default:
      return topHero(ctx, u, (h) => h.hp);
  }
}

const cashable = (c: ContentIndex, u: Unit): MarkId[] =>
  arr(u.skillIds).flatMap((id) => cashOps(arr(skillDef(c, id)?.effects)).map((e) => e.mark));

function heroTarget(ctx: Ctx, u: Unit, rule: TargetRule, open: readonly Unit[], rctx: RuleCtx | undefined): Unit | undefined {
  switch (rule) {
    case 'mostTangled':
      return mostTangled(open);
    case 'mostFocus':
      return best(open, (f) => f.focus);
    case 'threatening': {
      const winding = open.find((f) => f.uid === ctx.s.windUp?.foe);
      if (winding) return winding;
      const row = foeIntents(ctx.s, ctx.c, ctx.seedKey, 1)[0] ?? [];
      return best(open, (f) => row.find((i) => i.uid === f.uid)?.amount?.[1] ?? 0);
    }
    case 'markedForMe': {
      const marks = cashable(ctx.c, u);
      return open.find((f) => f.marks.some((m) => marks.includes(m.id))) ?? leastTangled(open);
    }
    case 'sameAsPartner':
      return open.find((f) => arr(rctx?.partnerAction?.targets).includes(f.uid)) ?? leastTangled(open);
    default:
      return leastTangled(open);
  }
}

// ---- the one evaluator ----------------------------------------------------------------------------------------

type Found = { action: Action; cost?: number };

/** Fits a rule's target to one of the choices an option offers; undefined when there is none. */
function aimed(ctx: Ctx, u: Unit, o: ActionOption, rule: TargetRule, rctx?: RuleCtx): Action {
  let targets = o.targetChoices[0] ?? [];
  if (o.targetKind === 'foe') {
    const open = foes(ctx.s).filter((f) => o.targetChoices.some((t) => t[0] === f.uid));
    const t = heroTarget(ctx, u, rule, open, rctx);
    if (t) targets = [t.uid];
  }
  return { use: o.use, targets: targets.slice() };
}

const isBoon = (c: ContentIndex, id: Id): boolean => statusDef(c, id)?.tag === 'boon';
/** A skill whose point is looking after somebody. */
const protects = (c: ContentIndex, d: SkillDef): boolean =>
  d.target !== 'foe' && d.target !== 'allFoes' &&
  flatEffects(d.effects).some((e) => ['steady', 'cover', 'redirect', 'decoy'].includes(e.op) || (e.op === 'status' && isBoon(c, e.id)));

function autoPick(ctx: Ctx, u: Unit, use: AutoUse, rule: TargetRule, options: readonly ActionOption[], rctx?: RuleCtx): Action | undefined {
  const { s, c } = ctx;
  const skills = options.flatMap((o, i) => {
    const d = o.disabled ? undefined : skillDef(c, o.use);
    return d ? [{ o, d, i }] : [];
  });
  type Pick = (typeof skills)[number];
  const strongest = (list: readonly Pick[]): Pick | undefined =>
    list.slice().sort((x, y) => hitPower(y.d.effects) - hitPower(x.d.effects) || x.i - y.i)[0];
  const cheapest = (list: readonly Pick[]): Pick | undefined => list.slice().sort((x, y) => x.o.cost - y.o.cost || x.i - y.i)[0];
  const open = (p: Pick): Unit[] => foes(s).filter((f) => p.o.targetChoices.some((t) => t.includes(f.uid)));
  const at = (p: Pick, t: Unit | undefined): Action | undefined =>
    p.o.targetKind === 'foe' ? t && { use: p.o.use, targets: [t.uid] } : { use: p.o.use, targets: (p.o.targetChoices[0] ?? []).slice() };

  switch (use) {
    case 'auto:cash': {
      const ready = (p: Pick): Unit[] => {
        const marks = cashOps(p.d.effects).map((e) => e.mark);
        if (!marks.length) return [];
        const plain = open(p).filter((f) => f.marks.some((m) => marks.includes(m.id)));
        const mirror = plain.length ? undefined : mirrorMark(ctx, u, open(p))?.dst;
        return mirror ? [mirror] : plain;
      };
      const pick = strongest(skills.filter((p) => hitPower(p.d.effects) > 0 && ready(p).length > 0));
      return pick && at(pick, leastTangled(ready(pick)));
    }
    case 'auto:setup': {
      const partner = partnerOf(s, u.uid);
      if (!standing(partner)) return undefined;
      const wanted = partner.calling === u.calling ? MARKS : arr(callingOf(c, partner)?.cashes);
      const without = (p: Pick): Unit[] =>
        open(p).filter((f) => marksLeft(p.d).some((m) => wanted.includes(m) && !f.marks.some((x) => x.id === m)));
      const pick = cheapest(skills.filter((p) => without(p).length > 0));
      return pick && at(pick, heroTarget(ctx, u, rule, without(pick), rctx));
    }
    case 'auto:protect': {
      const last = u.mem.lastUse;
      const lastSkill = last === undefined ? undefined : skillDef(c, last);
      if (last === 'guard' || (lastSkill && protects(c, lastSkill))) return undefined;
      const forPartner = rule === 'partner';
      const reaches = (d: SkillDef): boolean =>
        d.target === 'party' || (forPartner ? d.target === 'partner' || hasOp(d.effects, 'redirect') : d.target === 'self');
      const pick = skills.find((p) => protects(c, p.d) && reaches(p.d));
      if (pick) return at(pick, undefined);
      return forPartner ? undefined : { use: 'guard', targets: [u.uid] };
    }
    case 'auto:untie': {
      const knots = s.knots.filter((k) => !k.untied && mayTouch(ctx, k, u));
      if (!knots.length) return undefined;
      const source = (p: Pick, match: (need: MarkId | 'any') => boolean): Unit | undefined =>
        open(p).find((f) => knots.some((k) => k.src === f.uid && match(k.need)));
      const free = cheapest(skills.filter((p) => hasOp(p.d.effects, 'untie') && !cashOps(p.d.effects).length && (p.o.targetKind !== 'foe' || source(p, () => true))));
      if (free) return at(free, source(free, () => true));
      const fits = (p: Pick) => (need: MarkId | 'any'): boolean => marksLeft(p.d).some((m) => need === 'any' || need === m);
      const pick = cheapest(skills.filter((p) => source(p, fits(p)) !== undefined));
      return pick && at(pick, source(pick, fits(pick)));
    }
    default: {
      const pick = strongest(skills.filter((p) => hitPower(p.d.effects) > 0));
      return pick && at(pick, heroTarget(ctx, u, rule, open(pick), rctx));
    }
  }
}

/** Walks the rules top to bottom: the first whose condition holds and whose action is possible now. */
export function evalRules(ctx: Ctx, u: Unit, rules: readonly Order[], rctx?: RuleCtx): (Found & { ruleIndex: number }) | null {
  const options = u.side === 'hero' ? optionsOf(ctx.s, u.uid, ctx.c) : [];
  for (let i = 0; i < arr(rules).length; i++) {
    const rule = rules[i]!;
    if (!rule || !evalCond(ctx.s, u.uid, rule.when, rctx)) continue;
    let found: Found | undefined;
    if (u.side === 'foe') found = foeMoveOption(ctx, u, rule);
    else if (isAuto(rule.use)) {
      const action = autoPick(ctx, u, rule.use, rule.target, options, rctx);
      if (action) found = { action };
    } else if (rule.use !== 'splice') {
      const o = options.find((x) => x.use === rule.use && !x.disabled);
      if (o) found = { action: aimed(ctx, u, o, rule.target, rctx) };
    }
    if (found) return { ...found, ruleIndex: i };
  }
  return null;
}

export function evalOrders(
  s: BattleState, uid: string, rules: readonly Order[], c: ContentIndex, seedKey: string, ctx?: RuleCtx,
): { action: Action; ruleIndex: number } | null {
  const x = makeCtx(s, c, seedKey);
  const u = unitOf(x.s, uid);
  if (!u || !standing(u)) return null;
  const found = evalRules(x, u, rules, ctx);
  return found && { action: found.action, ruleIndex: found.ruleIndex };
}

// ---- stances and Fray -----------------------------------------------------------------------------------------

const RALLY_FIRST: Order = { when: { k: 'partnerFrazzled' }, use: 'rally', target: 'partner' };
const UNTIE: Order = { when: { k: 'knotsShowing' }, use: 'auto:untie', target: 'threatening' };
const CASH: Order = { when: { k: 'always' }, use: 'auto:cash', target: 'markedForMe' };
const SETUP: Order = { when: { k: 'always' }, use: 'auto:setup', target: 'leastTangled' };
const BASIC: Order = { when: { k: 'always' }, use: 'basic', target: 'leastTangled' };
const big = (n: number): Order => ({ when: { k: 'focusAtLeast', n }, use: 'auto:big', target: 'leastTangled' });
const careful = (pct: number): Order => ({ when: { k: 'selfPoiseBelow', pct }, use: 'auto:protect', target: 'self' });

const STANCE_RULES: Record<StandingOrders['stance'], readonly Order[]> = {
  bold: [RALLY_FIRST, UNTIE, CASH, big(1), BASIC],
  steady: [RALLY_FIRST, UNTIE, careful(35), CASH, SETUP, big(2), BASIC],
  careful: [
    RALLY_FIRST, careful(50), { when: { k: 'partnerPoiseBelow', pct: 40 }, use: 'auto:protect', target: 'partner' }, UNTIE, CASH, SETUP, BASIC,
  ],
};
export const stanceRules = (stance: StandingOrders['stance']): readonly Order[] => STANCE_RULES[stance] ?? STANCE_RULES.steady;

/** What Fray does for an absent hero: their own Standing Orders first, then their stance. Never opens a Splice. */
export function echoAction(
  s: BattleState, heroUid: string, o: StandingOrders, c: ContentIndex, seedKey: string, ctx?: RuleCtx,
): { action: Action; ruleIndex: number | null; why: 'rule' | 'stance' | 'splice' } {
  const guard = (): { action: Action; ruleIndex: null; why: 'stance' } => ({
    action: { use: 'guard', targets: [heroUid], fray: true }, ruleIndex: null, why: 'stance',
  });
  const x = makeCtx(s, c, seedKey);
  const u = unitOf(x.s, heroUid);
  if (!u || u.side !== 'hero' || !standing(u)) return guard();
  const options = optionsOf(x.s, heroUid, c);

  const theirs = ctx?.partnerAction;
  if (theirs?.use === 'splice' && theirs.splice === 'open') {
    const finish = options.find((y) => y.splice === 'finish' && !y.disabled);
    if (finish) {
      const { targets } = aimed(x, u, finish, 'sameAsPartner', arr(theirs.targets).length === 1 ? ctx : undefined);
      return { action: { use: 'splice', splice: 'finish', targets, fray: true }, ruleIndex: null, why: 'splice' };
    }
  }
  const own = evalRules(x, u, arr(o?.rules), ctx);
  if (own) return { action: { ...own.action, fray: true, rule: own.ruleIndex }, ruleIndex: own.ruleIndex, why: 'rule' };
  const stance = evalRules(x, u, stanceRules(o?.stance), ctx);
  if (stance) return { action: { ...stance.action, fray: true }, ruleIndex: null, why: 'stance' };
  // Tied in a loop with a move no rule asks for, or held by the only one left and rested already: do what can be done.
  const again = (withSpecial(c, u, 'repeat-last') || u.mem.lastUse === 'guard') &&
    options.find((y) => !y.disabled && y.use !== 'guard' && y.use !== 'splice');
  if (again) return { action: { ...aimed(x, u, again, 'leastTangled', ctx), fray: true }, ruleIndex: null, why: 'stance' };
  return guard();
}

// ---- checking and describing orders ---------------------------------------------------------------------------

const FOE_RULES: readonly TargetRule[] = ['mostTangled', 'leastTangled', 'threatening', 'markedForMe', 'sameAsPartner', 'mostFocus'];
const within = (n: unknown, lo: number, hi: number, step = 1): boolean =>
  typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi && n % step === 0;

function condProblem(w: Cond | undefined): string | undefined {
  switch (w?.k) {
    case 'always': case 'partnerFrazzled': case 'knotsShowing':
      return undefined;
    case 'selfPoiseBelow': case 'partnerPoiseBelow':
      return within(w.pct, 5, 95, 5) ? undefined : 'bad-number';
    case 'focusAtLeast':
      return within(w.n, 1, 3) ? undefined : 'bad-number';
    case 'tetherAtLeast': case 'foeCountAtLeast':
      return within(w.n, 1, 5) ? undefined : 'bad-number';
    case 'foeHasMark':
      return MARKS.includes(w.mark) ? undefined : 'unknown-mark';
    case 'partnerSignal':
      return SIGNALS.includes(w.signal) ? undefined : 'unknown-signal';
    default:
      return 'unknown-condition';
  }
}

/** Problem codes for Standing Orders, prefixed `rule-<n>:` (counted from 1) where one rule is meant. */
export function validateOrders(o: StandingOrders, hero: HeroBuild, maxRules: number, c: ContentIndex): string[] {
  const out: string[] = [];
  if (!STANCES.includes(o?.stance)) out.push('bad-stance');
  const rules = arr(o?.rules);
  if (rules.length > maxRules) out.push('too-many-rules');
  let closed = false;
  rules.forEach((r, i) => {
    const add = (code: string): void => {
      out.push(`rule-${i + 1}:${code}`);
    };
    const cond = condProblem(r?.when);
    if (cond) add(cond);
    if (closed) add('after-always');
    if (r?.use === 'rally') {
      if (r.target !== 'partner') add('rally-needs-partner');
    } else if (isAuto(r?.use)) {
      if (!autoFits(r.use, r.target)) add('bad-target');
    } else if (r?.use !== 'basic' && r?.use !== 'guard') {
      const d = typeof r?.use === 'string' ? skillDef(c, r.use) : undefined;
      if (!d) add('unknown-move');
      else if (!hero.knownSkillIds.includes(d.id)) add('not-known');
      else if (!hero.skillIds.includes(d.id)) add('not-equipped');
      if (d && !targetFits(d.target, r.target)) add('bad-target');
    } else if (!targetFits(r.use === 'basic' ? 'foe' : 'self', r.target)) add('bad-target');
    if (r?.when?.k === 'always' && (r.use === 'basic' || r.use === 'guard')) closed = true;
  });
  return out;
}

/** `auto:protect` reads whom to look after; every other selector ends on a Loose End. */
const autoFits = (use: AutoUse, rule: TargetRule): boolean =>
  (use === 'auto:protect' ? rule === 'self' || rule === 'partner' : FOE_RULES.includes(rule));

/** The target rule only matters for moves with a choice; the others accept any known one. */
function targetFits(kind: SkillDef['target'], rule: TargetRule): boolean {
  return FOE_RULES.includes(rule) || (kind !== 'foe' && (rule === 'self' || rule === 'partner'));
}

const SIGNAL_WORDS: Record<string, string> = {
  'setting-up': 'Setting up', 'cover-me': 'Cover me', 'going-big': 'Going big', 'your-call': 'Your call', untying: 'Untying', 'saving-up': 'Saving up',
};
const AT_WORDS: Record<TargetRule, string> = {
  mostTangled: 'the most tangled one', leastTangled: 'the least tangled one', threatening: 'whatever is winding up',
  markedForMe: 'one with a mark I can use', self: 'me', partner: 'my partner', sameAsPartner: "my partner's target",
  mostFocus: 'the one saving up the most',
};
const AUTO_WORDS: Record<AutoUse, string> = {
  'auto:cash': 'my best cash-in', 'auto:setup': 'a mark my partner can use', 'auto:protect': 'something protective',
  'auto:untie': 'a move that unties', 'auto:big': 'my biggest move',
};

/** One rule as a sentence: "When my partner's Poise is under 40%: Hear Me Out on whatever is winding up". */
export function describeOrder(o: Order, c: ContentIndex, names?: { partner?: string }): string {
  const partner = names?.partner ?? 'my partner';
  const their = partner + "'s";
  const w = o.when;
  const when = ((): string => {
    switch (w.k) {
      case 'selfPoiseBelow': return `When my Poise is under ${int(w.pct)}%`;
      case 'partnerPoiseBelow': return `When ${their} Poise is under ${int(w.pct)}%`;
      case 'partnerFrazzled': return `When ${partner} is Frazzled`;
      case 'foeHasMark': return `When a Loose End is ${c.get<{ name: string }>('mark', w.mark)?.name ?? w.mark}`;
      case 'foeCountAtLeast': return `When ${int(w.n)} or more Loose Ends are left`;
      case 'focusAtLeast': return `When I have ${int(w.n)} Focus or more`;
      case 'tetherAtLeast': return `When the Tether is at ${int(w.n)} or more`;
      case 'knotsShowing': return 'When Knots are showing';
      case 'partnerSignal': return `When ${partner} signals "${SIGNAL_WORDS[w.signal] ?? w.signal}"`;
      default: return 'Always';
    }
  })();
  const own: Record<string, string> = { basic: 'the basic move', guard: 'Guard', rally: 'Rally', ...AUTO_WORDS };
  const d = skillDef(c, o.use);
  const kind = d?.target ?? (o.use === 'guard' ? 'self' : o.use === 'rally' ? 'partner' : 'foe');
  let at = AT_WORDS[o.target] ?? '';
  if (names?.partner !== undefined) at = at.replace('my partner', names.partner);
  if (kind === 'partner') at = partner;
  else if (kind === 'allFoes') at = 'all of them';
  else if (kind === 'party') at = 'both of us';
  return `${when}: ${d?.name ?? own[o.use] ?? 'an unknown move'}${kind === 'self' ? '' : ' on ' + at}`;
}

