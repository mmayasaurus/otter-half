// Our own keyboard. There is no input element, so the phone's keyboard never opens; a touch anywhere in the
// rectangle goes to the nearest key, and every finger counts.
import { useCallback, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { cx } from '@/core/ui';
import { KEY_ROWS } from '../logic/splashes/thumbType';

export const KEY_H = 52;
export const ROW_GAP = 6;
const KEY_GAP = 4;

/** The key whose centre is nearest to a point in the keyboard's own pixels. Pure. */
export function nearestKey(x: number, y: number, width: number): string {
  const pitch = width / 10;
  let best = 'g';
  let bestD = Infinity;
  KEY_ROWS.forEach((keys, r) => {
    const cy = r * (KEY_H + ROW_GAP) + KEY_H / 2;
    const left = (width - keys.length * pitch) / 2;
    [...keys].forEach((letter, i) => {
      const d = (left + (i + 0.5) * pitch - x) ** 2 + (cy - y) ** 2;
      if (d < bestD) {
        best = letter;
        bestD = d;
      }
    });
  });
  return best;
}

export interface SeaKeysProps { onKey: (letter: string, stamp: number) => void; locked: boolean; hint?: string }

export function SeaKeys({ onKey, locked, hint }: SeaKeysProps) {
  const [down, setDown] = useState<ReadonlyMap<number, string>>(new Map());
  const root = useRef<HTMLDivElement>(null);
  const press = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const box = root.current!.getBoundingClientRect();
    const letter = nearestKey(event.clientX - box.left, event.clientY - box.top, box.width);
    setDown((d) => new Map(d).set(event.pointerId, letter));
    onKey(letter, event.timeStamp);
  }, [onKey]);
  const lift = useCallback((event: PointerEvent<HTMLDivElement>) => setDown((d) => {
    const next = new Map(d);
    next.delete(event.pointerId);
    return next;
  }), []);
  const pressed = [...down.values()];
  return (
    <div
      ref={root} role="group" aria-label="Letter keys" data-testid="sd-keys" data-locked={locked || undefined}
      className={cx('relative flex-none touch-none', locked && 'opacity-50')} style={{ height: 3 * KEY_H + 2 * ROW_GAP }}
      onPointerDown={press} onPointerUp={lift} onPointerCancel={lift} onPointerLeave={lift}
    >
      {KEY_ROWS.map((keys, r) => (
        <div key={keys} className="absolute inset-x-0 flex justify-center" style={{ top: r * (KEY_H + ROW_GAP), height: KEY_H }}>
          {[...keys].map((letter) => {
            const on = pressed.includes(letter);
            return (
              <span key={letter} className="relative" style={{ width: '10%', padding: `0 ${KEY_GAP / 2}px` }} data-key={letter}>
                <span className={cx(
                  'flex h-full items-center justify-center rounded-xl border-b-2 text-xl font-extrabold uppercase shadow-card',
                  on ? 'border-transparent bg-play text-play-ink' : 'border-line-strong bg-(--oh-key) text-ink',
                  hint === letter && !on && 'ring-4 ring-shell',
                )}
                >
                  {letter}
                </span>
                {on && (
                  <span aria-hidden="true" className="pointer-events-none absolute -top-14 left-1/2 z-10 flex size-13 -translate-x-1/2 items-center justify-center rounded-pill bg-play font-display text-3xl uppercase text-play-ink shadow-pop">{letter}</span>
                )}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
