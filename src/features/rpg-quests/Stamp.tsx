// The stamp: ink, a tilt that belongs to the form, ten chalk specks, and the finds hopping off the slate.
import type { CSSProperties, ReactNode } from 'react';
import { MaterialIcon } from '@/kits/rpg-art';
import type { Id } from '@/kits/rpg-engine';
import { T, say } from './strings';

/** Up to four degrees either way, always the same for one form. */
export const tiltOf = (seq: number): number => ((seq * 7) % 9) - 4 || 3;

export function StampMark({ seq, lively, size = 'md' }: { seq: number; lively: boolean; size?: 'md' | 'lg' }): ReactNode {
  return (
    <span className="relative inline-block text-accent" aria-hidden="true">
      <span className={`slate-stamp ${size === 'lg' ? 'text-2xl' : 'text-lg'}`} style={{ '--tilt': `${tiltOf(seq)}deg`, ...(lively ? {} : { animation: 'none' }) } as CSSProperties}>
        {say(T.filedInk)}
      </span>
      {lively && Array.from({ length: 10 }, (_, i) => (
        <span key={i} className="slate-speck text-ink" style={{ left: `${(i * 37) % 100}%`, top: `${40 + ((i * 23) % 60)}%`, '--dx': `${((i * 13) % 27) - 13}px` } as CSSProperties} />
      ))}
    </span>
  );
}

/** "+5 XP" and what was found, on the way up. */
export function Finds({ xp, mats, lively }: { xp: number; mats: Record<Id, number>; lively: boolean }): ReactNode {
  return (
    <span aria-hidden="true" className={`pointer-events-none flex items-center gap-1 font-display font-semibold whitespace-nowrap text-shell ${lively ? 'slate-hop' : ''}`}>
      {say(T.xp, { xp })}
      {Object.keys(mats).slice(0, 2).map((id) => <MaterialIcon key={id} id={id} size={22} />)}
    </span>
  );
}
