import { useState } from 'react';
import { now } from '@/core/sdk';
import { Button, Card, OtterAvatar } from '@/core/ui';
import { LexiconError, useLexicon } from '@/kits/word-kit';
import type { Word } from '@/kits/word-kit';
import { copy } from './copy';
import { useKitPeople } from './owner';
import { toastStore } from './toast';
import { askState } from './vouch';
import type { AskState } from './vouch';
import { WordRow } from './WordRow';

export interface VouchPromptProps {
  word: Word;
  moduleId: string;
  onDone?: () => void;
  /** an inline card instead of sheet content */
  compact?: boolean;
}

function lineFor(state: AskState, partner: string, justAsked: boolean): string {
  if (justAsked && (state.state === 'pending' || state.state === 'askable')) return copy.vouch.asked(partner);
  switch (state.state) {
    case 'askable':
      return copy.vouch.ask;
    case 'pending':
      return copy.vouch.pending(partner);
    case 'yours':
      return copy.vouch.yours(partner);
    case 'declined':
      return copy.vouch.declined(state.byMe ? copy.vouch.you : partner, state.days);
    case 'full':
      return copy.vouch.full(partner);
    case 'no-partner':
      return copy.vouch.noPartner;
    case 'vouched':
      return copy.vouch.vouched;
  }
}

/** Asks your partner whether a word counts. Always says something useful, whatever the word's history. */
export function VouchPrompt({ word, moduleId, onDone, compact }: VouchPromptProps) {
  const { me, partner } = useKitPeople();
  const { entries, ask } = useLexicon();
  const [justAsked, setJustAsked] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const name = partner?.name ?? 'your partner';
  const state = askState(word, { entries, meId: me?.id ?? '', hasPartner: partner !== null && me !== null, nowMs: now() });
  const canAsk = state.state === 'askable' && !justAsked;

  const send = async () => {
    setFailed(null);
    try {
      const outcome = await ask(word, moduleId);
      if (outcome !== 'asked') return; // the live entry already explains itself
      setJustAsked(true);
      toastStore.show({ kind: 'vouch', text: copy.vouch.askedToast(name, word) });
    } catch (error) {
      // word-kit's own limits can be reached from another phone between two renders.
      if (error instanceof LexiconError && error.code === 'too-many-pending') setFailed(copy.vouch.full(name));
      else setFailed(copy.vouch.failed);
    }
  };

  const body = (
    <div className={`flex flex-col items-center gap-4 text-center ${compact ? '' : 'pt-2 pb-1'}`}>
      <div className="w-full max-w-sm">
        <WordRow length={Math.min(15, Math.max(2, word.length))} letters={[...word]} size={compact ? 'sm' : 'md'} />
      </div>
      {!compact && partner && <OtterAvatar look={partner.otter} size={72} mood={justAsked || state.state === 'vouched' ? 'happy' : 'calm'} />}
      <p className="text-ink" role="status">{failed ?? lineFor(state, name, justAsked)}</p>
      {canAsk ? (
        <Button block={!compact} onClick={send}>{copy.vouch.askButton(name)}</Button>
      ) : (
        onDone && <Button block={!compact} variant="secondary" onClick={onDone}>{copy.vouch.done}</Button>
      )}
    </div>
  );
  return compact ? <Card>{body}</Card> : body;
}
