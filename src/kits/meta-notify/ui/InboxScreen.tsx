// Bottle Post (spec 3.4): what waits, today's bottle, what washed up lately. One finite page.
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Button, EmptyState, IconButton, Menu, OtterAvatar, Screen, Section } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import { dayDiff, dayKeyAt } from '../logic/time';
import { quietly, useInbox } from '../store/hooks';
import { useKit } from '../store/KitContext';
import { t } from '../strings';
import type { StringKey } from '../strings';
import type { Notice } from '../types';
import { CalmWaterArt, OtterAfloatArt, QuietArt } from './art';
import { BottleCard } from './BottleCard';
import { ErrorCatch } from './ErrorCatch';
import { NoticeRow, WaitingCard } from './NoticeRow';
import { EndCap, OfflineChip, RowSkeletons, useAddressParam, useBriefly } from './parts';
import { QuietTideChip, QuietTideSheet } from './QuietTide';

/** Heading, which days belong under it, and whether its rows still have to say their day. */
const GROUPS: readonly (readonly [StringKey, (days: number) => boolean, boolean])[] = [
  ['group.today', (d) => d <= 0, false],
  ['group.yesterday', (d) => d === 1, false],
  ['group.week', (d) => d > 1 && d < 7, true],
  ['group.earlier', (d) => d >= 7, true],
];

/** My own otter, on its back in calm water, paws on its tummy. */
function FloatingOtter() {
  const { platform } = useKit();
  const still = useReducedMotion();
  const me = platform.me();
  if (!me) return null;
  return (
    <span className="relative -mx-14 mb-3 inline-block h-28 w-[12.5rem] shrink-0">
      <motion.span
        className="absolute inset-0"
        animate={still ? undefined : { rotate: [-2, 2.5, -2], x: [-3, 4, -3], y: [0, 3, 0] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
      >
        <span className="absolute top-1 left-3 -rotate-12"><OtterAvatar look={me.otter} size={78} mood="calm" /></span>
        <OtterAfloatArt fur={me.otter.fur} belly={me.otter.belly} className="absolute inset-0" />
      </motion.span>
      <CalmWaterArt className="absolute inset-0" />
    </span>
  );
}

function Lists() {
  const kit = useKit();
  const { inbox, runtime, platform } = kit;
  const { items, waiting, bottle, loading, hide } = useInbox();
  const brief = useBriefly(loading);
  const target = useAddressParam('open');

  const groups = useMemo(() => {
    const skip = new Set([...waiting, ...bottle].map((n) => n.id));
    const today = dayKeyAt(platform.now(), platform.tz());
    const rest = items.filter((n) => !skip.has(n.id));
    return GROUPS
      .map(([label, fits, dated]) => ({ label, dated, rows: rest.filter((n) => fits(dayDiff(dayKeyAt(n.at, platform.tz()), today))) }))
      .filter((g) => g.rows.length > 0);
  }, [items, waiting, bottle, platform]);

  const adrift = (n: Notice): void => {
    platform.cue('boat');
    quietly(inbox.adrift(n.id));
    kit.undoToast('adrift', () => quietly(inbox.unresolve(n.id)));
  };
  const tuck = (n: Notice): void => {
    hide(n.id);
    kit.undoToast('tucked', () => quietly(inbox.unhide(n.id)));
  };

  if (brief) return <RowSkeletons />;
  if (waiting.length === 0 && bottle.length === 0 && groups.length === 0) {
    return (
      <EmptyState
        icon={<FloatingOtter />} title={t('inbox.empty.title')}
        action={<Button variant="secondary" onClick={() => platform.go('/wake')}>{t('inbox.empty.btn')}</Button>}
      />
    );
  }
  return (
    <div className="flex flex-col gap-5">
      {waiting.length > 0 && (
        <Section title={t('inbox.waiting')}>
          <ul className="flex flex-col gap-3">
            {waiting.map((n) => (
              <WaitingCard key={n.id} notice={n} onOpen={() => runtime.open(n)} onAway={() => adrift(n)} highlight={n.id === target} />
            ))}
          </ul>
        </Section>
      )}
      <BottleCard variant="inbox" />
      {groups.length > 0 && (
        <Section title={t('inbox.recent')} className="mt-2">
          <div className="flex flex-col gap-4">
            {groups.map((g) => (
              <div key={g.label}>
                <h3 className="pb-1.5 text-sm font-bold text-ink-2">{t(g.label)}</h3>
                <ul className="overflow-hidden rounded-card bg-surface shadow-card">
                  {g.rows.map((n) => (
                    <NoticeRow key={n.id} notice={n} onOpen={() => runtime.open(n)} onAway={() => tuck(n)} highlight={n.id === target} dated={g.dated} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>
      )}
      <EndCap>{t('inbox.end')}</EndCap>
    </div>
  );
}

/** Dots stay while the member is looking; leaving the screen is what settles them. */
function useSeenOnLeave(): void {
  const { inbox } = useKit();
  const here = useRef(false);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      // Strict mode unmounts and mounts again at once: that is not leaving.
      setTimeout(() => {
        if (!here.current) quietly(inbox.glance());
      }, 0);
    };
  }, [inbox]);
}

export function InboxScreen() {
  const { inbox, platform } = useKit();
  const [tide, setTide] = useState(false);
  useSeenOnLeave();
  return (
    <Screen
      title={t('inbox.title')} tone="cove"
      actions={(
        <>
          <IconButton label={t('quiet.title')} icon={<QuietArt size={24} />} onClick={() => setTide(true)} />
          <Menu
            label={t('inbox.menu')}
            items={[
              { label: t('inbox.menu.all'), onSelect: () => quietly(inbox.markAllRead()) },
              { label: t('inbox.menu.settings'), onSelect: () => platform.go('/settings/notifications') },
            ]}
          />
        </>
      )}
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-center gap-2 empty:hidden">
          <QuietTideChip />
          <OfflineChip />
        </div>
        <ErrorCatch title={t('inbox.error.title')}><Lists /></ErrorCatch>
      </div>
      <QuietTideSheet open={tide} onClose={() => setTide(false)} />
    </Screen>
  );
}
