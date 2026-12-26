import { useState, type JSX } from 'react';
import { Wand2 } from 'lucide-react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Badge, Button, cx } from '@/core/ui';
import { checkOdds, TRAITS, type TraitId } from '@/kits/rpg-engine';
import { OddsHint, TRAIT_LABEL } from '@/kits/rpg-ui';
import { CHECKS, TRAIT_FOR } from '../../content/checks';
import { say, WIZARD } from '../../content/copy';
import { callingOf, leanOf, originOf } from '../../core';
import { checkIndex, swapTraits } from '../../draft';
import { suggestTraits, same } from '../../growth';
import { useIndex } from '../../saveReads';
import type { StepProps } from './types';

const lower = (s: string): string => s[0]!.toLowerCase() + s.slice(1);

export function TraitsStep({ draft, change, react }: StepProps): JSX.Element {
  const c = useIndex();
  const reduced = useReducedMotion();
  const [held, setHeld] = useState<TraitId>();
  // each badge keeps its own name, so the two really change places on screen
  const [badges, setBadges] = useState<Record<TraitId, string>>({ brawn: 'a', finesse: 'b', wits: 'c', heart: 'd' });
  const [said, setSaid] = useState('');
  const calling = callingOf(c, draft.calling);
  const traits = draft.traits;
  if (!calling || !traits) return <p>{say(WIZARD.needCalling)}</p>;
  const suggested = suggestTraits(calling.keyTrait, calling.secondTrait, leanOf(originOf(c, draft.origin), draft.lean));

  const tap = (t: TraitId): void => {
    if (held === undefined) { setHeld(t); sfx.play('tap'); return; }
    setHeld(undefined);
    if (held === t) return;
    change({ traits: swapTraits(traits, held, t), traitsTouched: true });
    setBadges({ ...badges, [held]: badges[t], [t]: badges[held] });
    setSaid(`${TRAIT_LABEL[held]} plus ${traits[t]}, ${TRAIT_LABEL[t]} plus ${traits[held]}.`);
    react('grin');
    haptics.light();
    sfx.play('slide');
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 text-sm text-ink-2">{say(WIZARD.traitHelp)}</p>
        <Button size="sm" variant="ghost" icon={Wand2} disabled={same(suggested, traits)} onClick={() => { change({ traitsTouched: false }); setHeld(undefined); sfx.play('pop'); }}>{say(WIZARD.suggested)}</Button>
      </div>
      <ul className="flex flex-col gap-2.5">
        {TRAITS.map((t) => {
          const n = traits[t];
          const on = held === t;
          const example = CHECKS[t][checkIndex(draft.seed, t)];
          const bonus = calling.keyTrait === t ? WIZARD.keyBonus : calling.secondTrait === t ? WIZARD.secondBonus : null;
          return (
            <li key={t}>
              <button
                type="button" aria-pressed={on} data-trait={t} data-value={n} onClick={() => tap(t)}
                aria-label={`${TRAIT_LABEL[t]}, plus ${n}. Example: ${lower(example)}${on ? ' Selected, choose another to swap.' : ''}`}
                className={cx(
                  'flex w-full items-start gap-3 rounded-card border-2 p-3 text-left shadow-card transition-[border-color,background-color,scale] active:scale-[.985]',
                  on ? 'border-primary bg-primary-soft' : held ? 'border-dashed border-line-strong bg-surface' : 'border-line bg-surface',
                )}
              >
                <motion.span
                  key={badges[t]} layoutId={`trait-${badges[t]}`} transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 26 }}
                  className={cx('nums z-10 grid size-12 flex-none place-items-center rounded-full font-display text-xl font-bold shadow-card', n === 2 ? 'bg-primary text-primary-ink' : n === 1 ? 'bg-cove-soft text-ink' : 'bg-surface-2 text-ink-2')}
                >
                  {n > 0 ? `+${n}` : '0'}
                </motion.span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-display text-lg leading-tight font-semibold">{TRAIT_LABEL[t]}</span>
                    {bonus && <Badge tone="primary">{say(bonus)}</Badge>}
                  </span>
                  <span className="text-sm leading-snug text-ink-2">{TRAIT_FOR[t]}</span>
                  <span className="text-sm leading-snug">{example}</span>
                  <span className="mt-0.5 flex items-center gap-2 text-xs text-ink-2">
                    <span className="min-w-0 flex-1"><OddsHint compact odds={checkOdds(n - 1, false)} /></span>
                    <span className="flex-none self-end pb-0.5">{say(WIZARD.onOrdinary)}</span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p aria-live="polite" className="sr-only">{said}</p>
    </div>
  );
}
