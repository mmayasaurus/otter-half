import { useState, type JSX } from 'react';
import { sfx } from '@/core/fx';
import { Button, Sheet, toast } from '@/core/ui';
import { describeLook, HeroFigure } from '@/kits/rpg-art';
import type { HeroBuild } from '@/kits/rpg-engine';
import { rpg } from '@/kits/rpg-save';
import { cleanName } from '@/kits/rpg-ui';
import { GROWTH, say, SHEET, WIZARD } from '../content/copy';
import { NAME_MAX } from '../core';
import { ColorRows, TrimOffer } from '../parts/LookParts';
import { attempt, useSeen } from '../saveReads';
import { NameField } from './steps/NameStep';
import { TemperamentPicker } from './steps/TemperamentsStep';

export type EditWhat = 'name' | 'colors' | 'temper';
interface EditProps { hero: HeroBuild; theirs: HeroBuild | undefined; onClose(): void }

/** Mounted while it is open, so every visit starts from what is saved. */
function useSave(onClose: () => void): { busy: boolean; save(patch: Parameters<typeof rpg.updateHero>[0]): Promise<void> } {
  const [busy, setBusy] = useState(false);
  return {
    busy,
    save: async (patch) => {
      setBusy(true);
      const ok = await attempt(() => rpg.updateHero(patch));
      setBusy(false);
      if (!ok) return;
      sfx.play('success', { volume: 0.5 });
      toast(say(SHEET.saved), { key: 'rpg-hero', tone: 'good' });
      onClose();
    },
  };
}

function EditName({ hero, theirs, onClose }: EditProps): JSX.Element {
  const [value, setValue] = useState(hero.name);
  const { busy, save } = useSave(onClose);
  const name = cleanName(value, NAME_MAX);
  const done = (): void => { if (name && !busy) void (name === hero.name ? onClose() : save({ name })); };
  return (
    <Sheet
      open onClose={onClose} title={say(SHEET.editName)} tone="adventure"
      footer={<Button block loading={busy} disabled={!name} onClick={done}>{say(GROWTH.save)}</Button>}
    >
      <NameField value={value} seed={hero.memberId} onChange={setValue} onSubmit={done} theirName={theirs?.name} />
    </Sheet>
  );
}

function EditColors({ hero, theirs, onClose }: EditProps): JSX.Element {
  const [look, setLook] = useState(hero.look);
  const { busy, save } = useSave(onClose);
  const [seen, markSeen] = useSeen();
  const wear = (next: typeof look): void => { setLook(next); sfx.play('pop', { volume: 0.5 }); };
  return (
    <Sheet
      open onClose={onClose} title={say(SHEET.editColors)} tone="adventure"
      footer={<Button block loading={busy} onClick={() => void save({ look })}>{say(GROWTH.save)}</Button>}
    >
      <div className="flex flex-col gap-3 pb-2">
        <div className="flex justify-center rounded-card bg-cove-soft pb-1"><HeroFigure look={look} size={128} pose="wave" title={describeLook(look, { name: hero.name, pose: 'wave' })} /></div>
        <TrimOffer look={look} theirs={theirs?.look} kept={seen.trimKept} onLook={wear} onKeep={() => markSeen({ trimKept: true })} />
        <ColorRows look={look} onLook={wear} />
      </div>
    </Sheet>
  );
}

function EditTemper({ hero, theirs, onClose }: EditProps): JSX.Element {
  const [value, setValue] = useState<string[]>([...hero.temperaments]);
  const { busy, save } = useSave(onClose);
  const [a, b] = value;
  return (
    <Sheet
      open onClose={onClose} title={say(SHEET.editTemper)} tone="adventure"
      footer={<Button block loading={busy} disabled={!a || !b} onClick={() => { if (a && b) void save({ temperaments: [a, b] }); }}>{a && b ? say(GROWTH.save) : say(WIZARD.needOneMore)}</Button>}
    >
      <div className="pb-2"><TemperamentPicker value={value} onChange={setValue} look={hero.look} theirs={theirs?.temperaments} seed={hero.memberId} /></div>
    </Sheet>
  );
}

export function EditSheet({ what, ...p }: EditProps & { what: EditWhat | null }): JSX.Element | null {
  if (what === 'name') return <EditName {...p} />;
  if (what === 'colors') return <EditColors {...p} />;
  return what === 'temper' ? <EditTemper {...p} /> : null;
}
