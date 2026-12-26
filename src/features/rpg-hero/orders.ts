// The menus of the Orders editor and what it says about a list. Pure.
import { MARKS, SIGNALS, validateOrders } from '@/kits/rpg-engine';
import type { AutoUse, Cond, ContentIndex, HeroBuild, Id, MarkId, Order, StandingOrders, TargetRule } from '@/kits/rpg-engine';
import { MARK_INFO, orderText, SIGNAL_INFO } from '@/kits/rpg-ui';
import { ORDER_FALLBACK, ORDER_PROBLEM, say } from './content/copy';
import { callingOf, defsOf, skillOf } from './core';
import { same } from './growth';

// ---- When ------------------------------------------------------------------------------------------------------

export type WhenKind = Cond['k'];
export interface Choice<T> { value: T; label: string; tag?: string }

export const WHEN: readonly { k: WhenKind; label: string; param?: string }[] = [
  { k: 'partnerFrazzled', label: 'My partner is Frazzled' },
  { k: 'partnerPoiseBelow', label: 'My partner is low on Poise', param: 'How low' },
  { k: 'selfPoiseBelow', label: 'I am low on Poise', param: 'How low' },
  { k: 'foeHasMark', label: 'A Loose End is …', param: 'Which mark' },
  { k: 'foeCountAtLeast', label: 'There are several of them', param: 'How many' },
  { k: 'knotsShowing', label: 'Knots are showing' },
  { k: 'focusAtLeast', label: 'I have Focus saved', param: 'How much' },
  { k: 'tetherAtLeast', label: 'We have Tether saved', param: 'How much' },
  { k: 'partnerSignal', label: 'My partner signals …', param: 'Which signal' },
  { k: 'always', label: 'Whenever nothing above fits' },
];

type Num = Extract<Cond, { pct: number } | { n: number }>;
const NUMBERS: Record<Num['k'], readonly number[]> = {
  selfPoiseBelow: [25, 35, 50, 70], partnerPoiseBelow: [25, 35, 50, 70], foeCountAtLeast: [2, 3], focusAtLeast: [1, 2, 3], tetherAtLeast: [3, 5],
};
const numberLabel = (k: Num['k'], n: number): string =>
  (k === 'selfPoiseBelow' || k === 'partnerPoiseBelow' ? `under ${n}%` : k === 'foeCountAtLeast' ? `${n} or more` : `${n}`);
const makeCond = (k: Num['k'], n: number): Cond =>
  (k === 'selfPoiseBelow' || k === 'partnerPoiseBelow' ? { k, pct: n } : { k, n });

/** The second menu of a condition. A stored value the menu does not have joins it, so nothing changes quietly. */
export function paramsOf(k: WhenKind, stored: Cond | undefined, cashes: readonly MarkId[]): Choice<Cond>[] {
  let out: Choice<Cond>[] = [];
  if (k in NUMBERS) {
    const kind = k as Num['k'];
    const now = stored?.k === kind ? ('pct' in stored ? stored.pct : (stored as { n: number }).n) : undefined;
    const list = [...new Set([...NUMBERS[kind], ...(now !== undefined ? [now] : [])])].sort((a, b) => a - b);
    out = list.map((n) => ({ value: makeCond(kind, n), label: numberLabel(kind, n) }));
  } else if (k === 'foeHasMark') {
    const marks = [...cashes, ...MARKS.filter((m) => !cashes.includes(m))];
    out = marks.map((mark) => ({ value: { k, mark }, label: MARK_INFO[mark].label, ...(cashes.includes(mark) ? { tag: 'you cash this' } : {}) }));
  } else if (k === 'partnerSignal') {
    out = SIGNALS.map((signal) => ({ value: { k, signal }, label: SIGNAL_INFO[signal].label }));
  }
  return out;
}

/** The condition a fresh pick from the When menu starts with. */
export function freshCond(k: WhenKind, cashes: readonly MarkId[]): Cond {
  if (k === 'selfPoiseBelow' || k === 'partnerPoiseBelow') return { k, pct: 35 };
  return paramsOf(k, undefined, cashes)[0]?.value ?? ({ k } as Cond);
}

// ---- Do and On -------------------------------------------------------------------------------------------------

export const AUTO: readonly { use: AutoUse; label: string }[] = [
  { use: 'auto:cash', label: 'Cash whatever is ready' }, { use: 'auto:setup', label: 'Set up a mark' }, { use: 'auto:protect', label: 'Protect' },
  { use: 'auto:untie', label: 'Untie' }, { use: 'auto:big', label: 'Go big' },
];
const isAuto = (use: Id): boolean => AUTO.some((a) => a.use === use);

export interface DoGroup { title: string; options: Choice<Id>[] }
/** What Fray may be asked to do. A stored move that is not in the loadout stays on the list, and says so. */
export function doOptions(c: ContentIndex, h: Pick<HeroBuild, 'skillIds'>, stored?: Id): DoGroup[] {
  const equipped = defsOf(c, h.skillIds).map((s): Choice<Id> => ({ value: s.id, label: s.name }));
  const kept = stored !== undefined && !h.skillIds.includes(stored) ? skillOf(c, stored) : undefined;
  return [
    { title: 'From the loadout', options: [...equipped, ...(kept ? [{ value: kept.id, label: kept.name, tag: 'not in the loadout' }] : [])] },
    { title: 'Always there', options: [{ value: 'basic', label: 'Basic move' }, { value: 'guard', label: 'Guard' }, { value: 'rally', label: 'Rally my partner' }] },
    { title: 'Use your judgment', options: AUTO.map((a) => ({ value: a.use, label: a.label })) },
  ];
}

export const AIMS: readonly Choice<TargetRule>[] = [
  { value: 'mostTangled', label: 'The most tangled' }, { value: 'leastTangled', label: 'The least tangled' },
  { value: 'threatening', label: 'Whoever is winding up' }, { value: 'markedForMe', label: 'One with a mark I cash' },
  { value: 'sameAsPartner', label: 'Same as my partner' },
];

/** The On menu for a move, or the one target it always has. */
export function aimsOf(c: ContentIndex, use: Id, when?: Cond, stored?: TargetRule): { menu: Choice<TargetRule>[] } | { fixed: TargetRule } {
  if (use === 'guard') return { fixed: 'self' };
  if (use === 'rally') return { fixed: 'partner' };
  // Fray reads the target of "protect": looking after a partner who is low is not the same as ducking
  if (use === 'auto:protect') return { fixed: when?.k === 'partnerPoiseBelow' || (when?.k === 'partnerSignal' && when.signal === 'cover-me') ? 'partner' : 'self' };
  if (use === 'auto:untie') return { fixed: 'threatening' };
  const target = skillOf(c, use)?.target;
  if (target === 'allFoes') return { fixed: 'mostTangled' };
  if (target === 'partner') return { fixed: 'partner' };
  if (target === 'self' || target === 'party') return { fixed: 'self' };
  const extra = stored === 'mostFocus' ? [{ value: 'mostFocus' as const, label: 'Whoever has the most Focus' }] : [];
  return { menu: [...AIMS, ...extra] };
}

const defaultAim = (use: Id): TargetRule => (use === 'auto:cash' ? 'markedForMe' : use === 'auto:big' || use === 'auto:setup' ? 'leastTangled' : 'mostTangled');

export interface RuleDraft { when?: Cond; use?: Id; target?: TargetRule }
/** Keeps the three menus consistent after one of them changed. */
export function amend(c: ContentIndex, was: RuleDraft, change: RuleDraft): RuleDraft {
  const next = { ...was, ...change };
  if (change.use === 'rally') next.when = { k: 'partnerFrazzled' };
  if (next.use === undefined) return next;
  const aims = aimsOf(c, next.use, next.when, next.target);
  if ('fixed' in aims) next.target = aims.fixed;
  else if (next.target === undefined || !aims.menu.some((a) => a.value === next.target)) next.target = defaultAim(next.use);
  return next;
}
export const isWhole = (r: RuleDraft): r is Order => r.when !== undefined && r.use !== undefined && r.target !== undefined;

// ---- sentences and checks --------------------------------------------------------------------------------------

/** One order as the player reads it. A move for all of them has no "on the most tangled", whatever is stored. */
export function sentence(c: ContentIndex, o: Order): string {
  const shown: Order = skillOf(c, o.use)?.target === 'allFoes' ? { ...o, target: 'self' } : o;
  return orderText(shown, { skill: (id) => skillOf(c, id)?.name });
}

export interface Problem { rule: number | null; code: string; text: string }
/**
 * What stops a list from being saved. Two codes of the engine are not used as they are: it does not know the five `auto:` uses that
 * its own evaluator runs, and a rule whose skill was swapped out is only skipped by Fray, so it is advice (`advisories`), except for
 * the rule under the pen.
 */
export function orderProblems(c: ContentIndex, h: HeroBuild, o: StandingOrders, maxRules: number, editing?: number): Problem[] {
  return validateOrders(o, h, maxRules, c).flatMap((raw): Problem[] => {
    const m = /^rule-(\d+):(.+)$/.exec(raw);
    const rule = m ? Number(m[1]) - 1 : null;
    const code = m ? m[2]! : raw;
    const use = rule === null ? undefined : o.rules[rule]?.use;
    if (code === 'unknown-move' && use !== undefined && isAuto(use)) return [];
    if ((code === 'not-equipped' || code === 'not-known') && rule !== editing) return [];
    return [{ rule, code, text: say(ORDER_PROBLEM[code] ?? ORDER_FALLBACK) }];
  });
}

export type Advice = { k: 'shadow' } | { k: 'unequipped'; skill: string } | { k: 'twice' };
/** Friendly notes for each rule; none of them stops a save. */
export function advisories(c: ContentIndex, h: Pick<HeroBuild, 'skillIds'>, rules: readonly Order[]): Advice[][] {
  return rules.map((r, i) => {
    const out: Advice[] = [];
    if (r.when.k === 'always' && i < rules.length - 1) out.push({ k: 'shadow' });
    const skill = skillOf(c, r.use);
    if (skill && !h.skillIds.includes(skill.id)) out.push({ k: 'unequipped', skill: skill.name });
    if (rules.some((x, j) => j < i && same(x, r))) out.push({ k: 'twice' });
    return out;
  });
}

/** Rules that use a skill, counted from 1. */
export const rulesUsing = (o: StandingOrders | undefined, skillId: Id): number[] =>
  (o?.rules ?? []).flatMap((r, i) => (r.use === skillId ? [i + 1] : []));

export function moveRule(o: StandingOrders, i: number, by: -1 | 1): StandingOrders {
  const j = i + by;
  if (i < 0 || j < 0 || i >= o.rules.length || j >= o.rules.length) return o;
  const rules = [...o.rules];
  [rules[i], rules[j]] = [rules[j]!, rules[i]!];
  return { ...o, rules };
}
export const clearRule = (o: StandingOrders, i: number): StandingOrders => ({ ...o, rules: o.rules.filter((_, k) => k !== i) });
export const putRule = (o: StandingOrders, i: number, r: Order): StandingOrders =>
  ({ ...o, rules: i < o.rules.length ? o.rules.map((x, k) => (k === i ? r : x)) : [...o.rules, r] });

export const cashesOf = (c: ContentIndex, h: Pick<HeroBuild, 'calling'>): readonly MarkId[] => callingOf(c, h.calling)?.cashes ?? [];
