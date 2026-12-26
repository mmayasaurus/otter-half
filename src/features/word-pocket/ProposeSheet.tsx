// Put a word forward (spec 3.3, 4.9). The only place in the Pocket that fetches the dictionary.
import { useEffect, useMemo, useState } from 'react';
import { Button, PartnerGate, Sheet, TextField } from '@/core/ui';
import { VouchPrompt } from '@/kits/word-play-kit';
import { useDictionary } from '@/kits/word-kit';
import { PROPOSAL_LINE, SOLO, copy } from './content';
import { MODULE } from './logic/pocket';
import { planProposal } from './logic/propose';
import { wordPath } from './logic/route';

const TYPED_MAX = 15;
const PAUSE_MS = 250;

function ProposeForm({ onClose }: { onClose: (then?: string) => void }) {
  const { dict, status, retry, lexiconRev } = useDictionary('core');
  const [typed, setTyped] = useState('');
  const [settledOn, setSettledOn] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSettledOn(typed), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [typed]);
  // The Raft's own words live beside the dictionary: their revision says when to look again.
  const plan = useMemo(() => (dict ? planProposal(settledOn, dict) : null), [dict, settledOn, lexiconRev]);
  const asking = plan?.plan === 'ask' && typed === settledOn;
  return (
    <div className="flex flex-col gap-4">
      <TextField
        label={copy.yourWord} value={typed} onChange={setTyped} onSubmit={setSettledOn} maxLength={TYPED_MAX} autoFocus clearable
        autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
      />
      <div role="status" className="min-h-12 text-ink-2">
        {plan && plan.plan !== 'ask' && <p>{PROPOSAL_LINE[plan.plan]}</p>}
        {!plan && <p>{status === 'error' ? copy.fetchFailed : copy.fetching}</p>}
      </div>
      {!plan && status === 'error' && <Button variant="secondary" onClick={retry}>{copy.tryAgain}</Button>}
      {plan?.plan === 'vouched' && <Button variant="secondary" onClick={() => onClose(wordPath(plan.word))}>{copy.seeWord}</Button>}
      {asking && <VouchPrompt key={plan.word} word={plan.word} moduleId={MODULE} compact onDone={() => onClose()} />}
    </div>
  );
}

export function ProposeSheet({ open, onClose }: { open: boolean; onClose: (then?: string) => void }) {
  return (
    <Sheet open={open} onClose={() => onClose()} title={copy.putForward}>
      <PartnerGate title={SOLO.gateTitle} body={SOLO.gateBody} compact><ProposeForm onClose={onClose} /></PartnerGate>
    </Sheet>
  );
}
