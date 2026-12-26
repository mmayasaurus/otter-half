// "Drifted in for you": up to three doodle notes I have not opened (spec 3.1).
import type { ReactElement } from 'react';
import { cx } from '@/core/ui';
import { WrappedFace } from './cards';
import { COPY } from './content/copy';
import type { Item } from './types';

export function GiftStrip({ gifts, from, untying, still, onOpen }: { gifts: Item[]; from: string; untying: string | null; still: boolean; onOpen(id: string): void }): ReactElement {
  const more = gifts.length - 3;
  return (
    <section aria-label={COPY.giftStrip} className="relative z-[1] flex shrink-0 items-center gap-3 border-b border-line bg-accent-soft px-4 py-2.5">
      <div className="min-w-0 flex-1 leading-tight">
        <h2 className="text-base font-semibold text-ink">{COPY.giftStrip}</h2>
        <p className="truncate text-sm text-ink-2">{COPY.giftFrom(from)}</p>
      </div>
      <div className="flex items-center gap-2.5">
        {gifts.slice(0, 3).map((gift, i) => (
          <button
            key={gift.id} type="button" onClick={() => onOpen(gift.id)} aria-label={`${COPY.giftFrom(from)}. Open it`}
            className={cx('h-[4.7rem] w-[3.75rem] rounded-[4px]', !still && 'usb-float')} style={{ rotate: `${[-3, 2, 4][i]}deg`, animationDelay: `${i * -1.3}s` }}
          >
            <WrappedFace width={60} from={from} untying={untying === gift.id} />
          </button>
        ))}
        {more > 0 && <span className="nums font-bold text-ink-2">+{more}</span>}
      </div>
    </section>
  );
}
