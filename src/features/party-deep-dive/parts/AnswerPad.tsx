import { useEffect, useRef, useState } from 'react';
import { MessageCircleHeart } from 'lucide-react';
import { useDoc } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { Button, TextArea } from '@/core/ui';
import { SealButton } from '@/kits/party-stage-kit';
import { bySlot, clearDraft, DRAFTS, saveDraft } from '../data';
import { ANSWER_MAX, COUNTER_FROM, DRAFT_DEBOUNCE_MS } from '../logic/plan';
import type { Draft } from '../logic/plan';

export interface AnswerPadProps {
  sid: string;
  slot: number;
  cardId: string;
  me: Member;
  /** in the same room: saying it comes first */
  together: boolean;
  busy: boolean;
  onTyping: () => void;
  /** null = said out loud */
  onSeal: (text: string | null) => void;
  onSkip: () => void;
}

/** The two ways to answer, and the way past. Give it a key per card. */
export function AnswerPad(p: AnswerPadProps) {
  const { data: draft, loading } = useDoc<Draft>(DRAFTS, bySlot(p.sid, p.slot, p.me.id));
  const usable = draft && (draft.c === undefined || draft.c === p.cardId) ? draft.text : '';
  const [text, setText] = useState<string | null>(loading ? null : usable);
  const [open, setOpen] = useState(!p.together || usable.length > 0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const unsaved = useRef<string | null>(null);

  // The draft may arrive a moment after the card; anything typed by then wins.
  useEffect(() => {
    if (loading || text !== null) return;
    setText(usable);
    if (usable) setOpen(true);
  }, [loading, text, usable]);

  const { sid, slot, me, cardId } = p;
  useEffect(() => {
    const save = (): void => {
      clearTimeout(timer.current);
      const words = unsaved.current;
      unsaved.current = null;
      if (words !== null) void saveDraft(sid, slot, me, words, cardId);
    };
    const hide = (): void => { if (document.visibilityState === 'hidden') save(); };
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); save(); };
  }, [sid, slot, me, cardId]);

  const change = (next: string): void => {
    setText(next);
    p.onTyping();
    unsaved.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (unsaved.current === null) return;
      unsaved.current = null;
      void saveDraft(sid, slot, me, next, cardId);
    }, DRAFT_DEBOUNCE_MS);
  };
  const settle = (): void => { clearTimeout(timer.current); unsaved.current = null; };

  const words = (text ?? '').trim();
  const aloud = (
    <Button variant={p.together ? 'primary' : 'secondary'} size={p.together ? 'lg' : 'md'} block={p.together} className={p.together ? undefined : 'flex-1'}
      icon={<MessageCircleHeart aria-hidden="true" />} disabled={p.busy} onClick={() => { settle(); p.onSeal(null); }}>
      Said it out loud
    </Button>
  );
  const skip = (
    <Button variant="ghost" disabled={p.busy} onClick={() => { settle(); void clearDraft(sid, slot, me); p.onSkip(); }}>Skip</Button>
  );
  const field = (
    <TextArea label="Your answer" hideLabel placeholder="Type as much or as little as you like" value={text ?? ''} onChange={change}
      minRows={2} maxRows={6} maxLength={ANSWER_MAX} showCount={(text ?? '').length >= COUNTER_FROM} />
  );
  const seal = (
    <SealButton ready={words.length > 0 && !p.busy} sealed={false} onSeal={() => { settle(); p.onSeal(words); }}
      labels={{ seal: 'Seal it', notReady: 'Type an answer to seal' }} />
  );

  if (p.together) {
    return (
      <div className="flex flex-col gap-2">
        {aloud}
        {open ? <>{field}{seal}</> : null}
        <div className="flex justify-center gap-2">
          {open ? null : <Button variant="ghost" onClick={() => setOpen(true)}>or type it</Button>}
          {skip}
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {field}
      {seal}
      <div className="flex gap-2">{aloud}{skip}</div>
    </div>
  );
}
