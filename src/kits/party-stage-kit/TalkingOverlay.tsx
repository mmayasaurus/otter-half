import { useRef } from 'react';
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
  const title = p.title ?? labels.talking.title;
  const button = useRef<HTMLButtonElement | null>(null);
  return (
    <Overlay tone="scrim" label={title} initialFocus={button} fade={motion} onDismiss={p.onResume}>
      <div data-stage="TalkingOverlay" className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-8">
        <div className="m-auto flex w-full max-w-[19rem] flex-col items-center gap-4 rounded-card bg-surface px-6 pb-7 pt-6 text-center shadow-pop">
          <LanternGlyph size={104} glow={motion} className="text-ink-2" />
          <h2 className="max-w-full [overflow-wrap:anywhere] font-display text-[1.625rem] font-semibold leading-tight">{title}</h2>
          <Button ref={button} variant="secondary" block className="mt-2" onClick={p.onResume}>{labels.talking.resume}</Button>
        </div>
      </div>
    </Overlay>
  );
}
