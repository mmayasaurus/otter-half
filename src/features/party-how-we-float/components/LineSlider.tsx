// My own otter on a line between two named ends. A real slider: drag, arrow keys, or the two buttons at the ends.
import { useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { haptics } from '@/core/fx';
import { Button, IconButton, cx } from '@/core/ui';
import { PartnerOtter } from '@/kits/party-stage-kit';
import type { Who } from '@/kits/party-stage-kit';
import { towards } from '../logic/words';

const STEP = 5;
const HANDLE = 48;
const snap = (v: number): number => Math.min(100, Math.max(0, Math.round(v / STEP) * STEP));

export function LineSlider(p: { label: string; low: string; high: string; me: Who; value: number | undefined; onChange: (v: number) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const placed = p.value !== undefined;
  const v = p.value ?? 50;

  const set = (raw: number): void => {
    const next = snap(raw);
    if (Math.floor(next / 25) !== Math.floor(v / 25)) haptics.light();
    if (next !== p.value) p.onChange(next);
  };
  const fromPointer = (e: PointerEvent): void => {
    const box = track.current?.getBoundingClientRect();
    if (box) set(((e.clientX - box.left - HANDLE / 2) / Math.max(1, box.width - HANDLE)) * 100);
  };
  const onKey = (e: KeyboardEvent): void => {
    const to = { ArrowLeft: v - STEP, ArrowDown: v - STEP, ArrowRight: v + STEP, ArrowUp: v + STEP, Home: 0, End: 100, PageDown: v - 25, PageUp: v + 25 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    set(to);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-end justify-between gap-6 px-1 text-[0.9375rem] font-bold leading-snug text-ink">
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{p.low}</span>
        <span className="min-w-0 flex-1 text-right [overflow-wrap:anywhere]">{p.high}</span>
      </div>
      <div className="flex items-center gap-1">
        <IconButton label={`Towards ${p.low}`} icon={ChevronLeft} onClick={() => set(v - STEP)} />
        <div ref={track} className="relative h-16 min-w-0 flex-1 cursor-pointer touch-pan-y select-none"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDragging(true); fromPointer(e); }}
          onPointerMove={(e) => { if (dragging) fromPointer(e); }}
          onPointerUp={() => setDragging(false)} onPointerCancel={() => setDragging(false)}>
          <Rope />
          <div role="slider" tabIndex={0} aria-label={p.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v}
            aria-valuetext={placed ? towards(v, p.low, p.high) : 'Not placed yet'} data-placed={placed} onKeyDown={onKey}
            className="absolute top-1/2 flex items-center justify-center rounded-full"
            style={{ width: HANDLE, height: HANDLE, marginTop: -HANDLE / 2, left: `calc((100% - ${HANDLE}px) * ${v / 100})` }}>
            <span aria-hidden="true" style={{ transform: dragging ? `rotate(${(v - 50) / 6}deg) scale(1.08)` : `rotate(${(v - 50) / 16}deg)` }}
              className={cx('flex rounded-full transition-transform duration-150', placed ? 'opacity-100' : 'opacity-45 outline-2 outline-dashed outline-offset-2 outline-line-strong')}>
              <PartnerOtter who={p.me} size={HANDLE} silent />
            </span>
          </div>
        </div>
        <IconButton label={`Towards ${p.high}`} icon={ChevronRight} onClick={() => set(v + STEP)} />
      </div>
      <Button variant="ghost" size="md" className="self-center" onClick={() => { if (p.value !== 50) p.onChange(50); }} aria-pressed={p.value === 50}>Right in the middle</Button>
    </div>
  );
}

/** The line itself: a rope on the water, the same at both ends. */
export function Rope() {
  return (
    <span aria-hidden="true" className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 items-center">
      <span className="h-3 w-3 flex-none rounded-full border-[3px] border-tone bg-surface" />
      <span className="h-1.5 flex-1 rounded-pill bg-tone/35" />
      <span className="h-3 w-3 flex-none rounded-full border-[3px] border-tone bg-surface" />
    </span>
  );
}
