import type { Id, Mod, TwinDef } from '@/kits/rpg-engine';
import { fx } from '../define';

const tw = (id: string, name: string, a: string, b: string, mods: Mod[], line: string): TwinDef =>
  ({ id: `tw-${id}` as Id, name, halves: [`it-${a}`, `it-${b}`], mods, line });

export const twins: TwinDef[] = [
  tw('lantern-flint', 'Lantern and Flint', 'lantern-unlit', 'flint', [{ k: 'onCash', mark: 'lit', effects: [fx.focus(1, 'partner')] }], 'When either of you cashes Lit, the other one gets 1 Focus.'),
  tw('ferry-ticket', 'There and Back', 'outbound-half', 'return-half', [{ k: 'paws', plus: 1 }], 'One more Paw on every expedition.'),
  tw('gloves', 'A Pair of Gloves', 'left-glove', 'right-glove', [{ k: 'onGuard', effects: [fx.cover(40, 1, 'partner')], to: 'partner' }], 'When either of you Guards, the other one gets cover too.'),
  tw('needle-thread', 'Needle and Thread', 'needle', 'thread', [{ k: 'onCash', mark: 'any', effects: [fx.tether(1)], partnerMark: true, perUntangling: 1 }], 'The first mark you cash for each other gives 1 extra Tether.'),
  tw('cup-saucer', 'Cup and Saucer', 'cup', 'saucer', [{ k: 'rallyPct', pct: 45 }], 'A Rally brings either of you back at 45 percent Poise.'),
  tw('hook-eye', 'Hook and Eye', 'hook', 'eye', [{ k: 'markTurns', mark: 'snagged', plus: 1 }], 'Snagged lasts 1 round longer, whoever leaves it.'),
  tw('pencil-sharpener', 'Pencil and Sharpener', 'pencil-stub', 'sharpener', [{ k: 'checkPlus', trait: 'any', n: 1, withPaw: true }], 'A lent Paw also adds 1 to the total.'),
  tw('bell-clapper', 'Bell and Clapper', 'silent-bell', 'clapper', [{ k: 'spliceCost', minus: 1, uses: 1 }], 'The first Splice of each untangling costs 2 Tether.'),
];
