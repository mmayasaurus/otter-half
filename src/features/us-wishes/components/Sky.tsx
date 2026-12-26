// The sky over the cove: one star for each dream, both otters on their backs in the water underneath (spec 8.1, 8.6).
import type { CSSProperties, ReactElement, ReactNode } from 'react';
import type { Member } from '@/core/sdk';
import { OtterAvatar, cx, type OtterMood } from '@/core/ui';
import { SKY_STARS_MAX } from '../constants';
import { usePartnerHere, useWishesApp } from '../hooks';
import type { DreamRow } from '../logic/dreams';
import { starOf } from '../logic/sky';
import { STAR } from './common';

const CREAM = '#fff4d6';
const Glyph = ({ size, tint }: { size: number; tint: string }): ReactElement => (
  <svg viewBox="0 0 24 24" width={size} height={size}><path d={STAR} fill={CREAM} stroke={tint} strokeWidth="1.600" strokeLinejoin="round" /></svg>
);

interface SkyStar { id: string; tints: string[] }
/** The newest sixty, tinted by who dreams of them. */
export function useSkyStars(open: readonly DreamRow[]): SkyStar[] {
  const { me, partner } = useWishesApp();
  return [...open].sort((a, b) => b.data.createdAt - a.data.createdAt).slice(0, SKY_STARS_MAX).map((r) => ({
    id: r.id,
    tints: [me, partner].flatMap((m) => (m && r.data.wants[m.id] !== undefined ? [m.color] : [])),
  }));
}

export function StarField({ stars, coming, falling = [], landed }: { stars: readonly SkyStar[]; coming?: ReadonlySet<string>; falling?: readonly string[]; landed?: string | null }): ReactElement {
  return (
    <>
      {stars.map((s) => {
        const at = starOf(s.id);
        const double = s.tints.length > 1;
        const size = Math.round((double ? 15 : 13) * at.size);
        const fall = falling.indexOf(s.id);
        const style = { left: `${at.x * 100}%`, top: `${at.y * 100}%`, '--phase': at.phase, '--size': double ? size * 1.5 : size, '--tint': s.tints[0] ?? CREAM, '--tint-2': s.tints[1] ?? s.tints[0] ?? CREAM, '--fall': `${Math.max(0, fall) * 150}ms` } as CSSProperties;
        return (
          <span key={s.id} data-star={s.id} data-double={double || undefined} data-coming={coming?.has(s.id) || undefined} data-fall={fall >= 0 || undefined} className="usw-star" style={style}>
            <span className="usw-glow" />
            {double
              ? <span><span className="usw-orbit block"><Glyph size={size * 0.85} tint={s.tints[0]} /><Glyph size={size * 0.85} tint={s.tints[1]} /></span></span>
              : <span><span className="usw-spark"><Glyph size={size} tint={s.tints[0] ?? CREAM} /></span></span>}
            {landed === s.id && <span><span className="usw-ring block" /></span>}
          </span>
        );
      })}
    </>
  );
}

function Floating({ member, mood, flip, clap }: { member: Member; mood: OtterMood; flip?: boolean; clap?: boolean }): ReactElement {
  const { fur, belly } = member.otter;
  return (
    <span className={cx('relative block h-[46px] w-[70px]', flip && '-ml-3')}>
      <span className={cx('block h-full w-full', clap ? 'usw-clap' : 'usw-bob')} style={{ animationDelay: flip && !clap ? '-2.4s' : undefined }}>
        {/* Only the head: the shoulders of the portrait would stand up straight in the water. */}
        <span className={cx('absolute top-0', flip ? 'right-0' : 'left-0')} style={{ clipPath: 'inset(-16px -8px 9px -8px)' }}><OtterAvatar look={member.otter} size={38} mood={mood} /></span>
        <svg viewBox="0 0 70 46" width="70" height="46" className="absolute inset-0" style={{ transform: flip ? 'scaleX(-1)' : undefined }}>
          <path d="M8 30q6 1 12-1 26-9 44-1 7 4 2 9-10 8-34 7-22-1-24-14Z" fill={fur} />
          <path d="M30 30q16-6 31-1 3 4-2 6-14 4-27 1-6-2-2-6Z" fill={belly} />
          <path d="M43 25q-7-7-2-9 5 0 6 8Z" fill={fur} />
          <path d="M64 26q6-6 5 1l-4 5Z" fill={fur} /><path d="M58 24q4-8 5-1l-1 5Z" fill={fur} />
        </svg>
      </span>
    </span>
  );
}
/** Feet to feet, paws touching. My partner's looks up while they are here and dozes otherwise. */
export function FloatingPair({ clap, mood }: { clap?: boolean; mood?: OtterMood }): ReactElement {
  const { me, partner } = useWishesApp();
  const here = usePartnerHere();
  return (
    <span aria-hidden="true" className="pointer-events-none absolute bottom-1 left-1/2 flex -translate-x-1/2">
      <Floating member={me} mood={mood ?? 'calm'} clap={clap} />
      {partner && <Floating member={partner} mood={mood ?? (here ? 'happy' : 'sleepy')} flip clap={clap} />}
    </span>
  );
}

export function SkyBox({ height, dim, className, children }: { height: number; dim?: boolean; className?: string; children: ReactNode }): ReactElement {
  return (
    <div className={cx('usw-theme', className)}>
      <div className={cx('usw-sky', dim && 'usw-dim')} style={{ height }}>
        {children}
      </div>
    </div>
  );
}
