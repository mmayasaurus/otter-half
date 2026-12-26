import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Card, ListRow, SegmentedControl, Sheet, Switch, toast } from '@/core/ui';
import { ComfortSheet } from '@/kits/table-shell-kit';
import { TOAST } from '../content/copy';
import { useHub } from '../data/useHub';

const keep = (saving: Promise<void>): void => {
  saving.catch((err: unknown) => {
    console.error('[table-nook] could not keep the setting', err);
    toast(TOAST.failed);
  });
};

export function SettingsSheet({ open, onClose }: { open: boolean; onClose(): void }) {
  const hub = useHub();
  const [comfort, setComfort] = useState(false);
  return (
    <>
      <Sheet open={open} onClose={onClose} title="Table settings">
        <div className="flex flex-col gap-5">
          <div>
            <p className="mb-2 px-1 text-sm font-extrabold">Shelf layout</p>
            <SegmentedControl
              label="Shelf layout"
              options={[{ value: 'tiles', label: 'Tiles' }, { value: 'list', label: 'List' }]}
              value={hub.layout}
              onChange={(v) => keep(hub.setLayout(v))}
            />
          </div>
          <Switch
            label="Show “Still fancy this one?” cards"
            description="Now and then, one card about a match that has gone quiet. Only you see yours."
            value={hub.quietCards}
            onChange={(on) => keep(hub.setQuietCards(on))}
          />
          <Card padded={false}>
            <ListRow leading={<SlidersHorizontal size={22} aria-hidden="true" />} title="Comfort settings for every table game" clamp={false} chevron onClick={() => setComfort(true)} />
          </Card>
        </div>
      </Sheet>
      <ComfortSheet open={comfort} onClose={() => setComfort(false)} />
    </>
  );
}
