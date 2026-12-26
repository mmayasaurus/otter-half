import { Check, Lock } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { useSpaceSetting } from '@/core/services';
import { Card, Section, cx, toast } from '@/core/ui';
import { useCoopRecord } from '@/kits/arcade-kit';
import { GAME, copy } from '../content/copy';
import { DEFAULT_LOOK, LOOKS, isOpen, lookFor, type Look, type LookId } from '../content/looks';
import { PearlIcon } from './PearlIcon';

const SETTING = 'arcade-pearl-volley.look';

/** The better of the two joint records opens looks, for both of us. */
export function useBestRallies(): { sofa: number | undefined; phones: number | undefined; best: number } {
  const sofa = useCoopRecord(GAME, 'rally');
  const phones = useCoopRecord(GAME, 'rally-live');
  return { sofa, phones, best: Math.max(sofa ?? 0, phones ?? 0) };
}

export function useLook(): Look {
  const { best } = useBestRallies();
  const [chosen] = useSpaceSetting<LookId>(SETTING, DEFAULT_LOOK);
  return lookFor(chosen, best);
}

export function PearlLooks() {
  const { best } = useBestRallies();
  const [chosen, setChosen] = useSpaceSetting<LookId>(SETTING, DEFAULT_LOOK);
  const current = lookFor(chosen, best);
  const pick = (look: Look): void => {
    if (!isOpen(look, best)) {
      toast(copy.lobby.opens(look.opensAt));
      return;
    }
    haptics.light();
    sfx.play('pop');
    setChosen(look.id).catch(() => toast(copy.lobby.lookFailed));
  };
  return (
    <Section title={copy.lobby.looks} description={copy.lobby.looksHint}>
      <Card padded="sm">
        <div className="grid grid-cols-5 gap-1" role="group" aria-label={copy.lobby.looks} data-testid="pv-looks">
          {LOOKS.map((look) => {
            const open = isOpen(look, best);
            const on = look.id === current.id;
            return (
              <button
                key={look.id} type="button" aria-pressed={on} data-testid={`pv-look-${look.id}`} data-open={open}
                aria-label={open ? look.name : `${look.name}. ${copy.lobby.opens(look.opensAt)}`}
                onClick={() => pick(look)}
                className={cx('flex min-h-20 min-w-0 flex-col items-center justify-center gap-1 rounded-control px-0.5 py-1.5', on && 'bg-tone-soft')}
              >
                <span className="relative">
                  <PearlIcon look={look} size={38} dim={!open} />
                  {on && <span className="absolute -right-1.5 -top-1 grid size-5 place-items-center rounded-pill bg-good text-good-ink"><Check size={13} strokeWidth={3.4} aria-hidden="true" /></span>}
                </span>
                {open ? <span className="text-xs font-bold leading-tight">{look.name}</span> : (
                  <span className="flex items-center gap-0.5 text-xs font-bold leading-tight text-ink-2 nums"><Lock size={12} aria-hidden="true" />{look.opensAt}</span>
                )}
              </button>
            );
          })}
        </div>
      </Card>
    </Section>
  );
}
