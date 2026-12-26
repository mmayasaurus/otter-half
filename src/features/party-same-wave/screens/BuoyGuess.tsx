// Their clue, my marker (spec 3.6). In a live run the other phone watches it move.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { Button, Chip, IconButton } from '@/core/ui';
import { PromptCard, SealButton } from '@/kits/party-stage-kit';
import type { Who } from '@/kits/party-stage-kit';
import { BuoyLine } from '../components/BuoyLine';
import { StepButtons } from '../components/StepButtons';
import { MARK_START } from '../config';
import type { WaveLine } from '../logic/types';

export function useBuoyGuess(p: {
  line: WaveLine; clue: string; ours: boolean; me: Who; giver: Who; start: number | null | undefined; showNumber: boolean;
  /** The seal comes with this lock (whenever-play only). */
  seals: boolean;
  revisiting: boolean;
  onMove?: (pos: number) => void; onLock: (pos: number) => void; onPass: () => void; onBack?: () => void;
}): { body: ReactNode; footer: ReactNode } {
  const [pos, setPos] = useState(p.start ?? MARK_START);
  const move = (to: number): void => { setPos(to); p.onMove?.(to); };
  const lock = (): void => { sfx.play('place'); haptics.medium(); p.onLock(pos); };
  const body = (
    <>
      {p.onBack ? <div className="-mb-3 -mt-2"><IconButton label="Back one line" icon={ChevronLeft} onClick={p.onBack} /></div> : null}
      <PromptCard eyebrow={`${p.giver.name} says`} text={`“${p.clue}”`} size="lg" />
      {p.ours ? <div className="-mt-1"><Chip>From your shared life</Chip></div> : null}
      <BuoyLine left={p.line.left} right={p.line.right} marker={pos} who={p.me} onMarker={move} showNumber={p.showNumber} />
      <StepButtons value={pos} onChange={move} />
      <p className="text-center text-sm leading-snug text-ink-2">Somewhere on this line is the buoy. Drag your flag to where the clue points.</p>
    </>
  );
  const footer = (
    <>
      {p.seals && !p.revisiting
        ? <SealButton ready sealed={false} onSeal={() => p.onLock(pos)} labels={{ seal: 'Lock in and seal' }} />
        : <Button size="lg" block onClick={lock}>Lock in</Button>}
      <Button variant="ghost" block className="mt-1" onClick={p.onPass}>Pass this line</Button>
    </>
  );
  return { body, footer };
}
