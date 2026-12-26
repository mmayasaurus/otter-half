// One question: about me, then my guess (Both Ways). And the last look before the bubble is sealed.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { PencilLine } from 'lucide-react';
import { sfx } from '@/core/fx';
import { Button, Card, ListRow, toast } from '@/core/ui';
import { usePartnerState } from '@/kits/party-play-kit';
import { BecauseInput, ChoiceRow, PredictRow, PromptCard, SealButton, SessionShell } from '@/kits/party-stage-kit';
import type { Who } from '@/kits/party-stage-kit';
import { areaOf } from '../areas';
import { quietly, saveDraft } from '../commit';
import { QuestionMenu } from '../components/QuestionMenu';
import { cardArea } from '../decks';
import { OPTS, optionLabels, pickLabel } from '../rules';
import { ANSWER_MAX, OTHER_LABEL } from '../types';
import type { AnyOpt, KyCard, KyDraft, KyPick, OptId } from '../types';
import type { RoundData } from '../useRound';

export const NOTE_MAX = 80;
export const titleOf = (family: 'me' | 'us'): string => (family === 'me' ? 'Both Ways' : 'About Us');

interface Sheet { opt?: OptId; other: string; note: string; guess?: AnyOpt }
const sheetOf = (d: KyDraft | undefined): Sheet => ({
  opt: d?.answer && d.answer.opt !== 'other' ? d.answer.opt : undefined, other: d?.answer?.opt === 'other' ? d.answer.text ?? '' : '',
  note: d?.note ?? '', guess: d?.prediction?.opt,
});
function answerOf(s: Sheet): KyPick | null {
  if (s.other.trim()) return { opt: 'other', text: s.other.trim() };
  return s.opt ? { opt: s.opt } : null;
}
/** What to keep; undefined while nothing has been picked. */
function draftOf(s: Sheet): KyDraft | undefined {
  const answer = answerOf(s);
  if (!answer) return undefined;
  const note = s.note.trim();
  return { answer, ...(s.guess ? { prediction: { opt: s.guess } } : {}), ...(note ? { note } : {}) };
}

export function AnswerView({ round, step, partner, notice, onExit, onKeep, onSeal }: {
  round: RoundData; step: number; partner: Who;
  /** "Bubble ready": something popped while this question was open. */
  notice?: () => void;
  onExit: () => void;
  /** The question is finished and kept in my drafts. */
  onKeep: () => void;
  /** Live pace: seal this question now. */
  onSeal: (draft: KyDraft) => void;
}): JSX.Element {
  const { family, live, pair, view } = round;
  const card = round.card(step)!;
  const source = round.session?.steps[step]?.source;
  const [sheet, setSheet] = useState<Sheet>(() => sheetOf(round.drafts.get(step)));
  const [part, setPart] = useState<'mine' | 'guess'>('mine');
  const { state, touch } = usePartnerState(round.id, step);
  const heading = useRef<HTMLHeadingElement>(null);
  const answered = answerOf(sheet) !== null;
  const { id } = round;
  const me = pair.me;

  const change = (patch: Partial<Sheet>) => { setSheet((s) => ({ ...s, ...patch })); touch(); };

  // Kept as I go, so a reload or another of my devices finds the same place. Typing settles for a moment first.
  const latest = useRef(sheet);
  latest.current = sheet;
  const dirty = useRef(false);
  const first = useRef(true);
  const flush = useCallback(() => {
    const d = draftOf(latest.current);
    if (dirty.current && d) quietly(saveDraft(id, me, step, d));
    dirty.current = false;
  }, [id, me, step]);
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    dirty.current = true;
    const t = setTimeout(flush, 350);
    return () => clearTimeout(t);
  }, [sheet, flush]);

  const moved = useRef(false);
  useEffect(() => { if (moved.current) heading.current?.focus(); moved.current = true; }, [part]);

  const last = family === 'us' || part === 'guess';
  const complete = answered && (family === 'us' || sheet.guess !== undefined);
  const finish = () => {
    const d = draftOf(sheet);
    if (!d || !complete) return;
    if (view.perStep) { dirty.current = false; onSeal(d); return; }
    dirty.current = true;
    flush();
    sfx.play('tap');
    onKeep();
  };
  const skip = () => {
    dirty.current = false;
    toast('Skipped. Plenty more in the sea.');
    if (view.perStep) onSeal({ answer: null });
    else { quietly(saveDraft(id, me, step, { answer: null })); onKeep(); }
  };

  const labels = optionLabels(card, pair.names);
  const bottle = source === 'custom';
  const seal = <SealButton ready={complete} sealed={false} onSeal={finish} labels={{ seal: 'Seal', notReady: part === 'guess' ? 'Pick your guess' : 'Pick your answer' }} />;
  const footer = part === 'mine' ? (
    <div className="flex items-center gap-2">
      <Button variant="ghost" size="lg" onClick={skip}>Skip</Button>
      <div className="min-w-0 flex-1">
        {last && view.perStep ? seal : <Button size="lg" block disabled={!answered} onClick={() => { if (last) finish(); else { dirty.current = true; flush(); setPart('guess'); } }}>Next</Button>}
      </div>
    </div>
  ) : (
    <div className="flex items-center gap-2">
      <Button variant="ghost" size="lg" onClick={() => setPart('mine')}>Back</Button>
      <div className="min-w-0 flex-1">{view.perStep ? seal : <Button size="lg" block disabled={!complete} onClick={finish}>Next</Button>}</div>
    </div>
  );

  return (
    <SessionShell title={titleOf(family)} step={Math.max(0, live.indexOf(step))} steps={live.length} me={round.me} partner={partner} partnerState={state} onExit={() => { flush(); onExit(); }}
      menu={<QuestionMenu family={family} sessionId={id} step={step} cardId={card.id} canSetAside />} footer={footer}>
      {notice ? <Button variant="secondary" block icon="🫧" onClick={() => { flush(); notice(); }}>Bubble ready</Button> : null}
      <h2 ref={heading} tabIndex={-1} className="text-center font-display text-[1.1875rem] font-semibold outline-none" data-part={part}>
        {family === 'us' ? 'About the two of you' : part === 'mine' ? 'About you' : `Your guess for ${partner.name}`}
      </h2>
      <PromptCard key={part} text={card.text} size={part === 'mine' ? 'lg' : 'md'} depth={card.depth}
        eyebrow={bottle ? 'A bottle washed up' : areaOf(cardArea(card)).title} note={bottle && part === 'mine' ? 'Answer it for yourself.' : undefined} />
      {part === 'mine' ? (
        <>
          <ChoiceRow<OptId> layout="stack" options={labels.map((label, i) => ({ id: OPTS[i]!, label }))} value={sheet.opt} onPick={(opt) => change({ opt, other: '' })}
            allowOther={{ value: sheet.other, onChange: (other) => change(other ? { other, opt: undefined } : { other }), label: `${OTHER_LABEL}: type it`, placeholder: 'In your own words', max: ANSWER_MAX }} />
          {answered ? <BecauseInput value={sheet.note} onChange={(note) => change({ note })} placeholder="Add a note, if you like" max={NOTE_MAX} /> : null}
        </>
      ) : (
        <PredictRow<AnyOpt> label={`Your guess for ${partner.name}`} value={sheet.guess} onPick={(guess) => change({ guess })}
          options={[...labels.map((label, i) => ({ id: OPTS[i] as AnyOpt, label })), { id: 'other', label: OTHER_LABEL }]} />
      )}
    </SessionShell>
  );
}

export function ReviewView({ round, partner, onExit, onEdit, onSeal }: { round: RoundData; partner: Who; onExit: () => void; onEdit: (step: number) => void; onSeal: () => void }): JSX.Element {
  const { live, drafts, pair, family } = round;
  const { state } = usePartnerState(round.id);
  const line = (card: KyCard, d: KyDraft | undefined): string => {
    if (!d?.answer) return 'Skipped';
    const mine = `You: ${pickLabel(card, d.answer, pair.names)}`;
    return family === 'me' && d.prediction ? `${mine} · Your guess: ${pickLabel(card, d.prediction, pair.names)}` : mine;
  };
  return (
    <SessionShell title={titleOf(family)} me={round.me} partner={partner} partnerState={state} onExit={onExit}
      footer={<SealButton ready sealed={false} onSeal={onSeal} labels={{ seal: 'Seal the bubble' }} />}>
      <div className="text-center">
        <h2 className="font-display text-[1.375rem] font-semibold">One last look</h2>
        <p className="mt-1 text-ink-2">Tap a row to change it. Nothing shows until you have both sealed.</p>
      </div>
      <Card padded={false}>
        {live.map((step) => {
          const card = round.card(step)!;
          return <ListRow key={step} title={card.text} subtitle={line(card, drafts.get(step))} clamp={false} trailing={<PencilLine size={18} aria-hidden="true" className="text-ink-3" />} onClick={() => onEdit(step)} />;
        })}
      </Card>
    </SessionShell>
  );
}
