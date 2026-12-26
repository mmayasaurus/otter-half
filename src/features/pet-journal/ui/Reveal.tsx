// Both sets, opened together: two bundles, one tap, then card by card, and the two about each other at the very end
// (spec 8). With reduced motion the screen shows the plain list instead and this is never mounted.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { Button, Row, Stack } from '@/core/ui';
import { OtterPair } from '@/kits/pet-otter-kit';
import { AboutPair, ThingCard, steps } from './SetCards';
import type { Side } from './SetCards';
import { Basket } from './Basket';

const CARD_MS = 1800;
const HUSH_MS = 500;
export function Reveal({ sides, opener, pearl, onDone }: {
  sides: readonly [Side, Side]; opener: string;
  /** the Pearl came to this phone */
  pearl: boolean; onDone(): void;
}): ReactNode {
  const cards = steps(sides);
  /** −1 tied · 0..n cards turned · n + 1 all of it */
  const [step, setStep] = useState(-1);
  const [byHand, setByHand] = useState(false);
  const final = step > cards.length;
  const scene = useRef<HTMLDivElement>(null);
  const last = useRef<HTMLDivElement>(null);
  const finish = useRef({ pearl, onDone });
  useEffect(() => {
    finish.current = { pearl, onDone };
  });

  useEffect(() => {
    if (step < 0 || final || (byHand && step < cards.length)) return undefined;
    const t = setTimeout(() => setStep((s) => s + 1), step === 0 ? 500 : step === cards.length ? HUSH_MS + 700 : CARD_MS);
    return () => clearTimeout(t);
  }, [step, final, byHand, cards.length]);
  useEffect(() => {
    if (step > 0 && !final) sfx.play('flip', { volume: 0.6 });
    if (step > 0) last.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    if (!final) return;
    celebrate('hearts', { origin: scene.current });
    if (finish.current.pearl) celebrate('pearls');
    haptics.success();
    finish.current.onDone();
  }, [step, final]);

  const untie = (): void => {
    sfx.play('whoosh');
    haptics.light();
    setStep(0);
  };
  return (
    // Somebody moving by keyboard or screen reader sets the pace from then on.
    <div onFocus={(e) => { if (e.target.matches(':focus-visible')) setByHand(true); }}>
      <Stack gap={4}>
        <div ref={scene} className="relative overflow-hidden rounded-card bg-cove-soft pb-3 pt-4 text-center">
          <div className="-mt-8 flex justify-center"><OtterPair scene={final ? 'hug' : 'side-by-side'} size={260} label={final ? 'Your two otters, hugging' : 'Your two otters, side by side'} /></div>
          {step < 0 && <div className="-mt-2 flex justify-center gap-6"><Basket size={92} /><Basket size={92} /></div>}
          <p className="mt-1 px-4 font-display text-xl font-semibold text-ink">{opener}</p>
        </div>
        {step < 0 ? <Button block size="lg" onClick={untie}>Open them</Button> : (
          <div className="grid gap-3" aria-live="polite">
            {cards.slice(0, Math.max(0, step)).map(({ side, index }) => <div key={`${side.by}${index}`} className="rn-unfurl"><ThingCard side={side} index={index} /></div>)}
            {final && <div className="rn-unfurl"><AboutPair sides={sides} /></div>}
            <div ref={last} />
          </div>
        )}
        {!final && (
          <Row gap={2} className="justify-center">
            {step >= 0 && step < cards.length && <Button variant="secondary" onClick={() => setStep((s) => s + 1)}>Next card</Button>}
            <Button variant="ghost" onClick={() => setStep(cards.length + 1)}>Skip</Button>
          </Row>
        )}
      </Stack>
    </div>
  );
}
