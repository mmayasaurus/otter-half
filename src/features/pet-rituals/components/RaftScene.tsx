// The otters of Raft Up in every state, and the short sequences between them.
import type { CSSProperties, ReactNode } from 'react';
import { Otter, OtterPair } from '@/kits/pet-otter-kit';
import type { OtterFace, OtterPose } from '@/kits/pet-otter-kit';
import type { RaftKey } from '../logic/night';
import { REST } from './NightStage';
import type { StageFrame } from './NightStage';
import './rituals.css';

export type RaftMoment = 'still' | 'wrap' | 'loosen' | 'drift' | 'clasp' | 'pearl' | 'landed';
export interface RaftSceneProps {
  view: RaftKey;
  moment: RaftMoment;
  frame: StageFrame;
  me: string;
  partner: string | null;
  /** Whether my otter is the left one of the raft. */
  meLeft: boolean;
  /** Where the drift starts from. */
  from: 'open' | 'theirs' | 'mine';
  leaning: boolean;
  breath?: number;
}
const FLOAT_X = [132, 268] as const;
const HOLD_X = [150, 250] as const;
const LEAN = 12;

function Placed({ frame, x, shift = 0, drift, ...otter }: { frame: StageFrame; x: number; shift?: number; drift?: number; memberId: string; pose: OtterPose; face: OtterFace; facing: 'left' | 'right'; breath?: number }): ReactNode {
  const unit = frame.width / 400;
  const size = 150 * unit;
  return (
    <div className={drift === undefined ? 'rt-place' : 'rt-place rt-place--drift'} data-otter={otter.pose}
      style={{ left: x * unit - size / 2, top: frame.height * REST - size * 0.625, transform: `translateX(${shift * unit}px)`, '--rt-from': `${(drift ?? 0) * unit}px` } as CSSProperties}>
      <Otter {...otter} size={size} label="" />
    </div>
  );
}

/** Kelp over a sleeper's middle, in the frame's own units. */
const KELP = ['M-92 74C-60 30 -30 16 46 -6', 'M92 74C60 30 30 16 -46 -6'];
function Strands({ off = false }: { off?: boolean }): ReactNode {
  return (
    <svg className="rt absolute inset-0 size-full overflow-visible" viewBox="0 0 400 260" aria-hidden="true">
      <g transform="translate(200 160)">{KELP.map((d) => <path key={d} pathLength={1} className={off ? 'rt-strand rt-strand--off' : 'rt-strand'} d={d} />)}</g>
    </svg>
  );
}
/** A snug wrap for the otter who left a paw out: the kit's own kelp pose keeps both paws in. */
function Wrap({ x }: { x: number }): ReactNode {
  return (
    <svg className="rt absolute inset-0 size-full overflow-visible" viewBox="0 0 400 260" aria-hidden="true">
      <g transform={`translate(${x} 164)`} strokeLinecap="round" strokeLinejoin="round">
        <g fill="none"><path d="M-27 -4Q0 12 27 2M-25 9Q2 19 25 -9" stroke="var(--rt-edge)" strokeWidth="9" /><path d="M-27 -4Q0 12 27 2M-25 9Q2 19 25 -9" stroke="var(--rt-kelp)" strokeWidth="6" /></g>
        <path d="M-25 -4q-15 -5 -19 6q12 5 19 -6ZM25 -8q9 -13 19 -5q-5 11 -19 5Z" fill="var(--rt-kelp)" stroke="var(--rt-edge)" strokeWidth="1.5" />
      </g>
    </svg>
  );
}

export function RaftScene({ view, moment, frame, me, partner, meLeft, from, leaning, breath }: RaftSceneProps): ReactNode {
  const mySide = meLeft ? 0 : 1;
  const out = (side: 0 | 1): -1 | 1 => (side === 0 ? -1 : 1);
  const theirSide = meLeft ? 1 : 0;

  let otters: ReactNode;
  if (moment === 'loosen' || view === 'mine') {
    otters = <OtterPair scene="kelp-solo" solo={me} size={frame.width} breath={breath} />;
  } else if (view === 'rafted' && moment === 'drift' && partner) {
    const start = {
      open: [FLOAT_X[mySide] - HOLD_X[mySide], FLOAT_X[theirSide] - HOLD_X[theirSide]],
      theirs: [out(mySide) * 60, 0],
      mine: [200 - HOLD_X[mySide], out(theirSide) * 190],
    }[from];
    otters = ([[me, mySide, start[0]], [partner, theirSide, start[1]]] as const).map(([id, side, drift]) => (
      <Placed key={id} frame={frame} memberId={id} x={HOLD_X[side]} drift={drift} pose={side === 0 ? 'hold-right' : 'hold-left'} face="sleepy" facing="right" />
    ));
  } else if (view === 'rafted') {
    otters = <OtterPair scene="raft-up" size={frame.width} breath={breath} />;
  } else if (!partner) {
    otters = <Placed frame={frame} memberId={me} x={200} pose="float" face="sleepy" facing="right" />;
  } else {
    const lean = leaning ? LEAN : 0;
    otters = (
      <>
        {view === 'theirs'
          ? <div className="rt-lean" style={{ transform: `translateX(${(-out(theirSide) * lean * frame.width) / 400}px)` }}>
              <Placed frame={frame} memberId={partner} x={FLOAT_X[theirSide]} pose={theirSide === 0 ? 'hold-right' : 'hold-left'} face="sleepy" facing="right" />
              <Wrap x={FLOAT_X[theirSide]} />
            </div>
          : <Placed frame={frame} memberId={partner} x={FLOAT_X[theirSide]} shift={-out(theirSide) * lean} pose="float" face="sleepy" facing={theirSide === 0 ? 'right' : 'left'} />}
        <Placed frame={frame} memberId={me} x={FLOAT_X[mySide] + (view === 'theirs' ? out(mySide) * 6 : 0)} shift={-out(mySide) * lean} pose="float" face="sleepy" facing={mySide === 0 ? 'right' : 'left'} />
      </>
    );
  }
  return (
    <>
      {otters}
      {moment === 'wrap' && <Strands />}
      {moment === 'loosen' && <Strands off />}
      {(moment === 'pearl' || moment === 'landed') && (
        <div className="rt absolute inset-x-0" style={{ top: frame.height * REST + 10, '--rt-fall': `${frame.fall}px` } as CSSProperties} aria-hidden="true" data-pearl>
          <div className="rt-pearl-ring" /><div className="rt-pearl" />
        </div>
      )}
    </>
  );
}
