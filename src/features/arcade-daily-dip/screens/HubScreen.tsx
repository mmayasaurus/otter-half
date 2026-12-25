import { useCallback, useEffect, useRef, useState } from 'react';
import { Settings } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useToday } from '@/core/services';
import { Chip, IconButton, Screen } from '@/core/ui';
import { useDip } from '../hooks/useDip';
import { useMilestones } from '../hooks/useMilestones';
import { useShore } from '../hooks/useShore';
import { prevDay } from '../logic/dayMath';
import { longDay } from '../logic/dayWords';
import { ChallengesSection } from '../sections/ChallengesSection';
import { GamesDirectory } from '../sections/GamesDirectory';
import { KelpTugCard } from '../sections/KelpTugCard';
import { RecordsWall } from '../sections/RecordsWall';
import { SettingsSheet } from '../sections/SettingsSheet';
import { ShorelineStrip } from '../sections/ShorelineStrip';
import { TodayCard } from '../sections/TodayCard';
import { UnopenedChips } from '../sections/UnopenedChips';
import { YesterdayRow } from '../sections/YesterdayRow';

const TARGETS = ['today', 'challenges', 'tug', 'records', 'games'] as const;
type Target = (typeof TARGETS)[number];
const LABELS: Record<Target, string> = { today: 'Today', challenges: 'Challenges', tug: 'Tug', records: 'Records', games: 'Games' };

/** How long after opening the page may still correct its scroll position while sections fill in. */
const SETTLE_MS = 1200;

export function HubScreen() {
  const nav = useNav();
  const today = useToday();
  const still = useReducedMotion();
  const dip = useDip();
  const yesterday = useDip(prevDay(today));
  const days = useShore();
  const [settings, setSettings] = useState(false);
  useMilestones(days.length);

  const spots = useRef<Partial<Record<Target, HTMLDivElement | null>>>({});
  const jump = useCallback((to: Target, smooth: boolean) => {
    spots.current[to]?.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  const wanted = TARGETS.find((t) => nav.path === `/${t}`);
  useEffect(() => {
    if (!wanted) return undefined;
    // Sections above the target grow as their data arrives; hold the target in place until they settle or I scroll.
    let held = true;
    const release = (): void => { held = false; };
    const hold = (): void => { if (held) jump(wanted, false); };
    const page = spots.current.today?.parentElement;
    const watcher = new ResizeObserver(hold);
    if (page) watcher.observe(page);
    const timer = setTimeout(release, SETTLE_MS);
    window.addEventListener('pointerdown', release, { once: true });
    window.addEventListener('wheel', release, { once: true, passive: true });
    window.addEventListener('keydown', release, { once: true });
    hold();
    return () => {
      watcher.disconnect();
      clearTimeout(timer);
      window.removeEventListener('pointerdown', release);
      window.removeEventListener('wheel', release);
      window.removeEventListener('keydown', release);
    };
  }, [wanted, jump]);

  const spot = (t: Target) => ({
    ref: (el: HTMLDivElement | null) => { spots.current[t] = el; },
    className: 'scroll-mt-3',
  });

  return (
    <Screen
      title="The Daily Dip" subtitle={longDay(today)}
      actions={<IconButton label="Dip settings" icon={Settings} onClick={() => setSettings(true)} />}
      headerExtra={(
        <nav aria-label="Sections" className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1.5 [scrollbar-width:none]">
          {TARGETS.map((t) => (
            <span key={t} className="flex-none"><Chip onClick={() => jump(t, !still)}>{LABELS[t]}</Chip></span>
          ))}
        </nav>
      )}
    >
      <div className="flex flex-col gap-7 pb-6">
        <div {...spot('today')}>
          <div className="flex flex-col gap-4">
            <TodayCard dip={dip} onBrowse={() => jump('games', !still)} />
            {!dip.empty && <UnopenedChips days={days} today={today} log={dip.log} />}
            {!dip.empty && <YesterdayRow dip={yesterday} />}
          </div>
        </div>
        <ShorelineStrip days={days} />
        <div {...spot('challenges')}><ChallengesSection /></div>
        <div {...spot('tug')}><KelpTugCard /></div>
        <div {...spot('records')}><RecordsWall /></div>
        <div {...spot('games')}><GamesDirectory /></div>
      </div>
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </Screen>
  );
}
