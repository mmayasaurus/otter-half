// "Holding your spot" (spec 4.10): the partner dropped out of a live round. Nobody is ever scored for that.
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Button, OtterAvatar, ProgressRing } from '@/core/ui';
import { copy } from '../copy';
import { GRACE_MS } from '../logic/link';
import type { HoldingYourSpotProps } from '../types';
import { Zs } from './art';
import { nameOf, useCalm, usePeople } from './common';

/** Overlay for a paused live round: a grace ring first, then three ways on. Fills its nearest positioned parent. */
export function HoldingYourSpot({
  status, awayReason = 'silent', graceMs = GRACE_MS, finished = false, soloRuns = true,
  onKeepWaiting, onContinueSolo, onSaveForLater,
}: HoldingYourSpotProps) {
  const { partner } = usePeople();
  const name = nameOf(partner);
  const calm = useCalm();
  const [round, setRound] = useState(0);
  const [left, setLeft] = useState(graceMs);
  const away = status === 'partner-away';

  useEffect(() => {
    if (!away) return undefined;
    const until = performance.now() + graceMs;
    setLeft(graceMs);
    const timer = setInterval(() => {
      const rest = Math.max(0, until - performance.now());
      setLeft(rest);
      if (rest === 0) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [away, round, graceMs]);

  if (!away) return null;
  // Somebody who left on purpose is not about to reappear, so the ways on are there at once.
  const choose = left === 0 || awayReason !== 'silent';
  return (
    <motion.div
      className="absolute inset-0 z-30 flex items-center justify-center bg-scrim p-4 pb-safe-4"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}
      role="status" data-testid="ak-holding"
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-card bg-surface p-5 text-center shadow-pop">
        <span className="relative">
          <ProgressRing label={copy.holding.title(name)} value={choose ? 1 : left} max={choose ? 1 : graceMs} size={116} stroke={6} tone="play">
            <OtterAvatar look={partner?.otter} size={84} mood="sleepy" animated={!calm} />
          </ProgressRing>
          <Zs still={calm} />
        </span>
        <p className="font-display text-xl">{copy.holding.title(name)}</p>
        <p className="text-ink-2">
          {awayReason === 'round-void' ? copy.holding.voided(name) : awayReason === 'left' ? copy.holding.left(name) : copy.holding.silent}
        </p>
        {finished && awayReason !== 'round-void' && <p className="text-balance text-sm text-ink-2">{copy.holding.done(name)}</p>}
        {choose && (
          <div className="mt-1 flex w-full flex-col gap-2">
            <Button
              block variant="primary"
              onClick={() => {
                setRound((n) => n + 1);
                onKeepWaiting();
              }}
            >
              {awayReason === 'round-void' ? copy.holding.again : copy.holding.keep}
            </Button>
            {/* A finished board has nothing to go on with: its score is counted once, or not at all when the game says so. */}
            {!(finished && (awayReason === 'round-void' || !soloRuns)) && (
              <Button block variant="secondary" onClick={onContinueSolo}>{finished ? copy.holding.keepScore : copy.holding.solo}</Button>
            )}
            <Button block variant="ghost" onClick={onSaveForLater}>{copy.holding.save}</Button>
          </div>
        )}
      </div>
    </motion.div>
  );
}
