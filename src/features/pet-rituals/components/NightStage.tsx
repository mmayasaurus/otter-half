// The night scenes: a backdrop that fills whatever room it is given, a string of lanterns, and a frame on the water
// for the otters. Everything is placed from the measured box, so nothing drifts apart on a small phone.
import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { cx } from '@/core/ui';
import { FloatBackdrop } from '@/kits/pet-otter-kit';
import type { FloatBackdropProps } from '@/kits/pet-otter-kit';
import { LanternGarland } from './LanternGarland';
import type { LanternGarlandProps } from './LanternGarland';
import './rituals.css';

/** The frame has the otter kit's pair proportions, 400 by 260, and floats centred on the waterline. */
export interface StageFrame { width: number; height: number; /** from the resting pearl up to the middle lantern, negative */ fall: number }
export interface NightStageProps extends Pick<FloatBackdropProps, 'timeOfDay' | 'weather' | 'kelp'> {
  garland: LanternGarlandProps;
  /** 0..1 darkness laid over the scene, never over text. */
  shade?: number;
  /** One description for the whole scene; leave it out when the otters inside describe themselves. */
  label?: string;
  /** Must give the stage a position and a size: `relative h-60`, `absolute inset-0`. */
  className: string;
  children(frame: StageFrame): ReactNode;
}
const WATER = 0.46;
/** Down the frame, where a floating otter meets the water. */
export const REST = 150 / 260;

export function NightStage({ timeOfDay, weather, kelp, garland, shade = 0, label, className, children }: NightStageProps): ReactNode {
  const root = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = (): void => setBox((b) => (b.w === el.clientWidth && b.h === el.clientHeight ? b : { w: el.clientWidth, h: el.clientHeight }));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const width = Math.min(box.w * 1.15, box.h * 1.05);
  const height = width * 0.65;
  const top = box.h * WATER - height / 2;
  const string = Math.min(box.w, box.h * 0.92);
  const fall = string * (60 / 360) - (top + height * REST);
  return (
    <div ref={root} className={cx('overflow-hidden', className)} {...(label ? { role: 'img', 'aria-label': label } : {})}>
      {box.w > 0 && box.h > 0 && (
        <div className="absolute inset-0" aria-hidden={label ? true : undefined}>
          <FloatBackdrop timeOfDay={timeOfDay} weather={weather} kelp={kelp} aspect={box.w / box.h} />
          <div className="rt rt-night" style={{ opacity: shade }} />
          <div className="absolute top-0 left-1/2 -translate-x-1/2" style={{ width: string }}><LanternGarland {...garland} /></div>
          <div className="absolute" style={{ width, height, top, left: (box.w - width) / 2 }}>{children({ width, height, fall })}</div>
        </div>
      )}
    </div>
  );
}
