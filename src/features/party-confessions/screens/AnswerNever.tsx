// Never have I otter…: my own answer, then a guess about yours (spec 3.3).
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { ChoiceRow, PredictRow, PromptCard } from '@/kits/party-stage-kit';
import { HAVE_WORD } from '../components/HaveMark';
import type { AnyStep, Have } from '../logic/types';

export function AnswerNever(p: {
  step: AnyStep; partnerName?: string; value?: Have; guess?: Have; disabled: boolean;
  onPick: (h: Have) => void; onGuess: (h: Have) => void; actions?: ReactNode; bar: ReactNode;
}) {
  const reduced = useReducedMotion();
  const name = p.partnerName ?? 'your partner';
  return (
    <>
      <PromptCard eyebrow="Never have I otter…" text={`…${p.step.text}`} size="lg" actions={p.actions} />
      {p.bar}
      <ChoiceRow<Have> layout="two" label={`Never have I otter ${p.step.text}`} value={p.value} disabled={p.disabled} onPick={p.onPick}
        options={[{ id: 'have', label: 'I have' }, { id: 'havent', label: "I haven't" }]} />
      {p.value === undefined ? null : p.disabled ? (
        <p className="text-center text-[0.9375rem] text-ink-2">Your guess for {name}: <b className="text-ink">{p.guess ? HAVE_WORD[p.guess].toLowerCase() : 'none'}</b></p>
      ) : (
        <motion.div initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24 }}>
          <PredictRow<Have> label={`And ${name}?`} value={p.guess} onPick={p.onGuess} options={[{ id: 'have', label: 'Has' }, { id: 'havent', label: "Hasn't" }]} />
        </motion.div>
      )}
    </>
  );
}
