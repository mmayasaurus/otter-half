// The pieces other modules put on their own screens (spec 3.5).
import { Card, cx } from '@/core/ui';
import { dateLabel } from '@/core/copy';
import { go } from '@/core/nav';
import { ItemArt, Medallion, lookOf, type ShellHue } from './art';
import { useLogbook, useWorld } from './context';
import { paletteOf } from './cards';
import { useKeystone, useSet } from './hooks';
import { isFound, isKept } from './sets';
import { t } from './strings';
import type { CardPalette, KeepsakeCard, SetDef, SetItem, SetView, Tier } from './types';

export const tierWord = (tier: Tier): string =>
  tier === 0 ? '' : t(({ 1: 'tier.sandstone', 2: 'tier.seaglass', 3: 'tier.moonstone' } as const)[tier]);

export type ItemPhase = 'kept' | 'pooled' | 'missing';

/** What a screen reader hears for one item, with its state in words. */
export function itemLabel(item: SetItem, phase: ItemPhase): string {
  const name = phase === 'missing' ? t('sets.unknown') : item.name;
  const side = item.half === 'left' ? t('sets.left', { name }) : item.half === 'right' ? t('sets.right', { name }) : name;
  if (phase === 'missing') return name;
  return phase === 'pooled' ? `${side}, ${t('sets.pooled')}` : item.half ? item.name : side;
}

// ----- SetProgress -----------------------------------------------------------------------------------------------

const DOT: Readonly<Record<ShellHue, string>> = {
  shell: 'bg-shell', pearl: 'bg-pearl', cove: 'bg-cove', accent: 'bg-accent', play: 'bg-play', adventure: 'bg-adventure',
  together: 'bg-together', primary: 'bg-primary',
};

/** One pip per item: filled when kept, half filled while a half waits in the pool, an outline when missing. */
export function Pips({ def, view }: { def: SetDef; view: Pick<SetView, 'have' | 'pool'> }) {
  return (
    <span className="flex flex-wrap items-center gap-1" aria-hidden="true">
      {def.items.map((item) => {
        const look = lookOf(item);
        const color = look ? DOT[look.hue] : 'bg-tone';
        const kept = view.have.includes(item.id);
        const pooled = view.pool.includes(item.id);
        const round = item.half === 'left' ? 'rounded-l-full mr-[-2px]' : item.half === 'right' ? 'rounded-r-full' : 'rounded-full';
        const box = item.half ? 'h-3.5 w-[7px]' : 'size-3';
        return (
          <span
            key={item.id}
            className={cx(box, round, kept ? color : 'border border-line-strong', pooled && !kept && 'overflow-hidden')}
          >
            {pooled && !kept && <span className={cx('mt-[50%] block h-full w-full', color)} />}
          </span>
        );
      })}
    </span>
  );
}

export function Stamp({ children, thump }: { children: string; thump?: boolean }) {
  return (
    <span className={cx('inline-block -rotate-6 rounded-lg border-2 border-good px-2 py-0.5 font-display text-sm font-bold text-good', thump && 'mk-stamp')}>
      {children}
    </span>
  );
}

export interface SetProgressProps {
  setId: string;
  compact?: boolean;
  /** Default: opens the collection in the Logbook. */
  onPress?: () => void;
}
export function SetProgress({ setId, compact, onPress }: SetProgressProps) {
  const view = useSet(setId);
  const { def } = view;
  if (!def) return <></>;
  const started = view.have.length + view.pool.length > 0;
  const count = t('sets.progress', { a: view.have.length, b: view.total });
  const open = onPress ?? (() => go(`/logbook/sets/${encodeURIComponent(setId)}`));
  const peek = def.items.find((item) => view.have.includes(item.id) || view.pool.includes(item.id)) ?? def.items[0]!;
  return (
    <Card onClick={open} padded={compact ? 'sm' : 'md'} className="w-full text-left">
      <span className="flex w-full items-center gap-3">
        {!compact && <ItemArt item={peek} whole size={48} ghost={!started} />}
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-2">
            <span className="font-display text-lg leading-tight font-semibold text-ink">{def.title}</span>
            {view.complete ? <Stamp>{t('sets.complete')}</Stamp> : <span className="shrink-0 text-sm font-bold text-ink-2">{count}</span>}
          </span>
          {!compact && !started && def.hint && <span className="mt-0.5 block text-sm text-ink-2">{def.hint}</span>}
          <span className="mt-2 block"><Pips def={def} view={view} /></span>
        </span>
      </span>
    </Card>
  );
}

// ----- KeepsakeCardView ------------------------------------------------------------------------------------------

const PAPER: Readonly<Record<CardPalette, { card: string; soft: string; rule: string }>> = {
  sand: { card: 'bg-surface-2 text-ink', soft: 'text-ink-2', rule: 'border-line-strong' },
  kelp: { card: 'bg-primary-soft text-ink', soft: 'text-ink-2', rule: 'border-primary' },
  coral: { card: 'bg-accent-soft text-ink', soft: 'text-ink-2', rule: 'border-accent' },
  // Night in both themes: the cove tokens trade places, so the dark theme takes the deep one.
  night: { card: 'bg-cove text-cove-ink dark:bg-cove-soft dark:text-ink', soft: 'text-cove-ink dark:text-ink-2', rule: 'border-cove-ink dark:border-cove' },
  pearl: { card: 'bg-pearl-soft text-ink', soft: 'text-ink-2', rule: 'border-pearl' },
  gold: { card: 'bg-shell-soft text-ink', soft: 'text-ink-2', rule: 'border-shell' },
};

function Swell() {
  return (
    <svg viewBox="0 0 320 60" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[16%] max-h-24 w-full opacity-15">
      <path d="M0 26c27-18 53-18 80 0s53 18 80 0 53-18 80 0 53 18 80 0v34H0Z" fill="currentColor" />
      <path d="M0 40c20-12 40-12 60 0s40 12 60 0 40-12 60 0 40 12 60 0 40-12 80 0v20H0Z" fill="currentColor" />
    </svg>
  );
}

const REACTIONS: Readonly<Record<string, readonly [icon: string, word: Parameters<typeof t>[0]]>> = {
  heart: ['❤️', 'cards.react.heart'], laugh: ['😂', 'cards.react.laugh'], wow: ['😮', 'cards.react.wow'],
  proud: ['🌟', 'cards.react.proud'], hug: ['🤗', 'cards.react.hug'],
};
/** `data.reactions` of a card, in the order the members came aboard. Anything unknown is left out. */
export function reactionsOf(card: Pick<KeepsakeCard, 'data'>, members: readonly string[]): { by: string; icon: string; word: string }[] {
  const all = (card.data as { reactions?: unknown } | null | undefined)?.reactions;
  if (typeof all !== 'object' || all === null) return [];
  return members.flatMap((by) => {
    const known = REACTIONS[String((all as Record<string, unknown>)[by])];
    return known ? [{ by, icon: known[0], word: t(known[1]) }] : [];
  });
}

export interface KeepsakeCardViewProps {
  card: KeepsakeCard;
  /** Accepted already; the picture export comes later. */
  shareable?: boolean;
  size?: 'thumb' | 'full';
}
/** One page: a 4:5 card with its picture, title, date, lines and both names. */
export function KeepsakeCardView({ card, size = 'full' }: KeepsakeCardViewProps) {
  const world = useWorld();
  const paper = PAPER[paletteOf(card)];
  const [a, b] = (world?.who.members ?? []).map((id) => world?.who.names[id] ?? '');
  const reactions = reactionsOf(card, world?.who.members ?? []);
  if (size === 'thumb') {
    // A little picture of the page: everything in it is sized by its own width, so it never breaks. Larger text makes
    // the places it sits in wider; whoever shows it puts the title and the date in the button's name.
    return (
      <span className="@container block w-full">
        <span className={cx('relative flex aspect-[4/5] w-full flex-col overflow-hidden rounded-[13cqw] p-[5cqw] text-center shadow-card', paper.card)}>
          <span className={cx('flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-[3cqw] rounded-[9cqw] border px-[3cqw] pb-[7cqw]', paper.rule)}>
            <span className={cx('leading-none', card.title.length > 24 ? 'text-[20cqw]' : 'text-[25cqw]')} aria-hidden="true">{card.art}</span>
            <span className={cx('line-clamp-4 w-full shrink-0 font-display leading-[1.15] font-semibold break-words', card.title.length > 24 ? 'text-[max(11px,10cqw)]' : 'text-[max(12px,11.5cqw)]')}>{card.title}</span>
            <span className={cx('text-[max(10.5px,7.5cqw)] font-semibold', paper.soft)}>{dateLabel(card.day, 'short')}</span>
          </span>
          <Swell />
        </span>
      </span>
    );
  }
  // A page with a lot to say is set a little smaller; whatever still does not fit makes the page longer, never cut.
  const full = card.title.length + card.lines.reduce((n, line) => n + line.length + 12, 0) > 260;
  return (
    // `clip`, not `hidden`: only then is 4:5 the smallest height and not a fixed one.
    <article className={cx('relative flex aspect-[4/5] w-full flex-col overflow-clip rounded-card p-3 shadow-pop select-text', paper.card)}>
      <div className={cx('relative z-10 flex flex-1 flex-col items-center rounded-[1rem] border px-4 text-center', full ? 'py-5' : 'py-6', paper.rule)}>
        <span className={cx('leading-none', full ? 'text-5xl' : 'text-6xl')} aria-hidden="true">{card.art}</span>
        <h2 className={cx('w-full font-display leading-tight font-semibold text-balance break-words', full ? 'mt-3 text-[1.4rem]' : 'mt-4 text-[1.7rem]')}>{card.title}</h2>
        <p className={cx('mt-1 text-sm font-semibold', paper.soft)}>{dateLabel(card.day, 'long')}</p>
        <div className={cx('flex w-full flex-1 flex-col justify-center leading-snug', full ? 'my-4 gap-2 text-[0.95rem]' : 'my-5 gap-2 text-[1.02rem]')}>
          {card.lines.map((line, i) => <p key={i} className="break-words">{line}</p>)}
        </div>
        {reactions.length > 0 && (
          <p className="mb-2 flex justify-center gap-2">
            {reactions.map((r) => (
              <span key={r.by} role="img" aria-label={`${world?.who.names[r.by] ?? ''}: ${r.word}`} className="grid size-9 place-items-center rounded-full bg-surface text-lg shadow-card">{r.icon}</span>
            ))}
          </p>
        )}
        {a && <p className="font-display text-lg font-semibold italic">{b ? t('cards.sign', { a, b }) : a}</p>}
      </div>
      <Swell />
    </article>
  );
}

// ----- KeystoneBadge, ItemTile -----------------------------------------------------------------------------------

/** A Keystone's stone with its pebbles, for a results screen. */
export function KeystoneBadge({ id, size = 56, showTitle }: { id: string; size?: number; showTitle?: boolean }) {
  const { def, tier } = useKeystone(id);
  if (!def || (def.hidden && tier === 0)) return <></>;
  const label = tier === 0 ? def.title : t('latest.tier', { title: def.title, tier: tierWord(tier) });
  return (
    <span className="inline-flex flex-col items-center gap-1 text-center">
      <Medallion id={id} icon={def.icon} tier={tier} of={def.tiers.length} size={size} {...(showTitle ? {} : { label })} />
      {showTitle && (
        <span className="max-w-32 text-sm leading-tight font-bold text-ink">
          {def.title}
          {tier > 0 && <span className="block text-xs font-semibold text-ink-2">{tierWord(tier)}</span>}
        </span>
      )}
    </span>
  );
}

/** One collection item as this Raft knows it: its picture once found, an outline before that. */
export function ItemTile({ itemId, size = 72 }: { itemId: string; size?: number }) {
  const world = useWorld();
  const { core: { registry } } = useLogbook();
  const item = registry.item(itemId)?.item;
  if (!item) return <></>;
  const state = world?.item(itemId);
  const phase: ItemPhase = isKept(item, state) ? 'kept' : isFound(state) ? 'pooled' : 'missing';
  return (
    <span role="img" aria-label={itemLabel(item, phase)} className="inline-grid">
      <ItemArt item={item} size={size} ghost={phase === 'missing'} whole={phase === 'kept'} />
    </span>
  );
}
