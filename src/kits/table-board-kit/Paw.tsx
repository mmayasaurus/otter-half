// The otter's paw, the Tide's wave, and the paw stamp in a claimed box.
import type { ReactElement } from 'react';
import { PEBBLE_EDGE, TIDE_INK } from './looks';
import type { PawLook } from './types';

const TOES = [[-11.5, -7], [-4.4, -12.6], [4.4, -12.6], [11.5, -7]] as const;

/** 34 units across, centred on (0, 0). */
export function PawArt({ look }: { look: PawLook }): ReactElement {
  if (look === 'tide') {
    return (
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d="M-17 13C-15 -6 -5 -16 7 -15C17 -14 19 -2 11 2C13 -5 5 -8 2 -2C-1 5 6 11 17 13Z" fill={TIDE_INK.water} stroke={TIDE_INK.edge} strokeWidth={2.6} />
        <path d="M-9 8C-7 -3 -1 -10 7 -10" fill="none" stroke={TIDE_INK.foam} strokeWidth={3} />
        <circle cx={14} cy={-14} r={2.4} fill={TIDE_INK.foam} stroke={TIDE_INK.edge} strokeWidth={1.4} />
      </g>
    );
  }
  return (
    <g>
      <g fill={look.fur} stroke={PEBBLE_EDGE} strokeWidth={2.4}>
        {TOES.map(([x, y]) => <circle key={x} cx={x} cy={y} r={5.4} />)}
        <ellipse cy={3.5} rx={14} ry={12} />
      </g>
      <g fill={look.belly}>
        {TOES.map(([x, y]) => <circle key={x} cx={x} cy={y - 0.6} r={2.3} />)}
        <path d="M0 -3C5 -3 8.5 2 8.5 6C8.5 10 4 10 0 8.6C-4 10 -8.5 10 -8.5 6C-8.5 2 -5 -3 0 -3Z" />
      </g>
    </g>
  );
}

/** One colour, for a claimed box. */
export function PawStamp({ colour }: { colour: string }): ReactElement {
  return (
    <g fill={colour}>
      {TOES.map(([x, y]) => <circle key={x} cx={x} cy={y - 1} r={3.8} />)}
      <path d="M0 -5C7 -5 12 2 12 7.5C12 13 6 13 0 11C-6 13 -12 13 -12 7.5C-12 2 -7 -5 0 -5Z" />
    </g>
  );
}
