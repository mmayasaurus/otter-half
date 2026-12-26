import { useId, useState } from 'react';
import type { ReactElement } from 'react';
import { motion } from 'motion/react';
import type { Member } from '@/core/sdk';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useToday } from '@/core/services';
import { DEFAULT_OTTER_LOOK, OtterAvatar, Sheet, cx, formatDay } from '@/core/ui';
import { dealInput, useKit } from '../store';
import { useDepthDial } from '../hooks';
import { COPY, DEPTHS } from '../text';
import type { DialDepth, LocalDay } from '../types';
import { Ripples } from './DepthBadge';
import './prompts.css';

const STOPS: DialDepth[] = [1, 2, 3];

/** How deep questions go. Shows my own stop and where the two of you meet, never the partner's stop. */
export function DepthDial({ compact }: { compact?: boolean }): ReactElement {
  const dial = useDepthDial();
  const kit = useKit();
  const today = useToday();
  const ends = dealInput(kit, false).firstWeekEnds;
  const view = (
    <DepthDialView mine={dial.mine} together={kit.partner ? dial.effective : null} me={kit.me} onPick={dial.setMine}
      splashUntil={ends && today < ends ? ends : null} />
  );
  return compact ? <CompactDial effective={dial.effective}>{view}</CompactDial> : view;
}

export function CompactDial({ effective, children }: { effective: DialDepth; children: ReactElement }): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="pk-badge pk-badge--button" data-depth={effective} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Ripples depth={effective} size={18} /><span className="oh-sr">Question depth: </span>{DEPTHS[effective].label}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="How deep?">{children}</Sheet>
    </>
  );
}

export function DepthDialView({ mine, together, me, splashUntil, onPick }: {
  mine: DialDepth; together: DialDepth | null; me: Member | null; splashUntil: LocalDay | null; onPick(d: DialDepth): void;
}): ReactElement {
  const name = useId();
  const reduced = useReducedMotion();
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="My depth" className="pk-gauge">
        {STOPS.map((d) => (
          <label key={d} className="pk-stop" data-depth={d} data-on={mine === d}>
            <input type="radio" name={name} className="pk-hidden-input" checked={mine === d} onChange={() => {
              sfx.play('splash', { pitch: [1.25, 1, 0.75][d - 1] });
              haptics.tap();
              onPick(d);
            }} />
            <StopArt depth={d} />
            <span className="pk-stop__lane" aria-hidden="true">
              {mine === d && (
                <motion.span layoutId={reduced ? undefined : `${name}-otter`} transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
                  <span className={cx('block', !reduced && 'pk-bob')}><OtterAvatar look={me?.otter ?? DEFAULT_OTTER_LOOK} size={52} mood="calm" animated={false} /></span>
                </motion.span>
              )}
            </span>
            <span className="pk-stop__words">
              <span className="font-display text-xl leading-tight">{DEPTHS[d].label}{mine === d && <> <span className="ml-1 whitespace-nowrap align-middle font-body text-sm font-bold">my stop</span></>}</span>
              <span className="pk-stop__blurb text-sm">{DEPTHS[d].blurb}</span>
              {together === d && <span className="pk-buoy"><Buoy /><span className="min-w-0">{"Together you're at: "}{DEPTHS[d].label}</span></span>}
            </span>
          </label>
        ))}
      </div>
      {splashUntil && <p className="rounded-control bg-primary-soft px-3 py-2 text-sm font-semibold text-ink">First week: Splash only until {formatDay(splashUntil)}</p>}
      <p className="text-sm text-ink-2">{COPY.dialRule}</p>
      <p className="text-sm text-ink-2">{COPY.diveRule}</p>
    </div>
  );
}

function Buoy(): ReactElement {
  return (
    <svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true" className="flex-none">
      <path d="M9 1v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M5 14 7 5h4l2 9Z" fill="var(--oh-accent)" />
      <path d="M6.2 9.6h5.6" stroke="var(--oh-accent-ink)" strokeWidth="1.8" />
      <path d="M1.5 14h15q-1 4.6-7.5 4.6T1.5 14Z" fill="currentColor" />
    </svg>
  );
}

/** Surface shimmer, kelp, a lantern: what you would see at that depth. */
function StopArt({ depth }: { depth: DialDepth }): ReactElement {
  return (
    <svg className="pk-stop__art" viewBox="0 0 120 84" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      {depth === 1 && <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M20 16q9-6 18 0t18 0 18 0 18 0 18 0" /><path d="M62 28q7-5 14 0t14 0 14 0" opacity=".6" /><path d="M84 40q6-4 12 0t12 0" opacity=".35" /></g>}
      {depth === 2 && <g fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"><path d="M104 90q-9-16 0-32t-2-34" /><path d="M88 90q7-12 0-24t2-20" opacity=".7" /><path d="M104 62q8-3 10-10M103 42q-9-2-11-9M88 68q-8-2-10-9" strokeWidth="5" /></g>}
      {depth === 3 && <g><circle cx="98" cy="40" r="30" fill="var(--oh-select)" opacity=".16" /><circle cx="98" cy="40" r="18" fill="var(--oh-select)" opacity=".26" /><path d="M90 32h16l-2 18H92Z" fill="var(--oh-select)" /><path d="M89 31h18M91 51h14M98 31v-6m-5 1q5-7 10 0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></g>}
    </svg>
  );
}
