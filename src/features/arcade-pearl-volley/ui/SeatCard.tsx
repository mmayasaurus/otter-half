// Before a match on one phone (spec 3.3): the far player's end is upside down, because that is where they sit.
import { ArrowDownUp, Waves } from 'lucide-react';
import { OtterAvatar, Button, Card, Screen, cx } from '@/core/ui';
import type { OtterLook } from '@/core/sdk';
import type { ComfortLevel } from '@/kits/arcade-kit';
import { MODES, copy } from '../content/copy';
import { PADDLE_WIDTH } from '../logic/tuning';
import type { LocalMode } from '../logic/types';

export const LEVEL_NAME: Readonly<Record<ComfortLevel, string>> = { calm: 'Calm', rolling: 'Rolling', choppy: 'Choppy' };
const NEXT: Readonly<Record<ComfortLevel, ComfortLevel>> = { calm: 'rolling', rolling: 'choppy', choppy: 'calm' };

/** A float drawn as wide as it plays, next to its name. */
export function FloatChip({ level, color }: { level: ComfortLevel; color: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-2 rounded-pill border border-ink" style={{ width: PADDLE_WIDTH[level] / 2, background: color }} aria-hidden="true" />
      {LEVEL_NAME[level]}
    </span>
  );
}

export interface Sitter { name: string; otter: OtterLook | null; color: string; level: ComfortLevel }

function End({ sitter, turned, onLevel, id }: { sitter: Sitter; turned: boolean; onLevel: (level: ComfortLevel) => void; id: string }) {
  return (
    <div className={cx('flex flex-1 flex-col items-center justify-center gap-2 py-3', turned && 'rotate-180')} data-testid={`pv-end-${id}`}>
      <OtterAvatar look={sitter.otter} size={96} mood="happy" />
      <p className="max-w-full truncate font-display text-xl leading-tight">{sitter.name}</p>
      <button
        type="button" onClick={() => onLevel(NEXT[sitter.level])} data-testid={`pv-chip-${id}`}
        aria-label={copy.seat.chip(sitter.name, LEVEL_NAME[sitter.level])}
        className="flex min-h-11 items-center gap-2 rounded-pill border border-line-strong bg-surface px-4 font-bold"
      >
        <Waves size={18} className="text-tone" aria-hidden="true" />
        <FloatChip level={sitter.level} color={sitter.color} />
      </button>
    </div>
  );
}

export interface SeatCardProps {
  mode: LocalMode;
  far: Sitter;
  near: Sitter;
  onFar: (level: ComfortLevel) => void;
  onNear: (level: ComfortLevel) => void;
  onSwap: () => void;
  onPlay: () => void;
  onBack: () => void;
}

export function SeatCard({ mode, far, near, onFar, onNear, onSwap, onPlay, onBack }: SeatCardProps) {
  return (
    <Screen title={MODES[mode].title} tone="play" back={onBack}>
      <Card tone="play" className="mt-3 flex min-h-[27rem] flex-col items-stretch" data-testid="pv-seat-card">
        <End sitter={far} turned onLevel={onFar} id="far" />
        <div className="flex items-center gap-3">
          <Button size="lg" className="flex-1" onClick={onPlay} data-testid="pv-play">{copy.seat.play}</Button>
          <Button size="lg" variant="secondary" icon={ArrowDownUp} onClick={onSwap} data-testid="pv-swap">{copy.seat.swap}</Button>
        </div>
        <End sitter={near} turned={false} onLevel={onNear} id="near" />
      </Card>
      <p className="mt-4 text-center text-ink-2">{copy.seat.note}</p>
    </Screen>
  );
}
