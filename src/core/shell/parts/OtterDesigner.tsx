// Dress-up for your otter: a big preview bobbing in the water and trays of looks underneath. Every option is
// shown on your own otter, so what you tap is what you get.
import { useState } from 'react';
import { motion } from 'motion/react';
import { Shuffle } from 'lucide-react';
import { IconButton, OTTER_COSMETICS, OTTER_EYES, OTTER_FURS, OtterAvatar, Tabs, cx, type OtterMood } from '@/core/ui';
import { haptics, sfx } from '@/core/fx';
import type { OtterLook } from '@/core/sdk';
import { randomLook, sameFur, withSlot, type LookSlot } from '../logic/look';

type Tray = 'fur' | LookSlot;

const TRAYS: Array<{ value: Tray; label: string }> = [
  { value: 'fur', label: 'Fur' },
  { value: 'eyes', label: 'Eyes' },
  { value: 'hat', label: 'Hats' },
  { value: 'accessory', label: 'Wear' },
  { value: 'held', label: 'Hold' },
  { value: 'pattern', label: 'Marks' },
];

const NONE: Record<Exclude<LookSlot, 'eyes'>, string> = { hat: 'No hat', accessory: 'Nothing', held: 'Empty paws', pattern: 'Plain' };

function Option({ look, name, selected, onPick }: { look: OtterLook; name: string; selected: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={name}
      onClick={onPick}
      className={cx(
        'flex min-w-0 flex-col items-center gap-1 rounded-control border-[2.5px] px-1 pt-1.5 pb-2 transition-transform active:scale-95',
        selected ? 'border-primary bg-primary-soft' : 'border-transparent bg-surface',
      )}
    >
      <OtterAvatar look={look} size={62} animated={false} />
      <span className={cx('w-full text-center text-[0.74rem] leading-tight', selected ? 'font-extrabold text-ink' : 'font-bold text-ink-2')}>{name}</span>
    </button>
  );
}

export function OtterDesigner({ look, onChange }: { look: OtterLook; onChange: (look: OtterLook) => void }) {
  const [tray, setTray] = useState<Tray>('fur');
  const [mood, setMood] = useState<OtterMood>('happy');

  const pick = (next: OtterLook) => {
    haptics.light();
    sfx.play('pop');
    setMood('excited');
    window.setTimeout(() => setMood('happy'), 900);
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="relative overflow-hidden rounded-[2rem_1.4rem_2.1rem_1.5rem] bg-cove-soft">
        <motion.div
          key={JSON.stringify(look)}
          initial={{ scale: 0.94, rotate: -2 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 13 }}
          className="flex justify-center pt-4"
        >
          <OtterAvatar look={look} size={184} mood={mood} title="Your otter" />
        </motion.div>
        <svg viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 bottom-0 h-9 w-full">
          <path d="M0 14q25-12 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0V40H0z" className="fill-primary/80 dark:fill-primary/40" />
        </svg>
        <div className="absolute top-2 right-2">
          <IconButton variant="soft" label="Surprise me" icon={<Shuffle size={20} />} onClick={() => pick(randomLook(look, Math.random))} />
        </div>
      </div>
      <Tabs label="What to change" tabs={TRAYS} value={tray} onChange={setTray} />
      <div role="radiogroup" aria-label={TRAYS.find((t) => t.value === tray)?.label} className="grid grid-cols-4 gap-2">
        {tray === 'fur'
          ? OTTER_FURS.map((f) => (
              <Option key={f.id} name={f.name} look={{ fur: f.fur, belly: f.belly, eyes: look.eyes, pattern: look.pattern }} selected={sameFur(look, f)} onPick={() => pick({ ...look, fur: f.fur, belly: f.belly })} />
            ))
          : tray === 'eyes'
            ? OTTER_EYES.map((e) => <Option key={e.id} name={e.name} look={{ ...look, eyes: e.id }} selected={(look.eyes ?? 'round') === e.id} onPick={() => pick({ ...look, eyes: e.id })} />)
            : (
                <>
                  <Option name={NONE[tray]} look={withSlot(look, tray, null)} selected={!look[tray]} onPick={() => pick(withSlot(look, tray, null))} />
                  {OTTER_COSMETICS[tray].map((c) => (
                    <Option key={c.id} name={c.name} look={withSlot(look, tray, c.id)} selected={look[tray] === c.id} onPick={() => pick(withSlot(look, tray, c.id))} />
                  ))}
                </>
              )}
      </div>
    </div>
  );
}
