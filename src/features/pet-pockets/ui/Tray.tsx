// "In your pocket": up to three wrapped bundles, and nothing that says there are more (spec 3.1, item 4).
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { haptics } from '@/core/fx';
import { notify } from '@/core/services';
import { Section, cx } from '@/core/ui';
import { ItemArt } from '@/kits/pet-goods-kit';
import { parcelKey } from '../act/paper';
import { S } from '../content/strings';
import type { TrayEntry } from '../logic/parcels';

const cleared = new Set<string>();

export function Tray({ entries, partnerName, onOpen }: { entries: readonly TrayEntry[]; partnerName: string; onOpen(key: string): void }): ReactNode {
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    for (const e of entries) {
      if (e.kind !== 'paper' || cleared.has(e.id)) continue;
      cleared.add(e.id);
      notify.clear(parcelKey(e.id)).catch((error: unknown) => {
        cleared.delete(e.id);
        console.warn('pet-pockets: clearing a parcel notice', error);
      });
    }
    const known = seen.current;
    seen.current = new Set([...(known ?? []), ...entries.map((e) => e.key)]);
    const arrived = known ? entries.filter((e) => !known.has(e.key)).map((e) => e.key) : [];
    if (arrived.length === 0) return;
    setFresh(new Set(arrived));
    haptics.tap();
  }, [entries]);
  if (entries.length === 0) return null;
  return (
    <Section title={S.home.tray} data-testid="tray">
      <ul className="m-0 flex list-none gap-2 p-0">
        {entries.map((e, i) => (
          <li key={e.key} className={cx('min-w-[72px] flex-1', entries.length === 1 && 'max-w-[60%]')}>
            <button type="button" onClick={() => onOpen(e.key)} data-key={e.key}
              className="pk-press flex w-full flex-col items-center gap-1 rounded-card border border-line bg-surface px-2 py-3 shadow-card focus-visible:outline-3 focus-visible:outline-tone">
              <span className={fresh.has(e.key) ? 'pk-arrive' : 'pk-bob'} style={fresh.has(e.key) ? undefined : { animationDelay: `${i * -1.1}s` }}>
                <ItemArt itemId={e.wrap} size={56} decorative />
              </span>
              <span className="text-sm leading-tight font-bold [overflow-wrap:anywhere]">{S.home.from(partnerName)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Section>
  );
}
