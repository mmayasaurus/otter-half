// The end of a match (spec 3.5): the last pearl drifts out first, then the card rises with everything on it at once.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { celebrate, sfx } from '@/core/fx';
import { Badge, Button, Card, Currency, OtterAvatar } from '@/core/ui';
import type { OtterLook } from '@/core/sdk';
import { useCalmEffects } from '@/kits/arcade-board-kit';
import type { RewardGrant } from '@/kits/arcade-kit';
import { copy } from '../content/copy';
import type { Look } from '../content/looks';
import { SLOW_MS } from '../logic/game';
import { PearlIcon } from './PearlIcon';

const SKIP_AFTER_MS = 300;
const TAP_GUARD_MS = 250;

/** False until the last pearl has drifted out, or somebody taps after the first moment. */
export function useDriftOut(over: boolean): { shown: boolean; skip: () => void } {
  const calm = useCalmEffects();
  const [shown, setShown] = useState(false);
  const since = useRef(0);
  useEffect(() => {
    if (!over) {
      setShown(false);
      return undefined;
    }
    since.current = performance.now();
    const timer = setTimeout(() => setShown(true), calm ? 500 : SLOW_MS);
    return () => clearTimeout(timer);
  }, [over, calm]);
  return {
    shown: over && shown,
    skip: () => {
      if (performance.now() - since.current >= SKIP_AFTER_MS) setShown(true);
    },
  };
}

export interface ResultButton { label: string; onClick: () => void; id: string; loading?: boolean }

export interface VolleyResultProps {
  headline: string;
  /** "7 – 5", or the number of returns. */
  big: string;
  unit?: string;
  lines: string[];
  otters: ReadonlyArray<OtterLook | null>;
  look: Look;
  /** Undefined while the rewards are still on their way. */
  grants?: RewardGrant[];
  record?: boolean;
  note?: string;
  children?: ReactNode;
  buttons: readonly ResultButton[];
}

export function VolleyResult({ headline, big, unit, lines, otters, look, grants, record = false, note, children, buttons }: VolleyResultProps) {
  const calm = useCalmEffects();
  const born = useRef(Infinity);
  useEffect(() => {
    born.current = performance.now();
  }, []);
  useEffect(() => {
    if (!record) return;
    celebrate('pearls');
    sfx.play('levelup');
  }, [record]);
  // A thumb that is still batting must not press a button that has only just appeared under it.
  const guarded = (run: () => void) => (): void => {
    if (performance.now() - born.current >= TAP_GUARD_MS) run();
  };
  const shells = (grants ?? []).reduce((n, g) => n + g.shells, 0);
  const pearls = (grants ?? []).reduce((n, g) => n + g.pearls, 0);
  return (
    <motion.div
      className="absolute inset-0 z-20 flex touch-auto items-end justify-center overflow-y-auto bg-scrim p-4 pb-6 sm:items-center"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}
    >
      <motion.div
        className="my-auto w-full max-w-sm" initial={calm ? { opacity: 0 } : { y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
        transition={calm ? { duration: 0.15 } : { type: 'spring', stiffness: 380, damping: 30 }}
      >
        <Card tone="play" padded="lg" data-testid="pv-result">
          <div className="flex flex-col items-center gap-2 text-center">
            <div className="flex items-end justify-center gap-1" aria-hidden="true">
              <OtterAvatar look={otters[0]} size={72} mood="excited" />
              <span className="mb-3"><PearlIcon look={look} size={record ? 48 : 34} /></span>
              <OtterAvatar look={otters[1]} size={72} mood="excited" />
            </div>
            <div role="status" className="flex flex-col items-center gap-1">
              <h2 className="font-display text-2xl leading-tight" data-testid="pv-headline">{headline}</h2>
              <p className="font-display text-5xl leading-none text-tone nums" data-testid="pv-big">
                {big}{unit && <span className="ml-2 text-xl">{unit}</span>}
              </p>
            </div>
            {lines.map((line) => <p key={line} className="text-ink-2">{line}</p>)}
            {children}
            <div className="flex min-h-8 flex-wrap items-center justify-center gap-2" data-testid="pv-rewards">
              {shells > 0 && <Currency kind="shells" amount={shells} signed pill />}
              {pearls > 0 && <Currency kind="pearls" amount={pearls} signed pill />}
            </div>
            {note && <Badge tone="neutral">{note}</Badge>}
          </div>
          <div className="mt-3 flex flex-col gap-2">
            {buttons.map((b, i) => (
              <Button
                key={b.id} block size={i === 0 ? 'lg' : 'md'} variant={i === 0 ? 'primary' : i === buttons.length - 1 ? 'ghost' : 'secondary'}
                loading={b.loading} onClick={guarded(b.onClick)} data-testid={`pv-${b.id}`}
              >
                {b.label}
              </Button>
            ))}
          </div>
        </Card>
      </motion.div>
    </motion.div>
  );
}

/** Lies over the court while the last pearl drifts out. */
export function SkipLayer({ onSkip }: { onSkip: () => void }) {
  return <button type="button" className="absolute inset-0 z-10" aria-label={copy.result.skip} onPointerDown={onSkip} onClick={onSkip} />;
}
