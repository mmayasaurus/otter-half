// I can see the buoy: one clue of up to five words (spec 3.4).
import { useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Button, Chip, IconButton, Sheet, TextField } from '@/core/ui';
import { SealButton, partySfx } from '@/kits/party-stage-kit';
import { BuoyLine } from '../components/BuoyLine';
import { CLUE_MAX_WORDS } from '../config';
import { GOOD_CLUES } from '../content/lines';
import { cleanClue, clueIssue, countWords } from '../logic/clue';
import type { WaveLine } from '../logic/types';

const FIELD_MAX = 60;

export function useBuoyClue(p: {
  line: WaveLine; target: number | undefined; ours: boolean; start: string; last: boolean; revisiting: boolean;
  onAccept: (clue: string) => void; onPass: () => void; onBack?: () => void;
}): { body: ReactNode; footer: ReactNode } {
  const [text, setText] = useState(p.start);
  /** The very text whose hint has been read. Any edit clears it. */
  const [warned, setWarned] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const { left, right } = p.line;
  const issue = clueIssue(text, left, right);
  const blocked = issue?.hard === true;
  const nudged = issue !== undefined && !issue.hard && warned === text;
  const words = countWords(text);

  const seals = p.last && !p.revisiting;
  /** True when the clue went through; the first press on a soft hint only shows it. */
  const accept = (): boolean => {
    if (blocked) return false;
    if (issue && !nudged) { setWarned(text); return false; }
    p.onAccept(cleanClue(text));
    return true;
  };

  const body = (
    <>
      <div className="flex min-h-11 items-center gap-2">
        {p.onBack ? <IconButton label="Back one line" icon={ChevronLeft} onClick={p.onBack} /> : null}
        <h2 className="min-w-0 flex-1 font-display text-xl font-semibold leading-tight">Your buoy, your clue</h2>
      </div>
      {p.ours ? <div className="-mt-2"><Chip>House rule: from your shared life</Chip></div> : null}
      <BuoyLine left={left} right={right} target={p.target} showRings />
      <p className="-mt-1 px-1 text-sm leading-snug text-ink-2">Only you can see it. Name something that belongs right there.</p>
      <div>
        <TextField label="Your clue" value={text} maxLength={FIELD_MAX} autoComplete="off" enterKeyHint={p.last ? 'done' : 'next'}
          onChange={(v) => { setText(v); setWarned(null); }} onSubmit={() => { if (accept() && seals) partySfx.seal(); }}
          trailing={<span className="nums whitespace-nowrap pr-1 text-sm font-bold text-ink-2">{words} of {CLUE_MAX_WORDS} words</span>}
          error={blocked && issue.hint ? issue.hint : undefined} hint={nudged ? undefined : 'Five words or fewer'} />
        {nudged ? <p role="status" className="mt-2 rounded-control bg-warn-soft px-3.5 py-2.5 text-[0.9375rem] font-semibold leading-snug text-ink">{issue.hint}</p> : null}
      </div>
      <button type="button" onClick={() => setHelp(true)} className="-mt-2 min-h-11 self-start px-1 text-[0.9375rem] font-bold text-ink-2 underline decoration-2 underline-offset-4">What makes a good clue?</button>
      <Sheet open={help} onClose={() => setHelp(false)} title="What makes a good clue?">
        <ul className="flex flex-col gap-3 pb-2">{GOOD_CLUES.map((g) => <li key={g} className="leading-snug">{g}</li>)}</ul>
      </Sheet>
    </>
  );
  const footer = (
    <>
      {/* SealButton stamps and sounds on every press, so it is only there when the press really seals. */}
      {seals && (blocked || !issue || nudged)
        ? <SealButton ready={!blocked} sealed={false} onSeal={accept} labels={{ seal: nudged ? 'Keep it anyway' : 'Seal my clues', notReady: issue?.hint || 'Write a clue first' }} />
        : <Button size="lg" block disabled={blocked} onClick={accept}>{seals ? 'Seal my clues' : nudged ? 'Keep it anyway' : p.revisiting ? 'Save it' : 'Next line'}</Button>}
      <Button variant="ghost" block className="mt-1" onClick={p.onPass}>Pass this line</Button>
    </>
  );
  return { body, footer };
}
