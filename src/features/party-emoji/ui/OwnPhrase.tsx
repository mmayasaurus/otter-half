import { useState } from 'react';
import { usePartner } from '@/core/sdk';
import { Button, Sheet, TextField } from '@/core/ui';
import { PHRASE_MAX } from '../config';
import { phraseProblems } from '../logic/compose';

/** A phrase of one's own, worth 2 (spec 3.2). */
export function OwnPhrase({ open, onClose, onUse }: { open: boolean; onClose(): void; onUse(text: string): void }) {
  const partner = usePartner();
  const [text, setText] = useState('');
  const problem = text.trim() ? phraseProblems(text)[0] : undefined;
  const ready = text.trim() !== '' && !problem;
  const use = (): void => {
    if (!ready) return;
    onUse(text);
    setText('');
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Your own phrase" description="Worth 2. No emoji are off the table."
      footer={<Button block size="lg" disabled={!ready} onClick={use}>Spell it in emoji</Button>}>
      <form onSubmit={(e) => { e.preventDefault(); use(); }}>
        <TextField autoFocus label="The phrase" value={text} onChange={setText} maxLength={PHRASE_MAX} error={problem} autoCapitalize="none" autoComplete="off" enterKeyHint="done"
          hint={`One to five words ${partner?.name ?? 'your partner'} could get.`} />
      </form>
    </Sheet>
  );
}
