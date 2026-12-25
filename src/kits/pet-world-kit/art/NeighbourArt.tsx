// One neighbour, in one of three poses (spec 6.2).
import type { CSSProperties, ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import { neighbour } from '../neighbours';
import type { NeighbourArtProps } from '../types';
import { spark } from './paint';
import { Bundle, PORTRAITS } from './portraits';
import './world.css';

export function NeighbourArt({ id, size = 96, pose = 'idle', animate = true, label }: NeighbourArtProps): ReactElement {
  const reduced = useReducedMotion();
  const who = neighbour(id);
  const art = PORTRAITS[id]!;
  const [px, py] = art.pivot;
  const turn = art.turn ?? -15;
  const still = !animate || reduced;
  const [gx, gy] = art.gift;
  return (
    <svg className="pwk-art" style={{ overflow: 'visible', flex: 'none' }} role="img" aria-label={label ?? who.alt} width={size} height={size} viewBox="0 0 100 100" data-still={still ? '' : undefined}>
      <g className="pwk-bob">
        {art.body}
        {/* a still picture of a wave is a raised limb; transform-origin already puts the turn at the pivot */}
        <g
          className={pose === 'wave' ? 'pwk-wave' : undefined}
          style={{ transformOrigin: `${px}px ${py}px`, '--pwk-turn': `${turn}deg` } as CSSProperties}
          transform={pose === 'wave' && still ? `rotate(${turn})` : undefined}
        >
          {art.limb}
        </g>
        {art.front}
      </g>
      {pose === 'gift' && (
        <g>
          <g transform={`translate(${gx} ${gy - 3})`}><Bundle /></g>
          <path className="pwk-sparkle" d={spark(gx + 11, gy - 15, 5)} fill="#ffd76a" stroke="#fff7de" strokeWidth=".8" />
        </g>
      )}
    </svg>
  );
}
