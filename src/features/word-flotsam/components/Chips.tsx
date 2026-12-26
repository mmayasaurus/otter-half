// Who else is on the beach: the partner live, their ghost, or nobody yet.
import { useEffect, useRef } from 'react';
import { pulse, sfx } from '@/core/fx';
import { usePartner, usePresence } from '@/core/sdk';
import { Avatar } from '@/core/ui';
import { GhostBar, ghostAt, type GhostRun } from '@/kits/word-duo-kit';
import { fill, many, PLAY } from '../data/copy';
import type { Tick } from '../hooks/useLiveTicks';
import { useTick } from '../hooks/useTick';
import { CatchFlag } from './art';

export function LiveChip({ tick, done }: { tick: Tick; done: boolean }) {
  const partner = usePartner();
  const box = useRef<HTMLDivElement>(null);
  const { raw, count, caught } = tick;
  useEffect(() => {
    if (raw > 0 && box.current) pulse(box.current);
  }, [raw]);
  useEffect(() => {
    if (caught) sfx.play('notify', { volume: 0.3 });
  }, [caught]);
  if (!partner) return null;
  return (
    <div
      ref={box} className="flex items-center justify-end gap-2" data-testid="live-chip" role="img"
      aria-label={`${partner.name}: ${many(raw, 'point')}, ${many(count, 'word')}${caught ? `, ${PLAY.hasCatch}` : ''}${done ? ', finished' : ''}`}
    >
      <Avatar member={partner} size={36} decorative />
      <p aria-hidden="true">
        <span className="flex items-center gap-1"><span className="nums font-display text-xl leading-none font-bold" data-testid="their-raw">{raw}</span>{caught && <CatchFlag filled size={16} />}</span>
        <span className="text-xs whitespace-nowrap text-ink-2">{done ? 'finished' : many(count, 'word')}</span>
      </p>
    </div>
  );
}

/** Shown under the numbers while a live partner cannot be seen. */
export function Vanishing({ done }: { done: boolean }) {
  const partner = usePartner();
  const { online } = usePresence();
  if (!partner || online || done) return null;
  return <p className="rounded-control bg-surface-2 px-3 py-1 text-center text-sm text-ink-2" role="status">{fill(PLAY.vanished, { partner: partner.name })}</p>;
}

export function PaceChip() {
  return <p className="text-right text-sm leading-tight font-bold text-ink-2">{PLAY.pace}</p>;
}

/** Full width under the numbers, so the little otter has room to swim. */
export function GhostRow({ run, startedAt, seconds, raw }: { run: GhostRun; startedAt: number; seconds: number; raw: number }) {
  const partner = usePartner();
  const at = useTick(250);
  const elapsed = Math.max(0, at - startedAt);
  const flag = ghostAt(run, elapsed).events.some((e) => e.k === 'c');
  const early = run.durationMs < seconds * 1000 - 1500 && elapsed >= run.durationMs;
  useEffect(() => {
    if (flag) sfx.play('notify', { volume: 0.3 });
  }, [flag]);
  const name = fill(PLAY.ghostName, { partner: partner?.name ?? 'Your partner' });
  return (
    <div data-testid="ghost-row" data-flag={flag}>
      <p className="mb-0.5 flex items-center justify-between gap-2 text-sm font-bold text-ink-2">
        <span className="min-w-0 truncate">{name}</span>
        <span className="flex shrink-0 items-center gap-1 text-xs" role="status">{flag && <><CatchFlag filled size={15} /> {PLAY.hasCatch}</>}{early && <span>{flag && '· '}{PLAY.early}</span>}</span>
      </p>
      <GhostBar run={run} elapsedMs={elapsed} myScore={raw} label={name} compact />
    </div>
  );
}
