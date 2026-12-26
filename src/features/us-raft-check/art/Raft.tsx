// The raft with whoever is on it: four lashed logs, kelp rope, the paddle across, and the sea around them.
import type { CSSProperties, ReactElement } from 'react';
import type { Member } from '@/core/sdk';
import { OtterAvatar, cx } from '@/core/ui';
import type { OtterMood } from '@/core/ui';
import { Paddle } from './Paddle';
import '../raft.css';

const LOGS = [{ x: 44, y: 92, w: 252 }, { x: 34, y: 104, w: 268 }, { x: 40, y: 117, w: 262 }, { x: 28, y: 130, w: 284 }];

/** `left` is empty while the other half of the raft is still ashore. */
export function RaftScene({ left, right, notches, mood = 'happy', still = false, laid = false, className, style }: {
  left: Member | null; right: Member; notches: readonly string[]; mood?: OtterMood;
  /** No idle motion at all. */
  still?: boolean;
  /** The paddle has just been put down: it settles, and one otter pats it. */
  laid?: boolean; className?: string; style?: CSSProperties;
}): ReactElement {
  const move = (name: string): string | undefined => (still ? undefined : name);
  return (
    <div className={cx('rc-art rc-scene relative mx-auto w-full max-w-[380px] overflow-hidden', className)} style={{ aspectRatio: '340 / 186', ...style }} aria-hidden="true">
      <svg viewBox="0 0 340 186" className="absolute inset-0 size-full">
        <g className={move('rc-swell')}>
          <path d="M-20 122 q14 -7 28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 V190 H-20 Z" fill="var(--rc-water)" opacity="0.4" />
        </g>
      </svg>
      <div className={cx('absolute inset-0', move('rc-bob'))}>
        <div className="absolute" style={{ left: '20%', top: '6%', width: '26%' }}>
          {left && <div className={move('rc-drift')} style={{ transformOrigin: '50% 100%' }}><Otter member={left} mood={mood} /></div>}
        </div>
        <div className="absolute" style={{ left: left ? '54%' : '37%', top: '6%', width: '26%' }}>
          <div className={move('rc-drift-2')} style={{ transformOrigin: '50% 100%' }}><div className={laid ? 'rc-pat' : undefined}><Otter member={right} mood={mood} /></div></div>
        </div>
        <svg viewBox="0 0 340 186" className="absolute inset-0 size-full">
          {LOGS.map((l, i) => (
            <g key={l.y}>
              <rect x={l.x} y={l.y} width={l.w} height="15" rx="7.5" fill="var(--rc-wood)" stroke="var(--rc-wood-dark)" strokeWidth="2" />
              <path d={`M${l.x + 22} ${l.y + 4.6} H${l.x + 88 + i * 13} M${l.x + 132 + i * 9} ${l.y + 9} H${l.x + l.w - 26}`} stroke="var(--rc-wood-lit)" strokeWidth="1.8" strokeLinecap="round" />
              <ellipse cx={l.x + l.w - 6.5} cy={l.y + 7.5} rx="5" ry="6" fill="var(--rc-wood-lit)" stroke="var(--rc-wood-dark)" strokeWidth="1.4" />
              <ellipse cx={l.x + l.w - 6.5} cy={l.y + 7.5} rx="2" ry="2.6" fill="none" stroke="var(--rc-wood-dark)" strokeWidth="1" />
            </g>
          ))}
          {[84, 250].map((x) => (
            <g key={x} fill="none" stroke="var(--rc-kelp)" strokeLinecap="round">
              <path d={`M${x} 90 C${x - 5} 104 ${x + 4} 118 ${x - 3} 146`} strokeWidth="6" />
              <path d={`M${x + 8} 90 C${x + 3} 104 ${x + 12} 118 ${x + 5} 146`} strokeWidth="6" />
              <path d={`M${x - 2} 118 l12 4`} strokeWidth="5" />
              <path d={`M${x - 4} 144 q-8 8 -4 16`} strokeWidth="4" />
            </g>
          ))}
        </svg>
        <div className={cx('absolute', laid && 'rc-laid')} style={{ left: '17%', top: '52%', width: '68%', rotate: '-3deg' }}><Paddle notches={notches} className="block w-full" /></div>
      </div>
      <svg viewBox="0 0 340 186" className="absolute inset-0 size-full">
        <g className={move('rc-swell')} style={{ animationDelay: '-3s' }}>
          <path d="M-20 146 q12 -7 24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 V190 H-20 Z" fill="var(--rc-water)" opacity="0.85" />
          <path d="M-30 162 q15 -7 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V190 H-30 Z" fill="var(--rc-water-deep)" opacity="0.75" />
        </g>
      </svg>
    </div>
  );
}

function Otter({ member, mood }: { member: Member; mood: OtterMood }): ReactElement {
  // Drawn large and scaled by the box, so the raft keeps its proportions on any phone.
  return <span className="block [&>svg]:h-auto [&>svg]:w-full"><OtterAvatar look={member.otter} size={96} mood={mood} /></span>;
}
