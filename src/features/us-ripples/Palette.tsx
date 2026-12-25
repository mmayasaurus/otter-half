// The twelve tiles: nine ripples, two of your own, and my sky. One tap sends.
import { useRef, type PointerEvent, type ReactElement, type ReactNode } from 'react';
import { Ellipsis } from 'lucide-react';
import { haptics } from '@/core/fx';
import { cx } from '@/core/ui';
import { PALETTE_ORDER, RIPPLES } from './catalog';
import { useBigText } from './hooks';
import type { BuiltinKind, CustomRipple } from './types';

const HOLD_MS = 480;

function Tile({ emoji, label, name, dashed, onTap, onHold, corner }: {
  emoji: ReactNode;
  label: string;
  name?: string;
  dashed?: boolean;
  onTap: (el: HTMLButtonElement) => void;
  onHold?: () => void;
  corner?: ReactNode;
}): ReactElement {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const start = useRef({ x: 0, y: 0 });
  const stop = (): void => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const down = (e: PointerEvent): void => {
    held.current = false;
    if (!onHold) return;
    start.current = { x: e.clientX, y: e.clientY };
    timer.current = setTimeout(() => {
      held.current = true;
      haptics.light();
      onHold();
    }, HOLD_MS);
  };
  return (
    <div className="relative">
      <button
        type="button"
        aria-label={name}
        className={cx(
          'flex h-full min-h-[5.25rem] w-full select-none flex-col items-center justify-center gap-1 rounded-card px-1.5 py-2.5 text-center transition-transform duration-150 ease-squish active:scale-95 motion-reduce:transition-none',
          dashed ? 'border-2 border-dashed border-line-strong text-ink-2' : 'bg-surface text-ink shadow-card',
        )}
        style={{ WebkitTouchCallout: 'none' }}
        onPointerDown={down}
        onPointerUp={stop}
        onPointerCancel={stop}
        onPointerLeave={stop}
        onPointerMove={(e) => { if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) stop(); }}
        onContextMenu={(e) => { if (onHold) e.preventDefault(); }}
        onClick={(e) => { if (!held.current) onTap(e.currentTarget); held.current = false; }}
      >
        <span aria-hidden="true" className="text-[1.75rem] leading-none">{emoji}</span>
        <span className="line-clamp-3 text-[0.8125rem] font-bold leading-tight [overflow-wrap:anywhere]">{label}</span>
      </button>
      {corner}
    </div>
  );
}

export function Palette({ custom, onSend, onCustom, onDesign, onSky, onLook, skyGlyph }: {
  custom: Record<1 | 2, CustomRipple | null>;
  onSend: (kind: Exclude<BuiltinKind, 'look'>, el: HTMLButtonElement) => void;
  onCustom: (slot: 1 | 2, el: HTMLButtonElement) => void;
  onDesign: (slot: 1 | 2) => void;
  onSky: () => void;
  onLook: () => void;
  skyGlyph: ReactNode;
}): ReactElement {
  const big = useBigText();
  return (
    <div role="group" aria-label="Send a ripple" className="grid grid-cols-[repeat(auto-fill,minmax(6.125rem,1fr))] gap-2">
      {PALETTE_ORDER.map((kind) => (
        <Tile key={kind} emoji={RIPPLES[kind].emoji} label={RIPPLES[kind].tile} onTap={(el) => (kind === 'look' ? onLook() : onSend(kind, el))} />
      ))}
      {([1, 2] as const).map((slot) => {
        const c = custom[slot];
        if (!c) return <Tile key={slot} dashed emoji="＋" label="Design one" name={`Design your own ripple, slot ${slot}`} onTap={() => onDesign(slot)} />;
        return (
          <Tile
            key={slot} emoji={c.emoji} label={c.label} onTap={(el) => onCustom(slot, el)} onHold={() => onDesign(slot)}
            corner={big ? (
              <button type="button" aria-label={`Edit ${c.label}`} className="absolute right-0 top-0 grid size-11 place-items-center text-ink-2" onClick={() => onDesign(slot)}><Ellipsis className="size-5" aria-hidden="true" /></button>
            ) : undefined}
          />
        );
      })}
      <Tile emoji={skyGlyph} label="My sky" onTap={onSky} />
    </div>
  );
}
