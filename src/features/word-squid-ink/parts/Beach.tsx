// The beach (spec 3.3): a sandcastle, seven marks and one moving stretch of water. The number is always written out.
import { useMe } from '@/core/sdk';
import { OtterAvatar } from '@/core/ui';
import { t } from '../copy';
import { TIDE_MARKS } from '../rules';
import { Squid } from './Squid';
import type { SquidMood } from './Squid';

export interface Flag { color: string; letter: string }

const TOP = 14;
const STEP = 11.5;
/** Height of the water line at a mark, in the drawing's units. */
const lineAt = (marks: number): number => 96 - 5 - marks * STEP;

function Castle({ marks, flag }: { marks: number; flag: Flag }) {
  const gone = marks >= TIDE_MARKS;
  return (
    <g transform="translate(176 0)">
      <g className="sq-castle" style={{ transform: gone ? 'scaleY(0.25)' : undefined, opacity: gone ? 0.6 : 1 }}>
        {/* outer wall, two towers, the keep: each goes in its turn */}
        <g fill="var(--oh-shell-soft)" stroke="var(--oh-line-strong)" strokeWidth="1.6" strokeLinejoin="round">
          {marks < 3
            ? <path d="M-46 84V48h5v5h5v-5h5v5h5v-5h5v36z" />
            : <path d="M-50 84q4-20 14-21t13 21z" />}
          <path d="M22 84V46h5v5h5v-5h5v5h5v-5h5v38z" />
          <path d="M-22 84V36h7v6h7v-6h7v6h7v-6h7v6h8v42z" />
          {marks < 2 && <path d="M-60 86v-12h12v12zM48 86v-12h12v12z" />}
        </g>
        <path d="M-5 84V70a7 7 0 0 1 14 0v14z" fill="var(--oh-line-strong)" />
        {marks < 4 && <path d="M-7 84h18l3 6h-24z" fill="var(--oh-warn-soft)" stroke="var(--oh-line-strong)" strokeWidth="1.4" />}
        <path d="M-14 52h5M12 60h5M-15 66h4M30 62h5M-40 66h5" stroke="var(--oh-line-strong)" strokeWidth="1.4" strokeLinecap="round" />
      </g>
      {!gone && <FlagArt flag={flag} />}
    </g>
  );
}

function FlagArt({ flag }: { flag: Flag }) {
  return (
    <g transform="translate(2 36)">
      <path d="M0 0v-28" stroke="var(--oh-ink-2)" strokeWidth="2" strokeLinecap="round" />
      <g className="sq-flag">
        <path d="M1-28h20l-4 7 4 7H1z" fill={flag.color} />
        <text x="9" y="-17.2" textAnchor="middle" fontSize="10" fontWeight="800" fill="#1c3432" fontFamily="var(--font-body)">{flag.letter}</text>
      </g>
    </g>
  );
}

/** The otter with the flag it went in for. */
export function Rescue({ flag, size = 84 }: { flag: Flag; size?: number }) {
  const { otter } = useMe();
  return (
    <span className="sq-rise relative inline-flex items-end" aria-hidden="true">
      <OtterAvatar look={otter} size={size} mood="happy" />
      <svg viewBox="-3 -34 30 70" width={size * 0.4} height={size * 0.93} className="-ml-2"><path d="M0 0v34" stroke="var(--oh-ink-2)" strokeWidth="2" strokeLinecap="round" /><g transform="translate(0 -36)"><FlagArt flag={flag} /></g></svg>
    </span>
  );
}

export interface BeachProps { marks: number; flag: Flag; mood: SquidMood; lookAt: string | null; compact: boolean }

export function Beach({ marks, flag, mood, lookAt, compact }: BeachProps) {
  const { otter } = useMe();
  const label = t('tide', { n: marks, max: TIDE_MARKS });
  if (compact) return null;
  const drop = lineAt(marks);
  return (
    <div role="img" aria-label={label} className="relative h-24 flex-none overflow-hidden bg-cove-soft">
      <svg viewBox="0 0 360 96" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" aria-hidden="true">
        <circle cx="62" cy="26" r="12" fill="var(--oh-shell-soft)" />
        <path d="M-120 96V84q80-10 180-4t160-2 260 2v16z" fill="var(--oh-warn-soft)" />
        <Castle marks={marks} flag={flag} />
      </svg>
      {marks >= TIDE_MARKS - 1 && marks < TIDE_MARKS && (
        <span className="sq-rise absolute bottom-0 left-[calc(50%+3.6rem)]"><OtterAvatar look={otter} size={46} mood="worried" /></span>
      )}
      <svg viewBox="0 0 360 96" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" aria-hidden="true">
        <g className="sq-water" style={{ transform: `translateY(${drop}px)` }}>
          <g className="sq-swell">
            <path d="M-220 4q12-7 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0V120H-220z" fill="var(--oh-cove)" fillOpacity="0.62" />
            <path d="M-208 8q12-6 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0" fill="none" stroke="var(--oh-surface)" strokeOpacity="0.6" strokeWidth="1.6" />
          </g>
        </g>
      </svg>
      {/* the seven marks */}
      <div className="absolute inset-y-0 left-3 w-9" aria-hidden="true">
        {Array.from({ length: TIDE_MARKS }, (_, i) => (
          <span key={i} className="absolute left-0 flex items-center gap-1" style={{ bottom: `${5 + (i + 1) * STEP - 5}px` }}>
            <span className={i < marks ? 'h-0.5 w-3 rounded bg-ink' : 'h-0.5 w-2 rounded bg-ink-3'} />
            <span className="nums text-[10px] leading-[10px] font-extrabold text-ink">{i + 1}</span>
          </span>
        ))}
      </div>
      {marks >= TIDE_MARKS && <span className="absolute bottom-0 left-1/2 -translate-x-1/2"><Rescue flag={flag} size={64} /></span>}
      <span className="absolute right-3" style={{ top: TOP }}><Squid mood={mood} lookAt={lookAt} size={60} /></span>
    </div>
  );
}
