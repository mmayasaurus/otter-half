import type { JSX } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { CallingCrest } from '@/kits/rpg-art';
import { knownSkillsAt } from '@/kits/rpg-content';
import type { CallingDef } from '@/kits/rpg-engine';
import { SkillCard, TRAIT_LABEL } from '@/kits/rpg-ui';
import { say, WIZARD } from '../../content/copy';
import { callings, defsOf, skillOf } from '../../core';
import { PairPanel } from '../../parts/PairPanel';
import { onRadioKeys, tabStop, Tick } from '../../parts/Tiles';
import { Bold, Marks } from '../../parts/words';
import { useIndex } from '../../saveReads';
import type { StepProps } from './types';

function Details({ d, ...pair }: { d: CallingDef; partner: string | null; theirs: CallingDef['id'] | undefined; deciding: boolean }): JSX.Element {
  const c = useIndex();
  const protect = skillOf(c, d.protectSkillId);
  return (
    <div className="flex flex-col gap-3 px-3.5 pb-3.5">
      <PairPanel c={c} mine={d.id} theirs={pair.theirs} partner={pair.partner} deciding={pair.deciding} />
      <ul className="flex flex-col gap-2" aria-label="Starting skills">
        {defsOf(c, knownSkillsAt(c, d.id, 1)).map((s) => <li key={s.id}><SkillCard skill={s} dense preview={s.desc} /></li>)}
      </ul>
      <div className="flex flex-col gap-1 text-sm">
        {protect && <p><Bold text={say(WIZARD.protect, { skill: protect.name, n: protect.unlock })} bold={protect.name} /></p>}
        <p>{say(WIZARD.traits, { key: TRAIT_LABEL[d.keyTrait], second: TRAIT_LABEL[d.secondTrait] })}</p>
      </div>
    </div>
  );
}

export function CallingStep({ draft, change, partnerName, theirs, peek, react }: StepProps): JSX.Element {
  const c = useIndex();
  const reduced = useReducedMotion();
  const other = theirs?.calling ?? peek?.calling;
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Calling" onKeyDown={onRadioKeys} className="flex flex-col gap-3">
        {callings(c).map((d, i) => {
          const on = draft.calling === d.id;
          return (
            <div key={d.id} data-calling={d.id} className={cx('relative rounded-card border-2 bg-surface shadow-card transition-colors', on ? 'border-primary' : 'border-line')}>
              <button
                type="button" role="radio" aria-checked={on} aria-label={`${d.name}. ${d.blurb}`} tabIndex={tabStop(on, !draft.calling, i)}
                onClick={() => { if (!on) { change({ calling: d.id }); react('determined', true); sfx.play('pop', { volume: 0.5 }); } }}
                className="flex w-full items-start gap-3 rounded-card px-3.5 pt-3.5 pb-1 text-left transition-[scale] active:scale-[.985]"
              >
                <span className="flex-none"><CallingCrest calling={d.id} size={48} /></span>
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="pr-6 font-display text-lg leading-tight font-semibold">{d.name}</span>
                  <span className="text-sm leading-snug">{d.blurb}</span>
                </span>
              </button>
              <div className="flex flex-wrap gap-x-4 pr-3 pb-2 pl-18.5"><Marks label="Sets" marks={d.applies} /><Marks label="Cashes" marks={d.cashes} /></div>
              {on && <Tick className="absolute top-3 right-3" />}
              <AnimatePresence initial={false}>
                {on && (
                  <motion.div
                    className="overflow-hidden" initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                    animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }} exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }} transition={{ duration: 0.24, ease: 'easeOut' }}
                  >
                    <Details d={d} partner={partnerName} theirs={other} deciding={!theirs && peek?.calling !== undefined} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
      <p className="text-center text-sm text-ink-2">{say(WIZARD.callingNote)}</p>
    </div>
  );
}
