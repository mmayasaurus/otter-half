import type { CallingId, KnackDef, Mod } from '@/kits/rpg-engine';
import { fx } from '../define';

type Row = [slug: string, name: string, tag: CallingId | 'open', desc: string, mods: Mod[]];
const tier = (n: 1 | 2 | 3, rows: Row[]): KnackDef[] =>
  rows.map(([slug, name, tag, desc, mods]) => ({ id: `kn-${n}-${slug}`, name, desc, tier: n, tag, mods }));

const { cover, steady, focus, tether } = fx;

export const knacks: KnackDef[] = [
  ...tier(1, [
    ['one-wall', 'Two Behind One Wall', 'breakwater', 'When one of you Guards, the other takes less too.', [{ k: 'onGuard', effects: [cover(30, 1, 'partner')], to: 'partner' }]],
    ['quick-study', 'Quick Study', 'whipcord', 'Your first cash-in each untangling hands 1 Focus back.', [{ k: 'onCash', mark: 'any', effects: [focus(1, 'self')], perUntangling: 1 }]],
    ['weather-permitting', 'Weather Permitting', 'weatherhand', 'Soaked and Warmed both last 1 round longer.', [{ k: 'markTurns', mark: 'soaked', plus: 1 }, { k: 'markTurns', mark: 'warmed', plus: 1 }]],
    ['packed-lunch', 'Packed Lunch', 'kelpwright', 'You both start every untangling sipping something sensible.', [{ k: 'startStatus', id: 'sipping', turns: 2 }]],
    ['second-verse', 'Second Verse', 'lightkeeper', 'Tether starts at 1.', [{ k: 'startTether', n: 1 }]],
    ['spare-decoy', 'Spare Decoy', 'rigger', 'Once per untangling, whoever would sit down stays up at 1 Poise.', [{ k: 'lastStand' }]],
    ['shared-knots', 'Shared Knots', 'open', 'Cashing any mark is worth 10 percent more.', [{ k: 'cashBonusPct', mark: 'any', pct: 10 }]],
    ['good-sleepers', 'Good Sleepers', 'open', 'A Rally restores 40 percent.', [{ k: 'rallyPct', pct: 40 }]],
    ['early-ferry', 'The Early Ferry', 'open', 'Your first move of every untangling goes 20 percent further.', [{ k: 'firstHitPct', pct: 20 }]],
    ['second-opinion', 'A Second Opinion', 'open', '+1 to every check, whoever attempts it.', [{ k: 'checkPlus', trait: 'any', n: 1 }]],
  ]),
  ...tier(2, [
    ['broad-shoulders', 'Broad Shoulders', 'breakwater', 'You both start every untangling with solid cover.', [{ k: 'startCover', power: 90 }]],
    ['hold-that-thought', 'Hold That Thought', 'whipcord', 'Dizzy and Listening both last 1 round longer.', [{ k: 'markTurns', mark: 'dizzy', plus: 1 }, { k: 'markTurns', mark: 'listening', plus: 1 }]],
    ['following-wind', 'Following Wind', 'weatherhand', 'Your first skills each untangling land one step sooner.', [{ k: 'startStatus', id: 'tailwind', turns: 3 }]],
    ['sit-and-sip', 'Sit and Sip', 'kelpwright', 'When you Guard, you also steady yourself.', [{ k: 'onGuard', effects: [steady(60, 'self')], to: 'self' }]],
    ['light-left-on', 'A Light Left On', 'lightkeeper', 'Once a round, cashing a mark steadies both of you a little.', [{ k: 'onCash', mark: 'any', effects: [steady(30, 'party')], perRound: 1 }]],
    ['parts-drawer', 'The Parts Drawer', 'rigger', 'Your first Slow skill each untangling is Swift.', [{ k: 'speedUp', from: 'slow', to: 'swift', uses: 1 }]],
    ['one-more-paw', 'One More Paw', 'open', 'One more Paw on every expedition.', [{ k: 'paws', plus: 1 }]],
    ['knot-committee', 'Knot Committee', 'open', 'Your first untie each round undoes 1 more Knot.', [{ k: 'untiePlus', n: 1 }]],
    ['patient-pair', 'A Patient Pair', 'open', 'After you Guard, your next move goes 25 percent further.', [{ k: 'afterGuardHitPct', pct: 25 }]],
    ['good-neighbors', 'Good Neighbors', 'open', 'Once a round, cashing a mark your partner left gives 1 Focus back.', [{ k: 'onCash', mark: 'any', effects: [focus(1, 'self')], partnerMark: true, perRound: 1 }]],
  ]),
  ...tier(3, [
    ['whole-harbor', 'The Whole Harbor', 'breakwater', 'When one of you Guards, the other gets good cover.', [{ k: 'onGuard', effects: [cover(70, 1, 'partner')], to: 'partner' }]],
    ['perfect-timing', 'Perfect Timing', 'whipcord', 'Cashing any mark is worth 20 percent more.', [{ k: 'cashBonusPct', mark: 'any', pct: 20 }]],
    ['own-weather', 'Weather of Your Own', 'weatherhand', 'Every mark you leave lasts 1 round longer.', [{ k: 'markTurns', mark: 'any', plus: 1 }]],
    ['deep-cupboard', 'The Deep Cupboard', 'kelpwright', 'You both start every untangling on a Long Simmer.', [{ k: 'startStatus', id: 'long-simmer', turns: 3 }]],
    ['full-harmony', 'Full Harmony', 'lightkeeper', 'Tether starts at 2.', [{ k: 'startTether', n: 2 }]],
    ['safety-catch', 'The Safety Catch', 'rigger', 'Each of you stays up at 1 Poise once, and a Rally restores 45 percent.', [{ k: 'lastStand' }, { k: 'rallyPct', pct: 45 }]],
    ['well-rehearsed', 'Well Rehearsed', 'open', 'The first Splice of every untangling costs 2 Tether.', [{ k: 'spliceCost', minus: 1, uses: 1 }]],
    ['big-finish', 'A Big Finish', 'open', 'The first cash-in each of you makes in an untangling gives 1 extra Tether.', [{ k: 'onCash', mark: 'any', effects: [tether(1)], perUntangling: 1 }]],
    ['both-oars-in', 'Both Oars In', 'open', 'You both start every untangling with 1 more Focus.', [{ k: 'startFocus', n: 1 }]],
    ['old-hands', 'Old Hands', 'open', 'Poise and power are both up 6 percent. You have done this before.', [{ k: 'statPct', stat: 'poise', pct: 6 }, { k: 'statPct', stat: 'power', pct: 6 }]],
  ]),
];
