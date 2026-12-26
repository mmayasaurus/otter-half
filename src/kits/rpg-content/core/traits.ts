import type { Id, ItemTraitDef, MarkId, Mod, Rarity } from '@/kits/rpg-engine';
import { fx } from '../define';

const tr = (id: Id, name: string, desc: string, mods: Mod[], minRarity?: Rarity): ItemTraitDef =>
  ({ id, name, desc, mods, ...(minRarity ? { minRarity } : {}) });
const longer = (id: Id, name: string, mark: MarkId, word: string) => tr(id, name, `${word} lasts 1 round longer when you leave it.`, [{ k: 'markTurns', mark, plus: 1 }]);

export const traits: ItemTraitDef[] = [
  longer('tr-slow-to-dry', 'Slow to Dry', 'soaked', 'Soaked'),
  longer('tr-holds-the-heat', 'Holds the Heat', 'warmed', 'Warmed'),
  longer('tr-good-barbs', 'Good Barbs', 'snagged', 'Snagged'),
  longer('tr-still-spinning', 'Still Spinning', 'dizzy', 'Dizzy'),
  longer('tr-has-their-ear', 'Has Their Ear', 'listening', 'Listening'),
  longer('tr-long-wick', 'Long Wick', 'lit', 'Lit'),
  tr('tr-wrung-out', 'Wrung Out', 'When you cash Soaked, you get 1 Focus back.', [{ k: 'onCash', mark: 'soaked', effects: [fx.focus(1, 'self')] }]),
  tr('tr-toasty', 'Toasty', 'When you cash Warmed, you steady a little.', [{ k: 'onCash', mark: 'warmed', effects: [fx.steady(30, 'self')] }]),
  tr('tr-clean-release', 'Clean Release', 'When you cash Snagged, you also untie 1 Knot.', [{ k: 'onCash', mark: 'snagged', effects: [fx.untie(1)] }]),
  tr('tr-steadying-hand', 'Steadying Hand', 'When you cash Dizzy, your partner gets a little cover.', [{ k: 'onCash', mark: 'dizzy', effects: [fx.cover(40, 1, 'partner')] }]),
  tr('tr-point-taken', 'Point Taken', 'Listening cashes in for 25 percent more.', [{ k: 'cashBonusPct', mark: 'listening', pct: 25 }]),
  tr('tr-bright-idea', 'Bright Idea', 'When you cash Lit, gain 1 Tether. Once a round.', [{ k: 'onCash', mark: 'lit', effects: [fx.tether(1)], perRound: 1 }]),
  tr('tr-early-riser', 'Early Riser', 'You start every untangling with 1 more Focus.', [{ k: 'startFocus', n: 1 }]),
  tr('tr-well-padded', 'Well Padded', 'You start every untangling with a bit of cover.', [{ k: 'startCover', power: 60 }]),
  tr('tr-good-company', 'Good Company', 'You both start with 1 more Tether. One of these is enough.', [{ k: 'startTether', n: 1 }]),
  tr('tr-sturdy-sitter', 'Sturdy Sitter', 'When you are Rallied, you get back up at 45 percent Poise.', [{ k: 'rallyPct', pct: 45 }]),
  tr('tr-shared-umbrella', 'Shared Umbrella', 'When you Guard, your partner gets a little cover too.', [{ k: 'onGuard', effects: [fx.cover(30, 1, 'partner')], to: 'partner' }]),
  tr('tr-second-wind', 'Second Wind', 'Once an untangling, you stay up at 1 Poise instead of sitting down.', [{ k: 'lastStand' }], 2),
  tr('tr-quick-hands', 'Quick Hands', 'Your first Slow skill each untangling is Steady.', [{ k: 'speedUp', from: 'slow', to: 'steady', uses: 1 }]),
  tr('tr-patient', 'Patient', 'After you Guard, your next move goes 25 percent further.', [{ k: 'afterGuardHitPct', pct: 25 }]),
  tr('tr-knot-sense', 'Knot Sense', 'Your first untie each round undoes 1 more Knot.', [{ k: 'untiePlus', n: 1 }]),
  tr('tr-lends-a-paw', 'Lends a Paw', 'One more Paw on every expedition. One of these is enough.', [{ k: 'paws', plus: 1 }]),
  tr('tr-strong-back', 'Strong Back', '+1 to Brawn checks.', [{ k: 'checkPlus', trait: 'brawn', n: 1 }]),
  tr('tr-light-touch', 'Light Touch', '+1 to Finesse checks.', [{ k: 'checkPlus', trait: 'finesse', n: 1 }]),
  tr('tr-level-head', 'Level Head', '+1 to Wits checks.', [{ k: 'checkPlus', trait: 'wits', n: 1 }]),
  tr('tr-warm-manner', 'Warm Manner', '+1 to Heart checks.', [{ k: 'checkPlus', trait: 'heart', n: 1 }]),
];
