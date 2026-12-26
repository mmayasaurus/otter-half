// One game on the shelf, as a tile or as a list row. The whole face opens the lobby; the heart and the menu sit on top of
// it as buttons of their own, and a long press anywhere is a shortcut to that menu.
import { useCallback, useEffect, useId, useRef } from 'react';
import type { MouseEvent, PointerEvent, ReactNode } from 'react';
import { motion } from 'motion/react';
import { PawPrint } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Badge, Card, IconButton, Menu, cx } from '@/core/ui';
import type { MenuItem } from '@/core/ui';
import { EllipsisVertical } from 'lucide-react';
import { TABLE_CAPS, availableModes } from '@/kits/table-core-kit';
import type { CatalogEntry, TableMode } from '@/kits/table-core-kit';
import { COPY } from '../content/copy';
import { useHub } from '../data/useHub';
import type { Hub } from '../data/useHub';
import { lobbyLink, newMatchLink } from '../links';
import { APART_LABEL, FAMILY_LABEL, FLAVOUR_LABEL, minutesText } from '../logic/shelf';
import { HeartButton, useHeart } from './Heart';
import { FamilyGlyph } from './glyphs';
import { ScoreLine, winsText } from './Marks';

const HOLD_MS = 500;
const SLOP_PX = 10;

/** Long press, cancelled by scrolling, and the click that follows it swallowed. */
function useHold(open: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const from = useRef<{ x: number; y: number } | null>(null);
  const held = useRef(false);
  const stop = useCallback(() => {
    clearTimeout(timer.current);
    from.current = null;
  }, []);
  useEffect(() => stop, [stop]);
  return {
    onPointerDown: (e: PointerEvent) => {
      held.current = false;
      if (e.button !== 0) return;
      from.current = { x: e.clientX, y: e.clientY };
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        held.current = true;
        haptics.medium();
        open();
      }, HOLD_MS);
    },
    onPointerMove: (e: PointerEvent) => {
      if (from.current && Math.hypot(e.clientX - from.current.x, e.clientY - from.current.y) > SLOP_PX) stop();
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onPointerLeave: stop,
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
    onClickCapture: (e: MouseEvent) => {
      if (!held.current) return;
      held.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };
}

function spokenLabel(hub: Hub, e: CatalogEntry, moves: number, hearts: { mine: boolean; theirs: boolean }): string {
  const g = hub.records.get(e.id);
  const [lo, hi] = e.minutes;
  return [
    e.title,
    lo === hi ? `${lo} minutes` : `${lo} to ${hi} minutes`,
    FLAVOUR_LABEL[e.flavour],
    e.family === 'board' ? 'Board game' : FAMILY_LABEL[e.family],
    APART_LABEL[e.asyncFit],
    hub.pair && g && g.played > 0 ? `Record: ${winsText(hub.pair, g.wins, g.draws).replaceAll(' · ', ', ')}` : hub.pair ? COPY.newToUs : null,
    moves > 0 ? `Your move in ${moves === 1 ? '1 match' : `${moves} matches`}` : null,
    hearts.mine ? 'In your favourites' : null,
    hearts.theirs && hub.partner ? `In ${hub.partner.name}'s favourites` : null,
  ].filter(Boolean).join('. ') + '.';
}

export function useGameMenu(e: CatalogEntry): MenuItem[] {
  const hub = useHub();
  const nav = useNav();
  const heart = useHeart(e.id);
  const modes = availableModes(e.id);
  const start = (mode: TableMode) => (): void => nav.open(e.id, newMatchLink({ mode }));
  const items: (MenuItem | false)[] = [
    { label: 'Open', onSelect: () => nav.open(e.id, lobbyLink()) },
    hub.partner !== null && modes.includes('partner') && { label: `New game with ${hub.partner.name}`, onSelect: start('partner') },
    hub.partner !== null && TABLE_CAPS.team && modes.includes('team') && { label: 'Us vs the Tide', onSelect: start('team') },
    modes.includes('solo') && { label: 'Practise against the Tide', onSelect: start('solo') },
    modes.includes('tabletop') && { label: 'One phone', onSelect: start('tabletop') },
    (hub.records.get(e.id)?.played ?? 0) > 0 && { label: 'Our record', onSelect: () => nav.go(`/records/${e.id}`) },
    { label: heart.mine ? 'Remove from favourites' : 'Add to favourites', onSelect: heart.toggle },
  ];
  return items.filter((x): x is MenuItem => x !== false);
}

function YourMove({ moves, calm }: { moves: number; calm: boolean }) {
  const still = useReducedMotion();
  return (
    <motion.span
      className="inline-flex"
      initial={calm || still ? false : { rotate: 0, scale: 0.7 }}
      animate={calm || still ? undefined : { rotate: [0, -7, 6, -4, 0], scale: 1 }}
      transition={{ duration: 0.5 }}
    >
      <Badge tone="accent" variant="solid" icon={PawPrint}>
        Your move{moves > 1 ? ` ×${moves}` : ''}
      </Badge>
    </motion.span>
  );
}

export function Tile({ entry: e, moves, index }: { entry: CatalogEntry; moves: number; index: number }) {
  const hub = useHub();
  const nav = useNav();
  const still = useReducedMotion();
  const heart = useHeart(e.id);
  const items = useGameMenu(e);
  const id = useId();
  const more = useRef<HTMLSpanElement>(null);
  const hold = useHold(() => more.current?.querySelector('button')?.click());
  const record = hub.records.get(e.id);
  const list = hub.layout === 'list';

  const line: ReactNode =
    hub.pair && record && record.played > 0 ? <ScoreLine pair={hub.pair} wins={record.wins} /> : hub.pair ? COPY.newToUs : COPY.newAlone;
  const badge = moves > 0 && <YourMove moves={moves} calm={!hub.visit.settled} />;
  const face = {
    onClick: () => {
      sfx.play('tap');
      nav.open(e.id, lobbyLink());
    },
    'aria-label': spokenLabel(hub, e, moves, heart),
    'data-open': e.id,
    ...hold,
  };
  const menu = (
    <span ref={more} className={cx('absolute', list ? 'top-1/2 right-1 -translate-y-1/2' : 'right-0.5 bottom-0.5')}>
      <Menu label={`More for ${e.title}`} items={items} trigger={(p) => <IconButton {...p} label={`More for ${e.title}`} icon={EllipsisVertical} />} />
    </span>
  );

  return (
    <motion.li
      className="relative min-w-0 select-none [-webkit-touch-callout:none]"
      data-tile={e.id}
      initial={hub.visit.settled ? false : still ? { opacity: 0 } : { opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: still ? 0 : Math.min(index, 14) * 0.03, duration: still ? 0.15 : 0.22 }}
    >
      {list ? (
        <Card {...face} padded="sm" className="flex min-h-17 items-center gap-3 !pr-26">
          <span className="text-3xl leading-none" aria-hidden="true">{hub.iconOf(e.id)}</span>
          <span className="min-w-0 flex-1">
            <span id={id} className="block font-display text-lg leading-tight font-semibold">{e.title}</span>
            <span className="mt-0.5 block text-sm text-ink-2">{minutesText(e.minutes)} · {FLAVOUR_LABEL[e.flavour]}</span>
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold">{line}{badge}</span>
          </span>
        </Card>
      ) : (
        <Card {...face} padded="sm" className="flex h-full min-h-36 flex-col items-start !pb-2">
          <span className="flex w-full items-center gap-2 pr-9">
            <span className="text-[2rem] leading-none" aria-hidden="true">{hub.iconOf(e.id)}</span>
            <span className="text-ink-3"><FamilyGlyph family={e.family} /></span>
          </span>
          <span id={id} className="mt-2 line-clamp-2 font-display text-lg leading-tight font-semibold text-balance">{e.title}</span>
          <span className="mt-1 text-sm leading-snug text-ink-2">{minutesText(e.minutes)} · {FLAVOUR_LABEL[e.flavour]}</span>
          <span className="mt-1 text-sm font-bold">{line}</span>
          <span className="mt-auto flex min-h-8 items-end pt-1.5 pr-9">{badge}</span>
        </Card>
      )}
      <HeartButton game={e.id} describedBy={id} className={cx('!absolute', list ? 'top-1/2 right-12 -translate-y-1/2' : 'top-0.5 right-0.5')} />
      {menu}
    </motion.li>
  );
}
