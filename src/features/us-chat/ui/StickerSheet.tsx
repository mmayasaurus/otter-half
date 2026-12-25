import type { ReactElement } from 'react';
import { useMySetting } from '@/core/services';
import { Sheet } from '@/core/ui';
import { STICKERS, Sticker } from '@/kits/us-common-kit';
import { SETTING } from '../data/live';
import { pushRecent } from '../logic/reactions';

const RECENT_MAX = 8;
/** A Recent row only helps when the whole set does not fit on one screen anyway. */
const RECENT_FROM = 13;

export function StickerSheet({ open, onClose, onPick }: { open: boolean; onClose(): void; onPick(id: string): void }): ReactElement {
  const [recent, setRecent] = useMySetting<string[]>(SETTING.stickers, []);
  const known = recent.flatMap((id) => STICKERS.find((s) => s.id === id) ?? []);
  const cell = (id: string, label: string): ReactElement => (
    <button
      key={id} type="button" aria-label={label}
      className="grid aspect-square min-h-11 place-items-center rounded-card transition-transform duration-150 active:scale-90 active:bg-surface-2"
      onClick={() => {
        setRecent(pushRecent(recent, id, RECENT_MAX));
        onClose();
        onPick(id);
      }}
    >
      <Sticker id={id} size={72} />
    </button>
  );
  return (
    <Sheet open={open} onClose={onClose} title="Stickers">
      {STICKERS.length >= RECENT_FROM && known.length ? (
        <>
          <h3 className="mb-1 text-sm font-extrabold text-ink-2">Recent</h3>
          <div className="mb-4 grid grid-cols-4 gap-1">{known.map((s) => cell(s.id, s.label))}</div>
        </>
      ) : null}
      <div className="grid grid-cols-4 gap-1">{STICKERS.map((s) => cell(s.id, s.label))}</div>
    </Sheet>
  );
}
