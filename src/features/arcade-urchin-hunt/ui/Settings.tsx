// The board's own rows in a pause sheet or menu.
import { Switch } from '@/core/ui';
import { useMySetting } from '@/core/services';
import { useComfort } from '@/kits/arcade-kit';
import { GAME } from '../data/docs';
import { CAREFUL, CAREFUL_HUNT, GUIDES } from './people';

export function BoardSettings({ note }: { note?: string }) {
  const [comfort] = useComfort(GAME);
  const [careful, setCareful] = useMySetting(CAREFUL, false);
  const [hunt, setHunt] = useMySetting(CAREFUL_HUNT, true);
  const [guides, setGuides] = useMySetting(GUIDES, true);
  const calm = comfort === 'calm';
  return (
    <div className="flex flex-col gap-1">
      {note && <p className="pb-1 text-sm text-ink-2">{note}</p>}
      <Switch label="Careful taps" description="Tap to choose a cell, then press a button." value={careful} onChange={(v) => void setCareful(v)} />
      <Switch
        label="Careful taps in The Hunt" description={calm ? 'Always on at calm comfort.' : 'On by default: a stray tap costs a turn there.'}
        value={calm || hunt} disabled={calm} onChange={(v) => void setHunt(v)}
      />
      <Switch label="Guide lines when sliding" value={guides} onChange={(v) => void setGuides(v)} />
    </div>
  );
}
