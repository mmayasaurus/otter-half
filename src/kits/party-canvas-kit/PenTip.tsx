// Canvas Kit — the ring that rides the newest point in the artist's colour. Moved without React renders.
import { useImperativeHandle, useRef } from 'react';
import type { Ref } from 'react';
import { Q_MAX } from './constants';

export interface PenTipHandle {
  /** quantised page coordinates */
  move(x: number, y: number): void;
  /** the stroke ended: widen and fade, or just vanish when `still` */
  lift(still: boolean): void;
  hide(): void;
}

export function PenTip({ color, ref }: { color: string; ref: Ref<PenTipHandle> }) {
  const el = useRef<HTMLSpanElement>(null);
  const down = useRef(false);
  useImperativeHandle(ref, () => {
    const fading = (): void => el.current?.getAnimations?.().forEach((a) => a.cancel());
    return {
      move(x, y) {
        const n = el.current;
        if (!n) return;
        if (!down.current) {
          fading();
          n.style.opacity = '1';
          down.current = true;
        }
        n.style.left = `${(x / Q_MAX) * 100}%`;
        n.style.top = `${(y / Q_MAX) * 100}%`;
      },
      lift(still) {
        const n = el.current;
        if (!n || !down.current) return;
        down.current = false;
        n.style.opacity = '0';
        if (!still) {
          n.animate?.(
            [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(2.6)' }],
            { duration: 300, easing: 'ease-out' },
          );
        }
      },
      hide() {
        down.current = false;
        fading();
        if (el.current) el.current.style.opacity = '0';
      },
    };
  }, []);
  return (
    <span
      ref={el}
      aria-hidden="true"
      data-canvas-kit="pen-tip"
      className="pointer-events-none absolute -mt-[5px] -ml-[5px] size-2.5 rounded-full border-2 opacity-0"
      style={{ borderColor: color, boxShadow: '0 0 0 1.5px rgb(255 255 255 / 0.55)' }}
    />
  );
}
