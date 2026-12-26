// The bottom tab bar: Home, Cove, Together, Play, Adventure, each with a badge fed by the inbox.
import { motion } from 'motion/react';
import { cx } from '@/core/ui';
import { haptics, sfx } from '@/core/fx';
import { go } from '@/core/nav';
import type { Category } from '@/core/registry';
import { TABS, type TabId } from '../logic/places';
import { CountDot } from '../parts/common';
import { TabIcon } from '../parts/icons';

const TONE: Record<TabId, { text: string; soft: string }> = {
  home: { text: 'text-primary', soft: 'bg-primary-soft' },
  cove: { text: 'text-cove', soft: 'bg-cove-soft' },
  together: { text: 'text-together', soft: 'bg-together-soft' },
  play: { text: 'text-play', soft: 'bg-play-soft' },
  adventure: { text: 'text-adventure', soft: 'bg-adventure-soft' },
};

export interface TabBarProps {
  active: TabId;
  /** Unread inbox items per hub; Home shows everything that belongs to no hub. */
  badges: Record<Category, number>;
  /** Tapping the tab you are already on. */
  onReselect: () => void;
}

/** Five tabs share the width of a phone, so their sizes stop growing before the words would be cut off. */
export function TabBar({ active, badges, onReselect }: TabBarProps) {
  const count = (tab: TabId): number => (tab === 'home' ? badges.system : badges[tab]);
  return (
    <nav aria-label="Main" className="relative z-10 shrink-0 border-t border-line bg-surface pb-safe pl-safe pr-safe shadow-card">
      <ul className="mx-auto flex max-w-[30rem] items-stretch px-1">
        {TABS.map((tab) => {
          const on = tab.id === active;
          const n = count(tab.id);
          return (
            <li key={tab.id} className="min-w-0 flex-1">
              <button
                type="button"
                aria-current={on ? 'page' : undefined}
                onClick={() => {
                  haptics.light();
                  if (on) {
                    onReselect();
                    return;
                  }
                  sfx.play('tap');
                  go(tab.path, { replace: true });
                }}
                className={cx(
                  'relative flex h-[min(3.7rem,72px)] w-full flex-col items-center justify-center gap-0.5 rounded-control transition-colors',
                  on ? TONE[tab.id].text : 'text-ink-3',
                )}
              >
                <span className="relative grid h-[min(2rem,36px)] w-full max-w-14 place-items-center">
                  {on && (
                    <motion.span
                      layoutId="oh-tab-pill"
                      className={cx('absolute inset-0 rounded-pill', TONE[tab.id].soft)}
                      transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                    />
                  )}
                  <motion.span className="relative" animate={{ y: on ? -1 : 0, scale: on ? 1.06 : 1 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}>
                    <TabIcon tab={tab.id} active={on} />
                  </motion.span>
                  <CountDot count={n} className="absolute -top-0.5 right-1.5" label={`${n} new in ${tab.label}`} />
                </span>
                <span className={cx('max-w-full truncate px-px text-[min(0.7rem,12px)] leading-none', on ? 'font-extrabold' : 'font-bold')}>{tab.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
