// The keepsake shelf and blanket rail up close, and the den's settings (spec 3.5, 9).
import { Button, EmptyState, SegmentedControl, Sheet, Stack, Switch, formatDate } from '@/core/ui';
import { sfx } from '@/core/fx';
import { useMySetting, useSpaceSetting } from '@/core/services';
import { ItemArt, getItem } from '@/kits/pet-goods-kit';
import { provenance } from '../content/provenance';
import { S } from '../content/strings';
import { byColumn, piecesIn } from '../logic/pieces';
import { fixtureOfSlot } from '../logic/rooms';
import { useDen, type SoundSetting } from '../store/den';
import type { RoomKey } from '../types';

export function ShelfSheet({ room, fixture, editable, onClose, onChange }: {
  room: RoomKey; fixture: string | null; editable: boolean; onClose(): void; onChange(): void;
}) {
  const den = useDen();
  const rail = fixture === 'rack';
  const pieces = piecesIn(den.state, room).filter((p) => p.spot.slot && fixtureOfSlot(p.spot.slot) === fixture).sort(byColumn);
  return (
    <Sheet
      open={fixture !== null} onClose={onClose} title={rail ? S.shelf.rail : S.shelf.title}
      footer={editable ? <Button block variant="secondary" onClick={onChange}>{S.shelf.change}</Button> : undefined}
    >
      {pieces.length === 0
        ? <EmptyState compact icon={rail ? '🧶' : '🐚'} title={rail ? S.shelf.emptyRail : S.shelf.empty} />
        : (
          <ul className="flex flex-col gap-3 pb-3">
            {pieces.map(({ id, item, def }) => (
              <li key={id} className="flex items-start gap-3">
                <span className="shrink-0 rounded-control bg-surface-2 p-1.5"><ItemArt itemId={item.itemId} size={56} decorative {...(item.variant ? { variant: item.variant } : {})} {...(item.meta ? { meta: item.meta } : {})} /></span>
                <div className="min-w-0 pt-0.5">
                  <p className="font-display text-lg leading-tight text-ink">{def.name}</p>
                  <p className="text-ink-2">{getItem(item.itemId)?.blurb}</p>
                  <p className="pt-0.5 text-sm text-ink-3">{provenance(item, { date: formatDate(item.acquiredAt), ...(item.giftedBy ? { giver: item.giftedBy === den.me.id ? 'you' : den.personName(item.giftedBy) } : {}) })}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
    </Sheet>
  );
}

export function SettingsSheet({ open, onClose }: { open: boolean; onClose(): void }) {
  const [sound, setSound] = useMySetting<SoundSetting>('pet-holt.sound', 'tap');
  const [flags, setFlags] = useMySetting('pet-holt.flags', true);
  const [feed, setFeed] = useSpaceSetting('pet-holt.feed', true);
  return (
    <Sheet open={open} onClose={onClose} title={S.settings.title}>
      <Stack gap={5} className="pb-4">
        <div className="flex flex-col gap-2">
          <p className="font-semibold text-ink">{S.settings.sounds}</p>
          <SegmentedControl
            label={S.settings.sounds} value={sound} options={[{ value: 'off', label: S.settings.off }, { value: 'tap', label: S.settings.tap }]}
            onChange={(value) => { void setSound(value); if (value === 'tap') sfx.play('pop'); }}
          />
          <p className="text-sm text-ink-2">{S.settings.soundsHelp}</p>
        </div>
        <Switch label={S.settings.flags} description={S.settings.flagsHelp} value={flags} onChange={(on) => { void setFlags(on); }} />
        <Switch label={S.settings.feed} description={S.settings.feedHelp} value={feed} onChange={(on) => { void setFeed(on); }} />
        <div className="rounded-card bg-surface-2 p-4">
          <p className="pb-1 font-display text-lg text-ink">{S.settings.promises}</p>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-ink-2">{S.settings.promiseList.map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
      </Stack>
    </Sheet>
  );
}
