// The slim strip above the playfield: who I am splashing against and how far along they are. Never their points.
import { Check } from 'lucide-react';
import { OtterAvatar, cx } from '@/core/ui';
import type { Side } from './sides';

export function PartnerStrip({ side, p, done = false, className }: { side: Side; p: number; done?: boolean; className?: string }) {
  const at = done ? 100 : Math.max(0, Math.min(100, p));
  return (
    <div className={cx('flex h-7 items-center gap-2 px-3', className)} data-testid="sd-strip" role="img" aria-label={done ? `${side.name} is done` : `${side.name}, ${at} percent`}>
      <OtterAvatar look={side.otter} size={26} animated={false} />
      <span className="max-w-24 truncate text-xs font-extrabold text-ink-2">{side.name}</span>
      <span className="relative h-2.5 min-w-0 flex-1 overflow-hidden rounded-pill bg-surface-2">
        <span className="absolute inset-y-0 left-0 w-full origin-left rounded-pill transition-transform duration-300 ease-linear" style={{ background: side.color, transform: `scaleX(${at / 100})` }} />
      </span>
      <span className={cx('flex size-5 items-center justify-center rounded-pill', done ? 'bg-good text-good-ink' : 'border-2 border-line-strong')}>{done && <Check size={14} aria-hidden="true" />}</span>
    </div>
  );
}
