// The three ways a sealed pair is drawn: a clam shell, the kettle's teacup and an envelope. Decorative only.
import type { JSX } from 'react';
import { cx } from '@/core/ui';
import { Fx } from '@/kits/rpg-art';
import type { RevealStyle } from './types';

const EDGE = { stroke: 'var(--oh-line-strong)', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

function Shell({ open, size }: { open: boolean; size: number }): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{ overflow: 'visible' }}>
      <g className="rpgu-a-lid" style={{ transformOrigin: '32px 38px', transform: open ? 'translateY(-14px) rotate(-14deg)' : undefined }}>
        <path d="M8 36C6 20 18 9 32 9s26 11 24 27c-6 3-10-1-16 2-5 2.5-11 2.5-16 0-6-3-10 1-16-2z" fill="var(--oh-shell-soft)" {...EDGE} />
        <path d="M32 11v26M23 13c-3 7-4 15-3 24M41 13c3 7 4 15 3 24M15 19c-2 5-2 11-1 17M49 19c2 5 2 11 1 17" stroke="var(--oh-shell)" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </g>
      {open && <><circle cx="33" cy="33" r="7.5" className="fill-pearl-soft dark:fill-pearl" stroke="var(--oh-pearl)" strokeWidth="2" /><path d="M29 32c.5-2 2-3.2 4-3.4" className="stroke-surface dark:stroke-ink" strokeWidth="2" fill="none" strokeLinecap="round" /></>}
      <path d="M8 36c3 13 12 20 24 20s21-7 24-20c-6 3-10-1-16 2-5 2.5-11 2.5-16 0-6-3-10 1-16-2z" fill="var(--oh-shell-soft)" {...EDGE} />
      <path d="M20 41c1 5 3 9 6 12M32 42v13M44 41c-1 5-3 9-6 12" stroke="var(--oh-shell)" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function Envelope({ open, size }: { open: boolean; size: number }): JSX.Element {
  const soft = 'var(--oh-accent-soft)';
  if (open) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{ overflow: 'visible' }}>
        <path d="M7 25 28 5c3-2.5 5-2.5 8 0l21 20z" fill={soft} {...EDGE} />
        <path d="M14 11c0-1.5 1-2 2-2h32c1 0 2 .5 2 2v34H14z" fill="var(--oh-surface)" {...EDGE} />
        <path d="M20 16h24M20 22h24M20 28h15" stroke="var(--oh-ink-3)" strokeWidth="2" strokeLinecap="round" />
        <path d="M7 25l22 17c2 1.5 4 1.5 6 0l22-17v26c0 2-1 3-3 3H10c-2 0-3-1-3-3z" fill={soft} {...EDGE} />
        <path d="M8 53l17-14M56 53 39 39" {...EDGE} fill="none" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{ overflow: 'visible' }}>
      <path d="M7 24c0-2 1-3 3-3h44c2 0 3 1 3 3v27c0 2-1 3-3 3H10c-2 0-3-1-3-3z" fill={soft} {...EDGE} />
      <path d="M8 53l19-15M56 53 37 38" {...EDGE} fill="none" />
      <path d="M8 22l20 18c3 2 5 2 8 0l20-18" fill={soft} {...EDGE} />
      <circle cx="32" cy="40" r="6.5" fill="var(--oh-accent)" /><path d="M29 40c2-3 4 3 6 0" stroke="var(--oh-surface)" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** A lidded teacup: what an answer waits in while the kettle is on. */
function Cup({ size }: { size: number }): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M47 32c10-2 11 12-1 12" fill="none" {...EDGE} strokeWidth="4" />
      <path d="M13 28h36c0 16-6 25-18 25S13 44 13 28z" fill="var(--oh-cove-soft)" {...EDGE} />
      <path d="M17 36q5-4 9 0t9 0 9 0" stroke="var(--oh-cove)" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M10 28c2-8 11-12 21-12s19 4 21 12z" fill="var(--oh-surface)" {...EDGE} /><circle cx="31" cy="13" r="3.5" fill="var(--oh-accent)" {...EDGE} />
      <path d="M12 57h38" {...EDGE} />
    </svg>
  );
}

function Kettle({ steaming, lively, size }: { steaming: boolean; lively: boolean; size: number }): JSX.Element {
  const rattle = cx(lively && 'rpgu-a-rattle');
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" aria-hidden="true" style={{ overflow: 'visible' }}>
      {steaming && (
        <g stroke="var(--oh-line-strong)" strokeWidth="3.5" fill="none" strokeLinecap="round">
          {[[66, 18, 0], [73, 10, 180], [58, 8, 360]].map(([x, y, wait]) => (
            <path key={x} className={cx(lively && 'rpgu-a-steam')} style={{ animationDelay: `${wait}ms` }} d={`M${x} ${y + 10}c-5-4 5-7 0-12s3-7 0-10`} />
          ))}
        </g>
      )}
      <path d="M20 34C18 12 58 12 56 34" fill="none" stroke="var(--oh-ink-2)" strokeWidth="4" strokeLinecap="round" />
      <path d="M56 46c8-2 8-14 15-16l3 4c-5 5-5 19-17 24z" fill="var(--oh-cove-soft)" {...EDGE} />
      <path d="M16 40c0-5 9-8 22-8s22 3 22 8c3 8 3 17-1 26-3 5-39 5-42 0-4-9-4-18-1-26z" fill="var(--oh-cove-soft)" {...EDGE} />
      <path d="M17 56c7-4 12 3 20 0s13-4 22 0" stroke="var(--oh-cove)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <g className={rattle} style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
        <path d="M24 34c2-6 26-6 28 0z" fill="var(--oh-surface)" {...EDGE} /><circle cx="38" cy="26" r="3.5" fill="var(--oh-accent)" {...EDGE} />
      </g>
    </svg>
  );
}

/** A closed seal as it sits on a slot. */
export function SealArt({ style, size = 56 }: { style: RevealStyle; size?: number }): JSX.Element {
  if (style === 'envelope') return <Envelope open={false} size={size} />;
  return style === 'kettle' ? <Cup size={size} /> : <Shell open={false} size={size} />;
}

/** The overlay of the reveal. `t` is the timeline position in ms; the panel owns the clock. */
export function RevealStage({ style, t }: { style: RevealStyle; t: number }): JSX.Element {
  const leaving = t >= 800 && 'rpgu-a-away';
  if (style === 'kettle') {
    return (
      <span className="rpgu-stage" data-reveal="kettle" aria-hidden="true">
        <span className={cx(leaving)}><span className="block rpgu-a-settle-in"><Kettle steaming={t >= 300} lively size={96} /></span></span>
      </span>
    );
  }
  const open = t >= (style === 'shell' ? 540 : 450);
  const Art = style === 'shell' ? Shell : Envelope;
  return (
    <span className="rpgu-stage" data-reveal={style} aria-hidden="true">
      {(['l', 'r'] as const).map((side) => (
        <span key={side} className={cx('relative', leaving)}>
          <span className={cx('block', side === 'l' ? 'rpgu-a-from-l' : 'rpgu-a-from-r')}>
            <span className={cx('block', style === 'shell' && t >= 300 && !open && 'rpgu-a-wobble')}><Art open={open} size={84} /></span>
          </span>
          {style === 'shell' && open && <Fx kind="shell-crack" at={[50, 50]} size={110} />}
        </span>
      ))}
    </span>
  );
}
