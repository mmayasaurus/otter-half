// The line between the meters and the board: the round, a replay or skip button, and when the row drifts.
import { FastForward, RotateCcw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { CurrentMarker, type CurrentSpec } from '@/kits/arcade-seaglass-kit';
import { strip } from '../content';

export function TurnStrip({ round, current, currentIn, calm, action }: {
  round: number;
  current: CurrentSpec | undefined;
  currentIn: number;
  calm: boolean;
  action: { kind: 'skip' | 'replay'; label: string; run: () => void } | null;
}) {
  const Icon = action?.kind === 'skip' ? FastForward : RotateCcw;
  return (
    <div className="flex h-11 items-center gap-2" data-testid="tot-strip">
      <span className="relative min-w-0 flex-1 overflow-hidden font-display text-base font-semibold leading-tight" data-testid="tot-round">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={round} className="block"
            initial={calm ? { opacity: 0 } : { y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={calm ? { opacity: 0 } : { y: -18, opacity: 0 }}
            transition={{ duration: calm ? 0.12 : 0.28 }}
          >
            {strip.round(round)}
          </motion.span>
        </AnimatePresence>
      </span>
      {action && (
        <button
          type="button" onClick={action.run} aria-label={action.label} title={action.label} data-testid={`tot-${action.kind}`}
          className="inline-flex h-11 min-w-11 flex-none items-center justify-center gap-1.5 rounded-pill bg-surface-2 px-3 text-sm font-bold text-ink outline-none focus-visible:ring-4 focus-visible:ring-primary/50"
        >
          <Icon size={18} aria-hidden="true" />
          {action.kind === 'skip' && <span>{strip.skip}</span>}
        </button>
      )}
      {current && <CurrentMarker spec={current} movesUntil={currentIn} />}
    </div>
  );
}
