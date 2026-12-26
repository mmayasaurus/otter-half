// The right-hand corner of the play screen: the partner live, their ghost, or nobody yet.
import { useEffect, useRef } from 'react';
import { pulse } from '@/core/fx';
import { usePartner, usePresence } from '@/core/sdk';
import { Avatar } from '@/core/ui';
import { GhostBar, type GhostRun } from '@/kits/word-duo-kit';
import { many } from '../data/copy';
import { useTick } from '../hooks/useTick';

export function LiveChip({ raw, count, done }: { raw: number; count: number; done: boolean }) {
  const partner = usePartner();
  const { online } = usePresence();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (raw > 0 && box.current) pulse(box.current);
  }, [raw]);
  if (!partner) return null;
  if (!online && !done) return <p className="text-xs leading-tight text-ink-2" role="status">{partner.name} slipped out of sight. The clock keeps going.</p>;
  return (
    <div ref={box} className="flex items-center justify-end gap-2" data-testid="live-chip" aria-label={`${partner.name}: ${many(raw, 'point')}, ${many(count, 'word')}`}>
      <Avatar member={partner} size={36} decorative />
      <p aria-hidden="true">
        <span className="nums block font-display text-xl leading-none font-bold" data-testid="their-raw">{raw}</span>
        <span className="text-xs text-ink-2">{done ? 'surfaced' : many(count, 'word')}</span>
      </p>
    </div>
  );
}

export function PaceChip() {
  return <p className="text-right text-sm leading-tight font-bold text-ink-2">You set the pace</p>;
}

/** Full width under the numbers, so the little otter has room to swim. */
export function GhostRow({ run, startedAt, seconds, raw }: { run: GhostRun; startedAt: number; seconds: number; raw: number }) {
  const at = useTick(250);
  const elapsed = Math.max(0, at - startedAt);
  const early = run.durationMs < seconds * 1000 - 1500 && elapsed >= run.durationMs;
  return (
    <div data-testid="ghost-row">
      <GhostBar run={run} elapsedMs={elapsed} myScore={raw} />
      {early && <p className="mt-0.5 text-right text-xs text-ink-2">surfaced early</p>}
    </div>
  );
}
