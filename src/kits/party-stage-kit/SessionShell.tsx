// The frame every party session sits in: title, step dots, both otters (me left, partner right) and a thumb zone.
import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { Check } from 'lucide-react';
import { Screen } from '@/core/ui';
import { PartnerBadgeGlyph } from './glyphs';
import { useStageLabels } from './labels';
import { stepRow } from './logic';
import { PartnerOtter } from './PartnerOtter';
import { cx, useLargeText, useMotion } from './parts';
import type { PartnerState, SessionShellProps, Who } from './types';

const TIP_MS = 2000;

function StepRow(p: { step?: number; steps?: number }): JSX.Element | null {
  const labels = useStageLabels();
  const row = stepRow(p.step, p.steps);
  if (row.kind === 'none') return null;
  const name = labels.stepOf(row.step + 1, row.steps);
  if (row.kind === 'counter') {
    return (
      <div role="img" aria-label={name} data-step-row="counter" className="mx-auto flex max-w-[15rem] items-center gap-2.5 pb-1.5">
        <span aria-hidden="true" className="h-1 flex-1 overflow-hidden rounded-pill bg-line">
          <span className="block h-full rounded-pill bg-primary" style={{ width: `${row.fraction * 100}%` }} />
        </span>
        <span aria-hidden="true" className="nums text-[0.8125rem] font-bold leading-none text-ink-2">{row.text}</span>
      </div>
    );
  }
  return (
    <div role="img" aria-label={name} data-step-row="dots" className="flex min-h-[0.875rem] items-center justify-center gap-1.5 pb-1.5">
      {row.dots.map((d, i) => (
        <span key={i} aria-hidden="true" data-dot={d}
          className={cx('flex flex-none items-center justify-center rounded-full',
            d === 'done' && 'h-2 w-2 bg-primary text-primary-ink',
            d === 'current' && 'h-2.5 w-2.5 border-2 border-primary bg-surface',
            d === 'todo' && 'h-2 w-2 border-[1.5px] border-line-strong')}>
          {d === 'done' ? <Check size={6} strokeWidth={5} aria-hidden="true" /> : null}
          {d === 'current' ? <span className="h-1 w-1 rounded-full bg-primary" /> : null}
        </span>
      ))}
    </div>
  );
}

function PartnerSpot(p: { partner: Who; state?: PartnerState }): JSX.Element {
  const labels = useStageLabels();
  const motion = useMotion();
  const [tip, setTip] = useState(0);
  const first = useRef(p.state);
  const changed = useRef(false);
  if (p.state !== first.current) changed.current = true;

  useEffect(() => {
    if (tip === 0) return undefined;
    const id = setTimeout(() => setTip(0), TIP_MS);
    return () => clearTimeout(id);
  }, [tip]);

  const otter = <PartnerOtter who={p.partner} size={32} mood={p.state === 'thinking' ? 'curious' : 'idle'} silent />;
  if (!p.state) return <span className="-ml-2 inline-flex">{otter}</span>;

  const label = labels.partner[p.state](p.partner.name);
  return (
    <span className="relative -ml-3.5 inline-flex">
      <button type="button" aria-label={label} data-partner-state={p.state} onClick={() => setTip((n) => n + 1)}
        className="relative inline-flex h-11 w-11 items-center justify-center rounded-full">
        <span className={cx('inline-flex rounded-full', p.state === 'away' && 'opacity-60')}>{otter}</span>
        <span key={p.state} aria-hidden="true" data-partner-badge={p.state}
          className={cx('absolute bottom-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-surface shadow-card',
            p.state === 'sealed' && motion && changed.current && 'psk-scale-in')}>
          <PartnerBadgeGlyph state={p.state} motion={motion} />
        </span>
      </button>
      {tip > 0 ? (
        <span role="status" data-partner-tip=""
          className={cx('absolute right-0 top-full z-10 w-max max-w-[13rem] rounded-[0.75rem] bg-ink px-3 py-2 text-[0.8125rem] font-bold leading-snug text-bg shadow-pop', motion && 'psk-fade')}>
          {label}
        </span>
      ) : null}
    </span>
  );
}

export function SessionShell(p: SessionShellProps): JSX.Element {
  const labels = useStageLabels();
  const hasSteps = stepRow(p.step, p.steps).kind !== 'none';
  // At a very large text size the header row has no room for a title beside both otters: it gets a row of its own.
  const large = useLargeText();
  return (
    <Screen
      title={large ? <span className="psk-sr-only">{p.title}</span> : p.title}
      back={p.onExit}
      backLabel={labels.exit}
      actions={(
        <>
          <span className="flex items-center">
            <span className="inline-flex"><PartnerOtter who={p.me} size={32} silent /></span>
            <PartnerSpot partner={p.partner} state={p.partnerState} />
          </span>
          {p.menu}
        </>
      )}
      headerExtra={hasSteps || large ? (
        <>
          {large ? <p aria-hidden="true" data-large-title="" className="pb-2 font-display text-[1.3125rem] font-semibold leading-tight text-ink [overflow-wrap:anywhere]">{p.title}</p> : null}
          <StepRow step={p.step} steps={p.steps} />
        </>
      ) : undefined}
      footer={p.footer}
    >
      <div data-stage="SessionShell" className="flex flex-col gap-4">{p.children}</div>
    </Screen>
  );
}
