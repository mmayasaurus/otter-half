// What is typed so far, and the row of buttons under the ring.
import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import { Delete, Shuffle, Sprout } from 'lucide-react';
import { haptics, shake } from '@/core/fx';
import { Button, IconButton } from '@/core/ui';
import { WordToastHost } from '@/kits/word-play-kit';
import { copy } from '../data/copy';

export function EntryLine({ value, heart, shakeKey, spoken }: { value: string; heart: string; shakeKey: number; spoken: string }) {
  const line = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (shakeKey > 0) shake(line.current);
  }, [shakeKey]);
  return (
    <div className="relative">
      <WordToastHost />
      <div ref={line} className="wan-entry font-display" style={{ '--n': Math.max(12, value.length) } as CSSProperties} data-testid="entry">
        <span className="sr-only" aria-live="polite">{copy.entryLabel(value)}</span>
        {value === '' ? (
          <span className="text-lg text-ink-3" aria-hidden="true">{copy.emptyEntry}</span>
        ) : (
          <span aria-hidden="true" className="wan-typed">
            {[...value].map((ch, i) => (
              <span key={i} data-heart={ch === heart ? 'true' : undefined}>{ch.toUpperCase()}</span>
            ))}
          </span>
        )}
      </div>
      <p className="sr-only" role="status">{spoken}</p>
    </div>
  );
}

const HOLD_MS = 500;

export interface PlayButtonsProps {
  canAdd: boolean;
  unpacking: boolean;
  onDelete: () => void;
  onClear: () => void;
  onSway: () => void;
  onAdd: () => void;
  bud?: { label: string; left: number; enabled: boolean; onPress: () => void };
}

export function PlayButtons({ canAdd, unpacking, onDelete, onClear, onSway, onAdd, bud }: PlayButtonsProps) {
  const hold = useRef<{ timer: ReturnType<typeof setTimeout>; done: boolean } | null>(null);
  const release = (): void => clearTimeout(hold.current?.timer);
  useEffect(() => release, []);
  return (
    <div className="flex items-center gap-2">
      <IconButton
        size="lg" variant="soft" label={copy.delete} icon={Delete} title={copy.deleteHint}
        onPointerDown={() => {
          const press = { done: false, timer: setTimeout(() => {
            press.done = true;
            haptics.medium();
            onClear();
          }, HOLD_MS) };
          hold.current = press;
        }}
        onPointerUp={release} onPointerLeave={release} onPointerCancel={release}
        onContextMenu={(e) => e.preventDefault()}
        onClick={() => {
          if (hold.current?.done) hold.current = null; // the long press already cleared everything
          else onDelete();
        }}
      />
      <IconButton size="lg" variant="soft" label={copy.sway} icon={Shuffle} title={copy.swayHint} onClick={onSway} />
      {bud && (
        <IconButton size="lg" variant="tone" label={bud.label} title={bud.label} disabled={!bud.enabled} onClick={bud.onPress}>
          <span className="flex items-center" aria-hidden="true"><Sprout size={22} /><small className="text-sm font-bold tabular-nums">{bud.left}</small></span>
        </IconButton>
      )}
      <Button size="lg" className="min-w-0 flex-1" disabled={!canAdd && !unpacking} loading={false} onClick={onAdd} data-testid="add">
        {unpacking ? <span className="wan-unpack text-sm">{copy.unpacking}</span> : copy.add}
      </Button>
    </div>
  );
}
