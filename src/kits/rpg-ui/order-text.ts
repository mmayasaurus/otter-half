import type { Id, Order } from '@/kits/rpg-engine';
import { MARK_INFO, ORDER_COPY as O, SIGNAL_INFO, say } from './copy';
import { titleCase } from './num';

function condText(c: Order['when']): string {
  switch (c.k) {
    case 'selfPoiseBelow': return say(O.selfPoiseBelow, { n: c.pct });
    case 'partnerPoiseBelow': return say(O.partnerPoiseBelow, { n: c.pct });
    case 'foeHasMark': return say(O.foeHasMark, { label: MARK_INFO[c.mark].label });
    case 'foeCountAtLeast': return say(O.foeCountAtLeast, { n: c.n });
    case 'focusAtLeast': return say(O.focusAtLeast, { n: c.n });
    case 'tetherAtLeast': return say(O.tetherAtLeast, { n: c.n });
    case 'partnerSignal': return say(O.partnerSignal, { label: SIGNAL_INFO[c.signal].label });
    default: return say(O[c.k]);
  }
}

const FIXED = ['basic', 'guard', 'rally', 'auto:cash', 'auto:setup', 'auto:protect', 'auto:untie', 'auto:big'] as const;
const isFixed = (use: Id): use is (typeof FIXED)[number] => (FIXED as readonly string[]).includes(use);

/** The player-facing sentence for one Standing Order: "When my Poise is under 40%: Guard." */
export function orderText(o: Order, names: { skill(id: Id): string | undefined }): string {
  const use = isFixed(o.use) ? say(O[o.use]) : names.skill(o.use) ?? titleCase(o.use);
  const on = o.use === 'guard' || o.target === 'self' ? '' : say(O[o.target]);
  return `${condText(o.when)}: ${use}${on}.`;
}
