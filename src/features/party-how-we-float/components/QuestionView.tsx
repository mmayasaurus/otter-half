// One question on screen: the prompt, the input for its form and an optional note. It owns the half-given answer.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { PenLine } from 'lucide-react';
import { NOTE_MAX } from '@/kits/party-play-kit';
import { BecauseInput, ChoiceRow, PromptCard } from '@/kits/party-stage-kit';
import type { Who } from '@/kits/party-stage-kit';
import { Button } from '@/core/ui';
import { OTHER_MAX, answerFrom, rawFrom } from '../logic/input';
import type { InputForm, Raw } from '../logic/input';
import type { FloatAnswer, FuzzyQuiz, Question } from '../types';
import { LineSlider } from './LineSlider';
import { PickThree } from './PickThree';
import { RateGrid } from './RateGrid';

/** A quiz step this app can ask: a question, or one of the two halves of Warm Fuzzies. */
export type Step = { id: string; label: string } & ({ form: 'rate'; quiz: FuzzyQuiz } | { form: 'guess'; quiz: FuzzyQuiz } | { form: 'ask'; q: Question });
export const formOf = (s: Step): InputForm => (s.form === 'ask' ? s.q.form : s.form);

export interface Half { raw: Raw; note: string }
export function halfFrom(a: FloatAnswer | null | undefined, note?: string): Half { return { raw: rawFrom(a), note: note ?? '' }; }
export function given(s: Step, h: Half): { answer: FloatAnswer | null; note?: string } {
  const note = h.note.trim();
  return { answer: answerFrom(formOf(s), h.raw), ...(note ? { note } : {}) };
}

export function QuestionView(p: { step: Step; half: Half; onChange: (h: Half) => void; me: Who; partnerName: string; above?: ReactNode }) {
  const { step, half } = p;
  const { raw } = half;
  const [noting, setNoting] = useState(half.note !== '');
  const set = (patch: Partial<Raw>): void => p.onChange({ ...half, raw: { ...raw, ...patch } });

  if (step.form === 'rate') {
    return (
      <>
        <PromptCard text="How good does each of these feel to receive?" note="All ten can melt you. Leave out any you like." />
        {p.above}
        <RateGrid gestures={step.quiz.gestures} value={raw.rates} onChange={(rates) => set({ rates })} own={raw.own} onOwn={(own) => set({ own })} />
      </>
    );
  }
  if (step.form === 'guess') {
    const text = `Which three do you think melt ${p.partnerName} most?`;
    return <><PromptCard text={text} />{p.above}<PickThree label={text} items={step.quiz.gestures} value={raw.top} ordered={false} onChange={(top) => set({ top })} /></>;
  }
  const { q } = step;
  return (
    <>
      <PromptCard text={q.text} note={q.form === 'rank' ? 'Pick three, favourite first.' : undefined} />
      {p.above}
      {q.form === 'pick' ? (
        <ChoiceRow layout="stack" label={q.text} options={q.options.map((o) => ({ id: o.id, label: o.text }))} value={raw.other ? undefined : raw.opt}
          onPick={(opt) => set({ opt, other: '' })}
          allowOther={{ value: raw.other, onChange: (other) => p.onChange({ ...half, raw: { ...raw, other, ...(other ? { opt: undefined } : {}) } }), label: 'Something else', placeholder: 'In a few words', max: OTHER_MAX }} />
      ) : q.form === 'toss' ? (
        <ChoiceRow layout="two" label={q.text} options={[{ id: 'a', label: q.a.text }, { id: 'b', label: q.b.text }]} value={raw.opt} onPick={(opt) => set({ opt })} />
      ) : q.form === 'slide' ? (
        <div className="rounded-card border-2 border-line bg-surface p-3 shadow-card">
          <LineSlider label={q.text} low={q.low} high={q.high} me={p.me} value={raw.v} onChange={(v) => set({ v })} />
        </div>
      ) : (
        <PickThree label={q.text} items={q.items} value={raw.top} ordered onChange={(top) => set({ top })} />
      )}
      {noting ? (
        <BecauseInput value={half.note} onChange={(note) => p.onChange({ ...half, note })} max={NOTE_MAX} placeholder="Why, or when, or who started it" label="A note, if you like" />
      ) : (
        <Button variant="ghost" icon={PenLine} className="self-start" onClick={() => setNoting(true)}>Add a note</Button>
      )}
    </>
  );
}
