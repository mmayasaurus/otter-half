// Sixteen stamps, drawn here: one line each, as if with a slightly dry rubber stamp.
import type { JSX } from 'react';
import { STAMP_NAMES } from '../strings';
import type { StampId } from '../strings';

const ART: Record<StampId, JSX.Element> = {
  paw: <><path d="M7.6 16.5c0-2.6 2-4.6 4.4-4.6s4.4 2 4.4 4.6-2 3.2-4.4 3.2-4.4-.6-4.4-3.2Z" /><path d="M5.2 11.6v-.1M9.6 7.4v-.1M14.4 7.4v-.1M18.8 11.6v-.1" strokeWidth="3.2" /></>,
  wave: <><path d="M3 11c2-3.4 4.4-3.4 6 0s4 3.4 6 0 4-3.4 6 0" /><path d="M3 16.5c2-3.4 4.4-3.4 6 0s4 3.4 6 0 4-3.4 6 0" /></>,
  biscuit: <><circle cx="12" cy="12" r="7.8" /><path d="M9 9.4v-.1M14.8 9v-.1M9.6 14.8v-.1M14.6 14.6v-.1M12 12v-.1" strokeWidth="2.6" /></>,
  heart: <path d="M12 19.4C5.6 15 3.8 12 4.2 9c.5-3.6 5.4-4.8 7.8-1.2C14.4 4.2 19.3 5.4 19.8 9c.4 3-1.4 6-7.8 10.4Z" />,
  puddle: <><path d="M12 4.2 20 18H4Z" /><path d="M8.6 14.6c1.2-1.4 2.2-1.4 3.4 0s2.2 1.4 3.4 0M12 8.6v2.6" /></>,
  arrow: <path d="M5 19C6 12 9.6 8.6 17.6 8.2M12.8 4.4l5.4 3.8-4.2 5" />,
  kettle: <><path d="M6.6 11h9.2l1.4 7.6H5.2ZM8 11c0-4 6.4-4 6.4 0M16.2 13.2l4-2.4" /><path d="M20 7.2c-1-1 .8-1.8-.2-3" /></>,
  sock: <path d="M9 4h6v8.6c0 1.2-.6 2-1.6 2.8l-4 3.6c-2.8 2.2-6-1.4-3.6-3.8L9 12ZM9 7.4h6" />,
  star: <path d="m12 4 2.3 5 5.5.6-4.1 3.7 1.2 5.4L12 15.9l-4.9 2.8 1.2-5.4-4.1-3.7 5.5-.6Z" />,
  umbrella: <path d="M4 12.4C4.6 2.2 19.4 2.2 20 12.4c-2-1.8-3.8-1.8-5.3 0-1.5-1.8-3.9-1.8-5.4 0-1.5-1.8-3.3-1.8-5.3 0ZM12 11.6v6.2c0 2.4-3.6 2.4-3.6 0" />,
  feather: <path d="M5 20 15.6 8.4M7.4 17c-1.4-6 3-12.4 12-13-0 8-5 13.6-12 13ZM10.4 14h4.2M12.8 11.2h4.4" />,
  oar: <path d="M4.4 19.6 14 10M13 8c1.6-2.8 4-4.4 6.4-3.4 1 2.4-.6 4.8-3.4 6.4Z" />,
  moon: <path d="M17.8 15.6A8 8 0 1 1 11 4.4c-3 4.6.6 11 6.8 11.2Z" />,
  button: <><circle cx="12" cy="12" r="7.8" /><path d="M9.8 9.8v-.1M14.2 9.8v-.1M9.8 14.2v-.1M14.2 14.2v-.1" strokeWidth="2.8" /></>,
  whistle: <><path d="M4 9.4h13.6c4 3.8.6 9-3.6 8.4-2.8-.4-4-2.6-3.8-5H4Z" /><path d="M14 13.2v-.1" strokeWidth="2.8" /><path d="M10.4 6.6 9.6 4.4M14 6.2l.4-2.4" /></>,
  crab: <><path d="M6.4 14.6c0-6 11.2-6 11.2 0 0 4.2-11.2 4.2-11.2 0ZM6.6 12 4 9.4c-1-2 1-3.8 2.6-3M17.4 12 20 9.4c1-2-1-3.8-2.6-3M7 17l-2 2M17 17l2 2" /><path d="M10 12.6v-.1M14 12.6v-.1" strokeWidth="2.4" /></>,
};
export const FIRST_STAMPS: readonly StampId[] = ['paw', 'wave', 'biscuit', 'heart', 'puddle', 'arrow'];
export const ALL_STAMPS = Object.keys(STAMP_NAMES) as StampId[];
export const isStamp = (id: string | null | undefined): id is StampId => typeof id === 'string' && Object.hasOwn(ART, id);

/** Decorative unless `named`. */
export function Stamp({ id, size = 18, named }: { id: StampId; size?: number; named?: boolean }): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"
      {...(named ? { role: 'img', 'aria-label': STAMP_NAMES[id] } : { 'aria-hidden': true })}>{ART[id]}</svg>
  );
}
