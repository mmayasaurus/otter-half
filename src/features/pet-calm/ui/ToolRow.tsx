import { ListRow } from '@/core/ui';
import { lastTimeLine } from '../logic/menu';
import type { MenuEntry, Recent } from '../types';

export function ToolRow({ entry, recent, onOpen }: { entry: MenuEntry; recent?: Recent; onOpen: () => void }) {
  const last = recent ? lastTimeLine(entry, recent.variant) : null;
  return (
    <ListRow
      leading={entry.icon}
      title={entry.name}
      clamp={false}
      subtitle={
        <>
          {entry.blurb}
          <span className="mt-0.5 block font-bold text-ink-2">{entry.lengthLabel}</span>
          {last && <span className="block font-bold text-tone">{last}</span>}
        </>
      }
      onClick={onOpen}
    />
  );
}
