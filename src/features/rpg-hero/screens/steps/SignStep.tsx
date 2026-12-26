import type { JSX } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { Card } from '@/core/ui';
import { describeLook, HeroFigure, ItemIcon } from '@/kits/rpg-art';
import { knownSkillsAt } from '@/kits/rpg-content';
import { cleanName, SkillCard } from '@/kits/rpg-ui';
import { say, WIZARD } from '../../content/copy';
import { callingOf, defsOf, itemOf, NAME_MAX, originOf, sentenceOf } from '../../core';
import { Backdrop } from '../../parts/Backdrop';
import { TrimOffer } from '../../parts/LookParts';
import { useIndex } from '../../saveReads';
import type { StepProps } from './types';

/** `pen` once the button was pressed, `done` once the register has it. */
export type Signing = 'no' | 'pen' | 'done';

function Stamp({ reduced }: { reduced: boolean }): JSX.Element {
  return (
    <motion.svg
      aria-hidden viewBox="0 0 84 84" className="absolute right-3 bottom-2 size-21" initial={reduced ? { opacity: 0, rotate: -14 } : { scale: 2.1, opacity: 0, rotate: 4 }}
      animate={{ scale: 1, opacity: 0.92, rotate: -14 }} transition={reduced ? { duration: 0.2 } : { type: 'spring', stiffness: 520, damping: 20 }}
      fill="none" stroke="var(--oh-accent)"
    >
      <circle cx="42" cy="42" r="37" strokeWidth="4" /><circle cx="42" cy="42" r="30" strokeWidth="1.6" strokeDasharray="4 3" />
      <path d="M26 48c5 3 11 0 15-6 4-5 4-12 0-12s-4 7 0 12c4 6 10 9 16 6" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M33 60h18" strokeWidth="3" strokeLinecap="round" />
    </motion.svg>
  );
}

export function SignStep({ draft, change, theirs, react, signing }: StepProps & { signing: Signing }): JSX.Element {
  const c = useIndex();
  const reduced = useReducedMotion();
  const name = cleanName(draft.name, NAME_MAX);
  const [calling, origin] = [callingOf(c, draft.calling), originOf(c, draft.origin)];
  const memento = itemOf(c, origin?.mementoId);
  if (!calling || !origin || draft.temperaments.length < 2) return <p>{say(WIZARD.needCalling)}</p>;
  const temperament: [string, string] = [draft.temperaments[0]!, draft.temperaments[1]!];
  return (
    <div className="flex flex-col gap-3">
      <Card padded={false} className="overflow-hidden">
        <Backdrop className="flex h-44 items-end justify-center pb-1">
          <HeroFigure look={draft.look} pose="cheer" size={160} title={describeLook(draft.look, { name, pose: 'cheer' })} />
        </Backdrop>
        <p className="p-4 text-center font-display text-lg leading-snug font-semibold">
          {sentenceOf(c, { name, origin: origin.id, calling: calling.id, temperaments: temperament })}
        </p>
      </Card>
      <TrimOffer look={draft.look} theirs={theirs?.look} kept={draft.trimKept} onLook={(look) => { change({ look }); react('grin'); }} onKeep={() => change({ trimKept: true })} />
      <Card className="relative bg-shell-soft" data-testid="form">
        <h2 className="font-display text-lg leading-tight font-semibold">{say(WIZARD.form)}</h2>
        <p className="mt-1 text-sm leading-snug">{say(WIZARD.formLine)}</p>
        <div className="mt-3 border-b-2 border-dashed border-line-strong pb-1">
          <span className="block text-xs font-bold text-ink-2">{say(WIZARD.signName)}</span>
          <span className="block h-9" data-signing={signing}>
            {signing !== 'no' && (
              <motion.span
                className="inline-block font-display text-3xl leading-9 font-semibold italic" initial={reduced ? { opacity: 0 } : { clipPath: 'inset(-20% 100% -20% 0)' }}
                animate={reduced ? { opacity: 1 } : { clipPath: 'inset(-20% -5% -20% 0)' }} transition={{ duration: reduced ? 0.15 : 0.75, ease: 'easeInOut' }}
              >
                {name}
              </motion.span>
            )}
          </span>
        </div>
        {signing === 'done' && <Stamp reduced={reduced} />}
      </Card>
      <ul className="flex flex-col gap-2" aria-label="Starting skills">
        {defsOf(c, knownSkillsAt(c, calling.id, 1)).map((s) => <li key={s.id}><SkillCard skill={s} dense preview={s.desc} /></li>)}
      </ul>
      {memento && (
        <Card padded="sm" className="flex items-center gap-3">
          <ItemIcon baseId={memento.id} art={memento.art} size={44} />
          <p className="min-w-0 text-sm leading-snug"><strong className="block">{memento.name}</strong><span className="text-ink-2">{memento.text}</span></p>
        </Card>
      )}
    </div>
  );
}
