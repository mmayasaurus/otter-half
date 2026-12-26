// My clue, their marker, live (spec 3.7). My own otter tries very hard not to give anything away.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { haptics } from '@/core/fx';
import { now } from '@/core/sdk';
import { Button } from '@/core/ui';
import { PartnerOtter, PromptCard, WaitingPanel } from '@/kits/party-stage-kit';
import type { OtterMood, Who } from '@/kits/party-stage-kit';
import { useAwayActions } from '../components/Away';
import { BuoyLine } from '../components/BuoyLine';
import { BANDS, GHOST_STALE_MS, MARK_START, SKIP_AHEAD_MS } from '../config';
import type { Ghost } from '../hooks/useLiveLink';
import { nameOf } from '../hooks/usePair';
import type { WaveLine } from '../logic/types';

const SAY_EVERY_MS = 3000;
const FAR = 30;

export function useBuoyWatch(p: {
  line: WaveLine; index: number; clue: string; target: number | undefined; me: Who; other: Who; ghost: Ghost | null; present: boolean;
  canSkipAhead: boolean; onSkipAhead: () => void;
}): { body: ReactNode; footer: ReactNode } {
  const ghost = p.ghost?.line === p.index ? p.ghost : null;
  const pos = ghost?.pos ?? MARK_START;
  const { target } = p;
  const [waited, setWaited] = useState(false);
  const [, tick] = useState(0);
  const away = useAwayActions(true);

  useEffect(() => {
    const id = setTimeout(() => setWaited(true), SKIP_AHEAD_MS);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    if (!ghost) return undefined;
    const id = setTimeout(() => tick((n) => n + 1), GHOST_STALE_MS + 50); // fades once nothing has moved for a while
    return () => clearTimeout(id);
  }, [ghost]);

  // The marker passes right over the buoy: only this phone feels it.
  const before = useRef(pos);
  useEffect(() => {
    const from = before.current;
    before.current = pos;
    if (target !== undefined && from !== pos && (from - target) * (pos - target) <= 0 && from !== target) haptics.light();
  }, [pos, target]);

  // Spoken at most once every three seconds.
  const [said, setSaid] = useState('');
  const saidAt = useRef(0);
  useEffect(() => {
    if (!ghost) return undefined;
    const id = setTimeout(() => { saidAt.current = now(); setSaid(`${p.other.name}'s marker is at ${ghost.pos}.`); }, Math.max(400, SAY_EVERY_MS - (now() - saidAt.current)));
    return () => clearTimeout(id);
  }, [ghost, p.other.name]);

  const d = target === undefined ? 0 : Math.abs(pos - target);
  const mood: OtterMood = !ghost ? 'idle' : d <= BANDS[1].max ? 'delighted' : d > FAR ? 'curious' : 'idle';
  const stale = !ghost || now() - ghost.at > GHOST_STALE_MS;
  const idle = !p.canSkipAhead;

  const body = (
    <>
      <PromptCard eyebrow="Your clue" text={`“${p.clue}”`} size="md" />
      <BuoyLine left={p.line.left} right={p.line.right} target={target} showRings marker={pos} who={p.other} ghost={ghost && !stale ? 'fresh' : 'stale'} />
      <div className="flex items-center justify-center gap-3">
        <PartnerOtter who={p.me} mood={mood} size={56} silent />
        <div className="min-w-0">
          <p className="font-display text-lg font-semibold leading-tight">Straight face. {p.other.name} is deciding.</p>
          {!ghost ? <p className="mt-0.5 text-sm leading-snug text-ink-2">The marker is resting in the middle.</p> : null}
        </div>
      </div>
      {idle && (waited || !p.present) ? <WaitingPanel headline="Nothing left for you to place. This one pops when it's locked in." actions={away} /> : null}
      <span role="status" className="sr-only">{said}</span>
    </>
  );
  const footer = p.canSkipAhead && (waited || !p.present) ? (
    <>
      {!p.present ? <p className="mb-1 text-center text-sm text-ink-2">No need to wait for {nameOf(p.other)}. The run keeps.</p> : null}
      <Button variant="ghost" size="lg" block onClick={p.onSkipAhead}>Skip ahead to my next marker</Button>
    </>
  ) : null;
  return { body, footer };
}
