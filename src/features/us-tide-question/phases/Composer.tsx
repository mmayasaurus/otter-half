// Writing an answer: the kit's input for the question's form, my otter scribbling along, and the words that were
// written for a question the tide has since taken away.
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import { Chip, Row } from '@/core/ui';
import { AnswerInput } from '@/kits/us-prompt-kit';
import type { AnswerValue, Prompt } from '@/kits/us-prompt-kit';
import { WritingOtter } from '../art';
import { LINES } from '../copy';
import { carryWords, fill, validateAnswer } from '../logic';
import { FINISH_MAX, NOTE_MAX, TEXT_MAX } from '../model';
import { useTide } from '../tide';
import type { Draft } from '../useDraft';

const REST_MS = 1200;

type WithNote = Extract<AnswerValue, { form: 'pick-one' | 'this-or-that' | 'slider' | 'emoji' }>;
const takesNote = (v: AnswerValue): v is WithNote => v.form === 'pick-one' || v.form === 'this-or-that' || v.form === 'slider' || v.form === 'emoji';

export function Composer({ prompt, draft, heading, atOnce, arrive }: {
  prompt: Prompt; draft: Draft; heading?: string;
  /** this answer is readable the moment it goes in (it replaces one that was already open), so say so */
  atOnce?: boolean;
  /** opened by a tap further up the page: come into view, ready to type */
  arrive?: boolean;
}): ReactElement {
  const { me, partnerName } = useTide();
  const still = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const kept = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const rest = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [carry, setCarry] = useState<string | null>(null);
  useEffect(() => () => clearTimeout(rest.current), []);
  useEffect(() => {
    if (arrive) root.current?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  }, [arrive, still]);
  // The question can change under someone who is typing: the offer to keep their words must not be off screen.
  const stale = !!draft.stale;
  useEffect(() => {
    if (stale) kept.current?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  }, [stale, still]);

  const onChange = (v: AnswerValue | undefined): void => {
    setBusy(true);
    clearTimeout(rest.current);
    rest.current = setTimeout(() => setBusy(false), REST_MS);
    if (v && carry && takesNote(v) && !v.note) {
      setCarry(null);
      draft.setValue({ ...v, note: carry });
    } else draft.setValue(v);
  };
  const useOld = (): void => {
    const words = draft.stale ?? '';
    const moved = carryWords(prompt.form, words);
    if (!moved) setCarry(Array.from(words).slice(0, NOTE_MAX).join(''));       // becomes the note once something is picked
    draft.dropStale(moved ?? undefined);
  };

  const tooLong = validateAnswer(prompt, draft.value) === 'too-long';
  return (
    <div ref={root} className="flex scroll-my-28 flex-col gap-3">
      <div className="flex items-center gap-3">
        <WritingOtter me={me} busy={busy} />
        <div className="min-w-0">
          <h2 className="text-lg text-ink">{heading ?? 'Your answer'}</h2>
          <p className="text-sm text-ink-2">{atOnce ? fill(LINES.atOnce, { name: partnerName }) : LINES.private}</p>
        </div>
      </div>
      {draft.stale && (
        <div ref={kept} role="group" aria-label={LINES.changed} className="flex scroll-my-28 flex-col gap-2 rounded-control bg-surface-2 px-4 py-3">
          <p className="text-sm font-semibold text-ink">{LINES.changed}</p>
          <p className="line-clamp-2 text-sm text-ink-2 [overflow-wrap:anywhere]">{draft.stale}</p>
          <Row gap={2} wrap><Chip onClick={useOld}>Use it</Chip><Chip onClick={() => draft.dropStale()}>Clear</Chip></Row>
        </div>
      )}
      {carry && <p role="status" className="text-sm font-semibold text-ink-2">{LINES.carry}</p>}
      <AnswerInput prompt={prompt} value={draft.value} onChange={onChange} autoFocus={arrive} />
      {tooLong && (
        <p role="status" className="text-sm font-semibold text-warn">
          {fill(LINES.tooLong, { max: String(prompt.form === 'finish' ? FINISH_MAX : TEXT_MAX) })}
        </p>
      )}
    </div>
  );
}

export const canSeal = (prompt: Prompt, draft: Draft): boolean => validateAnswer(prompt, draft.value) === null;
