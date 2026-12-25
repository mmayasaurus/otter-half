import type { JSX } from 'react';
import { BarnacleGlyph } from './glyphs';
import { useStageLabels } from './labels';
import { cx, useCopyGuard, useMotion } from './parts';
import type { HostLineProps } from './types';

/** Barnacle, the house otter, says one line. */
export function HostLine(p: HostLineProps): JSX.Element {
  const labels = useStageLabels();
  const motion = useMotion();
  useCopyGuard('HostLine', [p.text]);
  return (
    <div role="img" aria-label={labels.host(p.text)} data-stage="HostLine" className="flex items-end gap-2">
      <BarnacleGlyph size={32} />
      <p key={p.text} className={cx('min-w-0 rounded-[1rem] rounded-bl-[0.25rem] bg-surface-2 px-3.5 py-2.5 text-[0.9375rem] font-semibold leading-snug text-ink [overflow-wrap:anywhere]', motion && 'psk-host-in')}>
        {p.text}
      </p>
    </div>
  );
}
