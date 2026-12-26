// The three quick actions (spec 3.4): Fluff-Up, one slow minute, and wherever my otter is with voyages.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { haptics } from '@/core/fx';
import { useNav } from '@/core/nav';
import { cx } from '@/core/ui';
import { useCareToday, useWarmth, useWhereabouts } from '@/kits/pet-cove-kit';
import { links } from './links';
import { voyageChip } from './quick';
import { useCove } from './state';
import { S } from './strings';

interface ActionProps {
  icon: string;
  label: string;
  sub?: string;
  done?: boolean;
  tone?: 'plain' | 'accent' | 'primary';
  pulse?: boolean;
  onClick(): void;
}

const TONE = {
  plain: 'border-line bg-surface text-ink',
  accent: 'border-transparent bg-accent text-accent-ink',
  primary: 'border-transparent bg-tone text-tone-ink',
};

function Action({ icon, label, sub, done, tone = 'plain', pulse, onClick }: ActionProps): ReactNode {
  return (
    <button type="button" onClick={onClick}
      className={cx('relative flex min-h-[5.5rem] min-w-0 flex-col items-center justify-center gap-1 rounded-card border px-2 py-2.5 text-center shadow-card transition-transform duration-[120ms] ease-squish active:scale-95 focus-visible:outline-3 focus-visible:outline-tone', TONE[tone], pulse && 'scale-[1.03]')}>
      <span className="text-2xl leading-none" aria-hidden="true">{icon}</span>
      <span className="text-sm leading-tight font-bold text-balance">{label}</span>
      {(sub || done) && (
        <span className={cx('text-xs leading-tight', tone === 'plain' ? 'text-ink-2' : 'opacity-90')}>
          {done && <span className="text-good" aria-hidden="true">✓ </span>}
          {done && <span className="sr-only">{S.qaDone}. </span>}
          {sub}
        </span>
      )}
    </button>
  );
}

const VOYAGE_ICON: Record<string, string> = {
  'first-out': '🌊', 'first-back': '🎁', out: '🌊', back: '🎁', resting: '🛌', asleep: '🌙', lee: '🌿', send: '🛶', warming: '♨️',
};

export function QuickActions(): ReactNode {
  const nav = useNav();
  const { me, myName, firstRun, clock, has, trip, openVoyage } = useCove();
  const today = useCareToday();
  const warmth = useWarmth();
  const where = useWhereabouts(me.id);
  const [pulse, setPulse] = useState(false);

  const fluff = links.fluffUp(has);
  const breath = links.breath(has);
  const fluffed = today.some((e) => e.kind === 'checkin');
  const breathed = today.some((e) => e.kind === 'breath');
  const chip = voyageChip({ firstRun, where, returned: trip === 'back', nowMs: clock.at, warmthNow: warmth.now, otterName: myName, voyagesInstalled: has('pet-voyages') });

  const tapVoyage = (): void => {
    if (!chip) return;
    if (chip.tap === 'back') nav.go('/back');
    else if (chip.tap === 'me') nav.go('/me');
    else if (chip.tap === 'homecoming') openVoyage();
    else if (chip.tap === 'voyages') {
      const to = links.voyages(has);
      if (to) nav.open(to.feature, to.sub);
    } else {
      haptics.light();
      setPulse(true);
      setTimeout(() => setPulse(false), 160);
    }
  };

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(6rem,1fr))] gap-2.5">
      {fluff && <Action icon="🫧" label={S.qaFluff} sub={fluffed ? S.qaAgain : S.qaFluffSub} done={fluffed} onClick={() => nav.open(fluff.feature, fluff.sub)} />}
      <Action icon="💨" label={S.qaBreath} sub={breathed ? S.qaAgain : breath ? S.qaBreathSub : S.qaBreathSubBuiltIn} done={breathed}
        onClick={() => (breath ? nav.open(breath.feature, breath.sub) : nav.go('/breathe'))} />
      {chip && <Action icon={VOYAGE_ICON[chip.kind]} label={chip.label} tone={chip.tone} pulse={pulse} onClick={tapVoyage} />}
    </div>
  );
}
