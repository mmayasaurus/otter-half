// The two otters: on a see-saw that never settles, over an empty net, or holding up the answer.
import type { ReactElement, ReactNode } from 'react';
import { OtterAvatar, cx, type OtterMood } from '@/core/ui';
import { useWorld } from '../hooks';

/** While nothing is decided it rocks; `level` is for when it is. */
export function SeeSaw({ level = false, size = 72, mood = 'calm', theirMood = mood, tipped }: {
  level?: boolean; size?: number; mood?: OtterMood; theirMood?: OtterMood; /** whose end is down: half of it is in */ tipped?: 'me' | 'them';
}): ReactElement {
  const { me, partner } = useWorld();
  return (
    <div className="up-seesaw" data-level={level || undefined} data-tipped={tipped} aria-hidden="true">
      <div className="up-plank">
        <OtterAvatar look={me.otter} size={size} mood={mood} />
        {partner ? <OtterAvatar look={partner.otter} size={size} mood={theirMood} /> : <span className="up-seat" style={{ width: size * 0.7, height: size * 0.7 }} />}
        <span className="up-board" />
      </div>
      <svg className="up-stone" viewBox="0 0 80 34" width="80" height="34">
        <path d="M40 2 C52 2 66 22 70 33 H10 C14 22 28 2 40 2 Z" fill="var(--oh-surface-2)" stroke="var(--oh-line-strong)" strokeWidth="2" strokeLinejoin="round" />
        <path d="M31 14 C34 9 38 7 41 7" fill="none" stroke="var(--oh-surface)" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <span className="up-sand" />
    </div>
  );
}

/** Nothing crossed: both of them look into it. */
export function EmptyNet(): ReactElement {
  const { me, partner } = useWorld();
  return (
    <div className="up-net" aria-hidden="true">
      <OtterAvatar look={me.otter} size={84} mood="worried" />
      <svg viewBox="0 0 120 92" width="120" height="92">
        <path d="M8 10 C20 22 100 22 112 10" fill="none" stroke="var(--oh-line-strong)" strokeWidth="5" strokeLinecap="round" />
        <path d="M12 15 C14 60 38 88 60 88 C82 88 106 60 108 15" fill="var(--oh-cove-soft)" fillOpacity="0.55" stroke="var(--oh-line-strong)" strokeWidth="2.5" />
        <g fill="none" stroke="var(--oh-line-strong)" strokeWidth="1.6" opacity="0.8">
          <path d="M30 19 C32 50 46 78 60 87" /><path d="M50 20 C50 50 55 74 60 87" /><path d="M70 20 C70 50 65 74 60 87" /><path d="M90 19 C88 50 74 78 60 87" />
          <path d="M14 34 C40 44 80 44 106 34" /><path d="M20 52 C44 60 76 60 100 52" /><path d="M32 69 C48 75 72 75 88 69" />
        </g>
        <circle cx="8" cy="10" r="5" fill="var(--oh-accent)" /><circle cx="112" cy="10" r="5" fill="var(--oh-accent)" />
      </svg>
      {partner && <OtterAvatar look={partner.otter} size={84} mood="worried" />}
    </div>
  );
}

/** The board they hold up. `phase` 'hidden' keeps it down while they rummage. */
export function Board({ phase, children }: { phase: 'hidden' | 'heave' | 'done'; children: ReactNode }): ReactElement {
  const { me, partner } = useWorld();
  const mood: OtterMood = phase === 'hidden' ? 'calm' : 'excited';
  return (
    <div className="up-holders" data-phase={phase}>
      <div className="up-heads" aria-hidden="true">
        <OtterAvatar look={me.otter} size={92} mood={mood} />
        {partner && <OtterAvatar look={partner.otter} size={92} mood={mood} />}
      </div>
      <div className={cx('up-sign', phase === 'heave' && 'up-heave')}>
        {children}
        <span className="up-paws" aria-hidden="true">
          <i style={{ background: me.otter.fur }} /><i style={{ background: me.otter.fur }} />
          {partner && <><i style={{ background: partner.otter.fur }} /><i style={{ background: partner.otter.fur }} /></>}
        </span>
      </div>
    </div>
  );
}
