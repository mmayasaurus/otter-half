// The bottle: an original SVG in six glass tints, and the button that bobs in the bay.
import { useId, type CSSProperties, type ReactElement } from 'react';
import { cx } from '@/core/ui';
import { Sticker } from '@/kits/us-common-kit';
import { hashOf, tintOf } from './logic';
import { TINTS } from './tints';
import './bottles.css';

const GLASS = 'M31 20V34C31 43 13 45 13 62V92C13 103 20 108 31 108H49C60 108 67 103 67 92V62C67 45 49 43 49 34V20Z';

export interface BottleArtProps {
  /** decides the glass tint */
  id: string;
  /** width in px; the bottle is 1.4 times as tall */
  size?: number;
  sticker?: string;
  glow?: boolean;
  /** 'empty' has no letter yet; 'open' has no cork */
  look?: 'corked' | 'empty' | 'open';
  /** a wax seal in this colour on the cork */
  wax?: string;
  className?: string;
}
export function BottleArt({ id, size = 96, sticker, glow, look = 'corked', wax, className }: BottleArtProps): ReactElement {
  const t = TINTS[tintOf(id)] ?? TINTS[0];
  const uid = useId();
  return (
    <span className={cx('ub-bottle', glow && 'ub-bottle--glow', className)} style={{ width: size, height: size * 1.4 }} aria-hidden="true">
      <svg viewBox="0 0 80 112" width={size} height={size * 1.4}>
        <defs>
          <linearGradient id={`${uid}g`} x1="0" x2="1"><stop offset="0" stopColor={t.shine} /><stop offset=".3" stopColor={t.glass} /><stop offset="1" stopColor={t.deep} /></linearGradient>
        </defs>
        {look !== 'empty' && (
          <g transform="rotate(7 40 78)">
            <rect x="27" y="54" width="26" height="46" rx="4" fill="#fbf0d6" stroke="#c9ad7c" strokeWidth="1.2" />
            <path d="M27 58q13-6 26 0M27 96q13 6 26 0" fill="none" stroke="#c9ad7c" strokeWidth="1.2" />
            <path d="M27 77h26" stroke="#d2654f" strokeWidth="4" />
            <path d="M40 77l-6 6M40 77l6 6" stroke="#d2654f" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}
        <path d={GLASS} fill={`url(#${uid}g)`} fillOpacity=".56" stroke={t.deep} strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M20 63C20 55 26 53 30 49" fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M20 72v16" stroke="#fff" strokeOpacity=".6" strokeWidth="3.6" strokeLinecap="round" />
        {look !== 'open' && (
          <g>
            <path d="M33 18V7.500C33 5 34.500 4 37 4H43.500C46 4 47 5 47 7.500V18Z" fill="#cf9d62" stroke="#8a5d2c" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="37.500" cy="9.500" r="1" fill="#8a5d2c" /><circle cx="43" cy="13" r="1" fill="#8a5d2c" />
          </g>
        )}
        <rect x="27.500" y="16" width="25" height="7.500" rx="3.700" fill={t.glass} stroke={t.deep} strokeWidth="2.400" />
        <path d="M31 31q9 4 18 0" fill="none" stroke="#a87b46" strokeWidth="2" />
        {wax && (
          <g>
            <circle cx="40" cy="6.500" r="6.500" fill={wax} stroke="#0003" strokeWidth="1" />
            <circle cx="40" cy="8" r="2.100" fill="#fff9" /><circle cx="36.800" cy="5" r="1" fill="#fff9" /><circle cx="40" cy="3.800" r="1" fill="#fff9" /><circle cx="43.200" cy="5" r="1" fill="#fff9" />
          </g>
        )}
        {glow && <path className="ub-sparkle" d="M57 6l1.800 5.200L64 13l-5.200 1.800L57 20l-1.800-5.200L50 13l5.200-1.800z" fill="#ffe08a" stroke="#c98d1a" strokeWidth=".8" />}
      </svg>
      {sticker && <span className="ub-bottle__sticker"><Sticker id={sticker} size={Math.round(size * 0.44)} /></span>}
    </span>
  );
}

/** Each bottle bobs on its own phase, so the bay never moves in unison. */
export function bobStyle(id: string): CSSProperties {
  const h = hashOf(id);
  return { '--ub-bob': `${3 + (h % 20) / 10}s`, '--ub-phase': `-${(h >>> 5) % 50 / 10}s`, '--ub-tilt': `${(h >>> 9) % 2 ? 3 : -3}deg` } as CSSProperties;
}

export interface BottleProps {
  id: string;
  /** the whole accessible name */
  name: string;
  label: string;
  /** the rule line, when it says more than the label */
  line?: string;
  size: number;
  clamp: 1 | 2 | 3;
  sticker?: string;
  kind: 'ready' | 'whenever' | 'onTheWay';
  fresh?: 'arrived' | 'turned';
  onPress(): void;
}
export function Bottle({ id, name, label, line, size, clamp, sticker, kind, fresh, onPress }: BottleProps): ReactElement {
  return (
    <button type="button" aria-label={name} className="ub-float" data-kind={kind} data-fresh={fresh} data-note={id} onClick={onPress} style={bobStyle(id)}>
      <span className="ub-float__bob">
        <BottleArt id={id} size={size} sticker={sticker} glow={kind === 'ready'} />
      </span>
      <span className="ub-ripple" aria-hidden="true" />
      <span className="ub-tag">
        <span className={cx('ub-tag__label', clamp === 1 ? 'line-clamp-1' : clamp === 2 ? 'line-clamp-2' : 'line-clamp-3')}>{label}</span>
        {line && <span className="ub-tag__line">{line}</span>}
      </span>
    </button>
  );
}
