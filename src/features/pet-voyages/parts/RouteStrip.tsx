// The way out and the way home as one dotted arc. The boat's place on it always comes from the clock.
import type { ReactNode } from 'react';
import { COPY, fill } from '../content/copy';
import { placeOf } from '../data/places';
import { progressOf, routePosition } from '../logic/phase';
import type { VoyageDoc } from '../types';
import { Hull } from './Boat';
import './voyages.css';

const A = { x: 30, y: 62 };
const B = { x: 290, y: 62 };
const C = { x: 160, y: 2 };
const along = (t: number): { x: number; y: number } => {
  const u = 1 - t;
  return { x: u * u * A.x + 2 * u * t * C.x + t * t * B.x, y: u * u * A.y + 2 * u * t * C.y + t * t * B.y };
};

export function RouteStrip({ voyage, at, otter, clock, onArt = false }: {
  voyage: Pick<VoyageDoc, 'departedAt' | 'returnsAt' | 'destinationId'>; at: number; otter: string; clock: string;
  /** drawn over a picture: light dots with a dark edge instead of theme colours */
  onArt?: boolean;
}): ReactNode {
  const p = progressOf(voyage, at);
  const { at: t, heading } = routePosition(p);
  const boat = along(t);
  const accent = placeOf(voyage.destinationId).accent;
  const dots = onArt ? '#fff6dc' : 'var(--oh-ink-3)';
  const label = `${otter} is about ${Math.round(p * 100)} percent of the way, ${fill(COPY.backAround, undefined, { clock }).toLowerCase()}`;
  return (
    <svg className="block w-full" viewBox="0 0 320 84" role="img" aria-label={label}>
      {onArt && <path d={`M${A.x} ${A.y}Q${C.x} ${C.y} ${B.x} ${B.y}`} fill="none" stroke="#12333d" strokeOpacity=".4" strokeWidth="6" strokeLinecap="round" strokeDasharray="0 11" />}
      <path d={`M${A.x} ${A.y}Q${C.x} ${C.y} ${B.x} ${B.y}`} fill="none" stroke={dots} strokeWidth="3.600" strokeLinecap="round" strokeDasharray="0 11" />
      {/* the Float: three planks and a post */}
      <g transform="translate(12 62)">
        <rect x="0" y="4" width="34" height="8" rx="3" fill="#b98d54" stroke="#5b4220" strokeWidth="1.600" />
        <path d="M11 4.500V11.500M22.500 4.500V11.500" stroke="#5b4220" strokeWidth="1.400" />
        <path d="M28 5V-9" stroke="#5b4220" strokeWidth="2.400" strokeLinecap="round" /><circle cx="28" cy="-10" r="3" fill="#ffd27a" />
      </g>
      {/* the place: a small headland in its own colour */}
      <g transform="translate(272 48)">
        <path d="M-2 26C2 10 9 2 18 2S34 12 40 26Z" fill={accent} stroke="#12333d" strokeOpacity=".55" strokeWidth="1.800" strokeLinejoin="round" />
        <path d="M8 16q5-5 10-1M20 21q5-4 9-1" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1.800" strokeLinecap="round" />
        {heading === 'parked' && <path className="pvy-sparkle" d="M18-12l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#ffd27a" stroke="#7a5a12" strokeWidth=".8" />}
      </g>
      <g transform={`translate(${boat.x} ${boat.y - 5})${heading === 'home' ? ' scale(-1 1)' : ''}`}>
        <g transform="translate(-19 -8)">
          <path d="M12 8V-7" stroke="#5b4220" strokeWidth="2" strokeLinecap="round" /><path d="M13-6.500q7-1 11 3.500-6 1-11 4Z" fill={accent} stroke="#12333d" strokeOpacity=".5" strokeWidth=".9" />
          <Hull width={38} />
        </g>
      </g>
    </svg>
  );
}
