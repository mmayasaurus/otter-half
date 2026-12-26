// A finished drawing: the whole picture first, then the way it was drawn for whoever asks.
import { useMemo, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { sfx, useReducedMotion } from '@/core/fx';
import { Button } from '@/core/ui';
import { DrawingReplay, decodeDrawing, encodeDrawing } from '@/kits/party-canvas-kit';
import type { Drawing } from '@/kits/party-canvas-kit';

export function FinishedPage({ drawing, alt, speed, color, scrub = false }: {
  drawing: Drawing; alt: string; speed: 1 | 2; color: string;
  /** with a scrubber (the doodle card); otherwise just "Watch again" */
  scrub?: boolean;
}) {
  const calm = useReducedMotion();
  const [open, setOpen] = useState(false);
  // without timing there is nothing to play, so the kit shows the finished page
  const still = useMemo(() => decodeDrawing(encodeDrawing(drawing, { timing: false })), [drawing]);
  // with reduced motion the kit itself starts at the finished picture
  if (open || calm) {
    return <DrawingReplay drawing={drawing} alt={alt} scrub={scrub} skippable autoPlay={!calm} speed={speed} tipColor={color || undefined} />;
  }
  const Icon = scrub ? Play : RotateCcw;
  return (
    <div className="flex flex-col items-center gap-2" data-testid="finished-page">
      <DrawingReplay drawing={still} alt={alt} autoPlay={false} />
      <Button variant="secondary" size="sm" icon={Icon} className="min-h-11" onClick={() => { sfx.play('whoosh', { volume: 0.5 }); setOpen(true); }}>
        {scrub ? 'Play it back' : 'Watch again'}
      </Button>
    </div>
  );
}
