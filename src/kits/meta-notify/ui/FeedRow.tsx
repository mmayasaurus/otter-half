// One line on the Wake: icon, words, and a slot for each otter's reaction.
import { SmilePlus } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { cx } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import { quietly } from '../store/hooks';
import { useKit } from '../store/KitContext';
import { t } from '../strings';
import type { FeedItem, ReactionId } from '../types';
import { ReactionArt } from './art';
import { EmojiTile, personOf, Pulse, Times } from './parts';
import { ReactionBar } from './ReactionBar';

const HOLD_MS = 450;

export interface FeedRowProps {
  item: FeedItem;
  highlight?: boolean;
}

function ReactionSlot({ item, open, onToggle }: { item: FeedItem; open: boolean; onToggle(): void }) {
  const { platform } = useKit();
  const still = useReducedMotion();
  const mine = platform.me()?.id;
  // Yours first; a reaction of somebody who left the Raft is not shown.
  const shown = Object.entries(item.reactions)
    .map(([id, reaction]) => ({ person: personOf(platform, id), reaction }))
    .filter((r) => r.person !== null)
    .sort((a, b) => Number(b.person!.id === mine) - Number(a.person!.id === mine));
  const said = shown.map((r) => t('wake.reaction.by', { name: r.person!.name, reaction: t(`react.${r.reaction}`) })).join(', ');
  return (
    <button
      type="button" onClick={onToggle} aria-expanded={open} aria-label={said ? `${t('wake.react.btn')}. ${said}` : t('wake.react.btn')}
      className="flex min-h-11 min-w-11 shrink-0 items-center justify-center"
    >
      {shown.length === 0
        ? <SmilePlus aria-hidden="true" size={21} strokeWidth={2} className="text-ink-3" />
        : shown.map(({ person, reaction }, i) => (
          <motion.span
            key={person!.id} style={{ borderColor: person!.color }}
            className={cx('flex size-8 items-center justify-center rounded-full border-2 bg-surface', i > 0 && '-ml-2')}
            initial={still ? { opacity: 0 } : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          >
            <ReactionArt id={reaction} size={18} />
          </motion.span>
        ))}
    </button>
  );
}

export function FeedRow({ item, highlight = false }: FeedRowProps) {
  const { platform, feed } = useKit();
  const still = useReducedMotion();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLLIElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const held = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (highlight) ref.current?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  }, [highlight, still]);

  const letGo = (): void => clearTimeout(timer.current);
  const press = {
    onPointerDown: () => {
      held.current = false;
      letGo();
      timer.current = setTimeout(() => {
        held.current = true;
        setOpen(true);
      }, HOLD_MS);
    },
    onPointerUp: letGo, onPointerLeave: letGo, onPointerCancel: letGo,
  };
  const pick = (r: ReactionId | null): void => {
    platform.cue('react');
    quietly(feed.react(item.id, r));
    // Leave the glyph on screen for its little splash.
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 520);
  };

  const milestone = item.weight === 3;
  const icon = item.icon ?? platform.featureIcon(item.moduleId) ?? '🌊';
  const words = <span className={cx('min-w-0 flex-1 leading-snug text-pretty break-words text-ink', milestone ? 'font-extrabold' : 'font-semibold')}>{item.displayLine}{item.count > 1 && item.lineMany === undefined && <Times n={item.count} />}</span>;
  const rowClass = 'flex min-h-12 min-w-0 flex-1 select-none items-center gap-3 py-1.5 text-left [-webkit-touch-callout:none]';
  return (
    <li ref={ref} className="relative" data-moment={item.id}>
      <div className={cx('relative flex items-center', milestone && 'rounded-2xl border-2 border-shell bg-shell-soft py-1 pl-2')}>
        {milestone && !still && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
            <motion.span
              className="absolute inset-y-0 w-1/3 -skew-x-12 bg-surface opacity-40"
              animate={{ left: ['-40%', '120%'] }} transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 2.4, ease: 'easeInOut' }}
            />
          </span>
        )}
        {item.link ? (
          <button
            type="button" className={cx(rowClass, 'relative')} {...press}
            onClick={() => {
              if (!held.current) platform.go(item.link!);
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            <EmojiTile icon={icon} size={36} />{words}
          </button>
        ) : (
          <div className={cx(rowClass, 'relative')} {...press}><EmojiTile icon={icon} size={36} />{words}</div>
        )}
        <span className="relative"><ReactionSlot item={item} open={open} onToggle={() => setOpen((v) => !v)} /></span>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            className="flex justify-end pt-1 pb-2"
            initial={{ opacity: 0, y: still ? 0 : -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
          >
            <ReactionBar value={item.reactions[platform.me()?.id ?? ''] ?? null} onPick={pick} />
          </motion.div>
        )}
      </AnimatePresence>
      {highlight && <Pulse />}
    </li>
  );
}
