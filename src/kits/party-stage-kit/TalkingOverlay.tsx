import { useId, useRef } from 'react';
import type { JSX } from 'react';
import { Button } from '@/core/ui';
import { LanternGlyph } from './glyphs';
import { useStageLabels } from './labels';
import { Overlay } from './Overlay';
import { useMotion } from './parts';
import type { TalkingOverlayProps } from './types';

/** The game steps back while you talk. It measures nothing, counts nothing and never leaves by itself. */
export function TalkingOverlay(p: TalkingOverlayProps): JSX.Element {
  const labels = useStageLabels();
  const motion = useMotion();
  const titleId = useId();
  const button = useRef<HTMLButtonElement | null>(null);
  return (
    <Overlay tone="scrim" labelledBy={titleId} initialFocus={button} fade={motion} onEscape={p.onResume}>
      <div data-stage="TalkingOverlay" className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-8">
        <div className="m-auto flex w-full max-w-[19rem] flex-col items-center gap-4 rounded-card bg-surface px-6 pb-7 pt-6 text-center shadow-pop">
          <LanternGlyph size={104} glow={motion} className="text-ink-2" />
          <h2 id={titleId} className="font-display text-[1.625rem] font-semibold leading-tight">{p.title ?? labels.talking.title}</h2>
          <Button ref={button} variant="secondary" block className="mt-2" onClick={p.onResume}>{labels.talking.resume}</Button>
        </div>
      </div>
    </Overlay>
  );
}
