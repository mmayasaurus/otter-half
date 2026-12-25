// Pick one, guess theirs, say why if you like, seal it (spec 3.3).
import { useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { Button, toast } from '@/core/ui';
import { PartyError, useSealedStep } from '@/kits/party-play-kit';
import {
  BecauseInput, ChoiceRow, PredictRow, PromptCard, SealButton,
} from '@/kits/party-stage-kit';
import { nameOf, usePair } from '../hooks/usePair';
import type { DilemmaStep, Pick } from '../logic/types';

const NOTE_MAX = 80;
/** Cards without a lead still need words above the two options. */
export const NO_LEAD = 'Which one, honestly?';

function Slide(p: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <motion.div initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24 }}>
      {p.children}
    </motion.div>
  );
}

export interface AnswerState {
  body: ReactNode;
  footer: ReactNode;
}

export function useDilemmaAnswer(p: {
  sessionId: string; index: number; step: DilemmaStep;
  onSeal: (answer: Pick | null, extra?: { prediction?: Pick; note?: string }) => void;
  onUnsealed: () => void;
}): AnswerState {
  const { other } = usePair();
  const sealed = useSealedStep<Pick, Pick>(p.sessionId, p.index);
  const [pick, setPick] = useState<Pick>();
  const [guess, setGuess] = useState<Pick>();
  const [note, setNote] = useState('');

  const { mine } = sealed;
  const skipped = mine?.answer === null;
  const shownPick = mine ? mine.answer ?? undefined : pick;
  const shownGuess = mine ? mine.prediction : guess;
  const shownNote = mine ? mine.note ?? '' : note;
  const options: { id: Pick; label: string }[] = [{ id: 'a', label: p.step.a }, { id: 'b', label: p.step.b }];

  const seal = (): void => {
    if (!pick || !guess) return;
    const text = note.trim();
    p.onSeal(pick, { prediction: guess, ...(text ? { note: text } : {}) });
  };
  const unseal = async (): Promise<void> => {
    if (mine?.answer) { setPick(mine.answer); setGuess(mine.prediction); setNote(mine.note ?? ''); }
    try {
      await sealed.unseal();
      p.onUnsealed();
    } catch (err) {
      const code = err instanceof PartyError ? err.code : '';
      toast(code === 'offline' ? 'That needs a connection. Try again in a moment.' : 'Sealed for good. They have answered too.', { tone: 'warn' });
    }
  };

  const body = (
    <>
      <PromptCard eyebrow="Rather…" text={p.step.lead ?? NO_LEAD} size="md" />
      <ChoiceRow<Pick> layout="stack" options={options} value={shownPick} onPick={setPick} disabled={Boolean(mine)} />
      {skipped ? <p className="text-center text-[0.9375rem] text-ink-2">You let this one swim by.</p> : null}
      {shownPick ? (
        <Slide>
          {mine
            ? <p className="text-[0.9375rem] leading-snug text-ink-2">Your guess for {nameOf(other)}: <b className="text-ink">{shownGuess ? p.step[shownGuess] : 'none'}</b></p>
            : <PredictRow<Pick> label={`And ${nameOf(other)}?`} options={options} value={shownGuess} onPick={setGuess} />}
        </Slide>
      ) : null}
      {shownPick && shownGuess ? (
        <Slide>
          {mine
            ? shownNote ? <p className="text-[0.9375rem] leading-snug text-ink-2">Because: <span className="text-ink">{shownNote}</span></p> : null
            : <BecauseInput value={note} onChange={setNote} max={NOTE_MAX} placeholder="because… (optional)" label="Because (optional)" />}
        </Slide>
      ) : null}
    </>
  );

  const footer = mine ? (
    <SealButton ready sealed onSeal={() => {}} onUnseal={sealed.canUnseal ? () => void unseal() : undefined}
      labels={{ sealed: sealed.canUnseal ? 'Sealed' : 'Sealed for good.' }} />
  ) : (
    <>
      <SealButton ready={Boolean(pick && guess)} sealed={false} onSeal={seal}
        labels={{ notReady: pick ? `Now guess what ${nameOf(other)} picks` : 'Pick one to begin' }} />
      <Button variant="ghost" block className="mt-1" onClick={() => p.onSeal(null)}>Skip</Button>
    </>
  );
  return { body, footer };
}
