// Puts the engine's answers about my draft into the shapes the plan screen and the stage draw.
import { useMemo } from 'react';
import { echoAction, foeIntents, previewAction } from '@/kits/rpg-engine';
import type { Action, BattleState, ContentIndex, FoeIntent, Id, SkillDef, StandingOrders } from '@/kits/rpg-engine';
import { orderText, skillMarks } from '@/kits/rpg-ui';
import { knotCaption, knotHelp, landsAt, untiedBy, type KnotHelp } from '../logic/knots';
import { orderView, timingOf, type HeroMove, type OrderView, type Timing } from '../logic/order';
import { actionOf, defaultTargets, mayFrazzle } from '../logic/plan';
import { previewLine, type PreviewText } from '../logic/preview';
import { spliceCost, spliceVersions, type SpliceVersion } from '../logic/splice';
import { otherSeat, type Seat } from '../logic/types';
import { cashersOf, foesOf, unit, upright } from '../logic/units';
import { knotName } from '../stage/KnotRow';
import { say, T } from '../strings';
import type { DraftView } from './useDraft';

export interface PlanView {
  /** What the Loose Ends mean to do: this round and the next two. */
  intents: FoeIntent[][];
  preview: PreviewText | null; warning: string | null; timing: string | null; order: OrderView; hot: ReadonlySet<Id>;
  versions: SpliceVersion[]; cost: number; lands: number;
  aim: { legal: string[]; chosen: string[] } | null; bars: Record<string, { min: number; max: number }>; reached: string[]; spend: number;
  help: KnotHelp[]; caption: string; cashers: { mark: string; skill: string }[];
  echo: { rule?: string; ruleIndex?: number } | null;
}

const timingWords = (t: Timing, partner: string, mark: (id: string) => string): string | null => {
  if (!t) return null;
  if (t.k === 'timely') return say(T.timely, { partner });
  if (t.k === 'next') return say(T.nextRound, { partner });
  if (t.k === 'could') return say(T.cashIf, { partner, mark: mark(t.mark) });
  return t.mine ? say(T.cashOwn, { mark: mark(t.mark) }) : say(T.cashNow, { partner, mark: mark(t.mark) });
};

export function usePlanView(o: {
  d: DraftView; state: BattleState; c: ContentIndex; me: Seat; seedKey: string; names: Record<string, string>; heroName: string;
  /** Fray holds the partner's end: the orders that decide for them. */
  orders: StandingOrders | undefined;
  /** The partner's draft, on an open table. */
  theirs: readonly Action[] | undefined;
}): PlanView {
  const { d, state, c, me, seedKey, names, heroName, orders, theirs } = o;
  const { slot, at, options, preview, draft } = d;
  const index = Math.min(draft.active, draft.slots.length);
  const them = otherSeat(me);
  const intents = useMemo(() => foeIntents(state, c, seedKey, 3), [state, c, seedKey]);
  const cost = useMemo(() => spliceCost(state, me, c), [state, me, c]);
  const help = useMemo(() => (state.knots.length ? knotHelp(state, 'a', 'b', c) : []), [state, c]);

  return useMemo(() => {
    const markName = (id: string): string => c.get<{ name: string }>('mark', id)?.name ?? id;
    const coming = intents[index] ?? [];
    const board = at.state;
    const action = slot && actionOf(slot);

    const hot = new Set<Id>();
    for (const x of options) {
      if (x.disabled || x.use === 'splice' || x.targetKind === 'self') continue;
      const held = slot && x.targetChoices.find((t) => t[0] === slot.targets[0]);
      const targets = held ?? defaultTargets(x, board, [], me, c);
      if (previewAction(board, me, { use: x.use, targets }, c).hits.some((h) => h.cashReady)) hot.add(x.use);
    }

    const moveOf = (seat: Seat, a: Action, likely?: boolean): HeroMove => {
      const p = previewAction(board, seat, a, c);
      return { use: a.use, speed: p.speed, cashes: p.hits.some((h) => h.cashReady), ...(a.splice && { splice: a.splice }), ...(likely && { likely }) };
    };
    const standing = upright(unit(board, them));
    const echoed = orders && standing ? echoAction(board, them, orders, c, seedKey, action ? { partnerAction: action } : {}) : null;
    const rule = echoed?.ruleIndex !== null && echoed?.ruleIndex !== undefined ? orders?.rules[echoed.ruleIndex] : undefined;
    const shown = theirs?.[index];
    const order = orderView(
      board, me, action && moveOf(me, action), echoed ? moveOf(them, echoed.action, true) : shown ? moveOf(them, shown) : undefined, coming,
    );

    const option = d.option;
    const legal = option && (option.targetKind === 'foe' || option.targetKind === 'allFoes')
      ? option.targetKind === 'foe' ? option.targetChoices.map((t) => t[0] ?? '') : foesOf(board).filter(upright).map((u) => u.uid) : null;
    const aim = slot && legal ? { legal, chosen: option!.targetKind === 'foe' ? slot.targets : legal } : null;
    const def = slot && c.get<SkillDef>('skill', slot.use);
    const cap = knotCaption(state, me, help);
    const caption = !cap ? '' : cap.k === 'both' ? say(T.knotsBoth) : cap.k === 'guard' ? say(T.knotsGuard) : cap.k === 'keep' ? say(T.knotsKeep)
      : say(T.knotsPartner, { partner: heroName, mark: knotName(cap.need) });

    return {
      intents, cost, help, caption, order, hot, aim,
      preview: slot && preview ? previewLine(preview, board, me, names, c, { about: index > 0, use: slot.use }) : null,
      warning: slot && slot.use !== 'guard' && index === 0 && mayFrazzle(board, me, coming, preview) ? say(T.mayFrazzle) : null,
      timing: slot && preview && slot.use !== 'splice' ? timingWords(timingOf(board, me, slot.use, preview, c), heroName, markName) : null,
      versions: spliceVersions(board, me, options, c), lands: landsAt(state),
      bars: preview && index === 0 ? Object.fromEntries(preview.hits.map((h) => [h.uid, { min: h.min, max: h.max }])) : {},
      reached: action ? untiedBy(board, me, action, c) : [],
      spend: preview && index === 0 ? (unit(board, me)?.focus ?? 0) - preview.focusAfter : 0,
      cashers: (def ? skillMarks(def).applies : []).flatMap((m) =>
        cashersOf(board, me, m, c, (id) => skillMarks(c.skill(id)).cashes).map((id) => ({ mark: m, skill: c.skill(id).name }))),
      echo: echoed && { ...(rule && { rule: orderText(rule, { skill: (id) => c.get<SkillDef>('skill', id)?.name }), ruleIndex: echoed.ruleIndex! }) },
    };
  }, [d.option, slot, at, options, preview, index, intents, cost, help, state, c, me, them, seedKey, names, heroName, orders, theirs]);
}
