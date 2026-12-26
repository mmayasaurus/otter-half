import { useState } from 'react';
import type { JSX } from 'react';
import { Button, cx, Sheet, toast } from '@/core/ui';
import type { Id } from '@/kits/rpg-engine';
import { entryOf } from '../content';
import { REMARKS, T } from '../content/lines';
import { say } from '../say';
import { useFishing } from '../state/useFishing';
import { cues } from './cues';
import { FishArt } from './FishArt';

export interface PinRequest { species: Id; mm: number | null }
/** Eight ready-made things to say; one of them goes on the peg with the fish. */
export function RemarkSheet({ pin, onClose }: { pin: PinRequest | null; onClose(): void }): JSX.Element {
  const f = useFishing();
  const [remark, setRemark] = useState<Id>(REMARKS[0].id);
  const [shown, setShown] = useState(pin);
  if (pin && pin !== shown) setShown(pin); // stays readable while the sheet slides away
  const hang = (): void => {
    if (!pin) return;
    f.pin(pin.species, pin.mm, remark);
    cues.stamp();
    toast(say(T.hung), { tone: 'good' });
    onClose();
  };
  return (
    <Sheet open={pin !== null} onClose={onClose} title={say(T.remarkTitle)} footer={<Button size="lg" block onClick={hang}>{say(T.hang)}</Button>}>
      {shown && (
        <div className="mb-2 flex items-center gap-3">
          <FishArt id={shown.species} size={72} />
          <p className="font-display text-lg font-semibold">{entryOf(shown.species)?.def.name}{shown.mm !== null && <span className="nums block font-body text-base font-normal text-ink-2">{f.settings.size(shown.mm)}</span>}</p>
        </div>
      )}
      <div role="radiogroup" aria-label={say(T.remarkTitle)} className="flex flex-col gap-1.5">
        {REMARKS.map((r) => (
          <label key={r.id} className={cx('flex min-h-11 cursor-pointer items-center gap-3 rounded-control border-2 px-3 py-1.5', remark === r.id ? 'border-primary bg-primary-soft' : 'border-line bg-surface')}>
            <input type="radio" name="fish-remark" className="size-5 shrink-0 accent-primary" checked={remark === r.id} onChange={() => setRemark(r.id)} />
            <span className="leading-snug">{r.text}</span>
          </label>
        ))}
      </div>
    </Sheet>
  );
}
