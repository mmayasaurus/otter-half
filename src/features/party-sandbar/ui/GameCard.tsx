// One game on Home, and the small card for a quick dip (spec 3.1.6, 3.1.7).
import { haptics } from '@/core/fx';
import { cx } from '@/core/ui';
import type { DipGame } from '../model/games';
import type { GameLike } from '../model/types';
import { DIPS, GAMES } from '../strings';
import { PRESS } from './common';

export function GameCard({ game, tags, waiting, onOpen }: { game: GameLike; tags: string[]; waiting: number; onOpen: () => void }) {
  const about = [GAMES.a11y(game.title, game.pitch), tags.join(', '), waiting > 0 && GAMES.badge(waiting)].filter(Boolean).join('. ');
  return (
    <button type="button" data-game={game.id} aria-label={about} onClick={() => { haptics.tap(); onOpen(); }}
      className={cx('flex w-full items-start gap-3 rounded-card border border-line bg-surface p-3 text-left shadow-card', PRESS)}>
      <span aria-hidden="true" className="grid size-12 flex-none place-items-center rounded-control bg-tone-soft text-2xl">{game.glyph}</span>
      <span aria-hidden="true" className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className="font-display text-lg font-semibold leading-tight text-ink">{game.title}</span>
          {waiting > 0 && <span className="nums flex-none rounded-pill bg-primary-soft px-2 py-0.5 text-xs font-extrabold text-ink">🫧 {waiting > 99 ? '99+' : waiting}</span>}
        </span>
        <span className="mt-0.5 line-clamp-2 text-sm leading-snug text-ink-2">{game.pitch}</span>
        <span className="mt-2 flex flex-wrap gap-1.5">
          {tags.map((t) => <span key={t} className="rounded-pill bg-surface-2 px-2 py-0.5 text-xs font-bold text-ink-2">{t}</span>)}
        </span>
      </span>
    </button>
  );
}

export function DipCard({ game, onOpen }: { game: DipGame; onOpen: () => void }) {
  return (
    <button type="button" data-dip={game.id} aria-label={DIPS.a11y(game.quick.label, game.title)} onClick={() => { haptics.tap(); onOpen(); }}
      className={cx('flex h-[4.75rem] w-[8.25rem] flex-none snap-start flex-col justify-between rounded-control border-2 border-line bg-surface p-2.5 text-left', PRESS)}>
      <span aria-hidden="true" className="flex items-start gap-1.5">
        <span className="text-lg leading-none">{game.glyph}</span>
        <span className="line-clamp-2 min-w-0 text-sm font-bold leading-tight text-ink">{game.quick.label}</span>
      </span>
      <span aria-hidden="true" className="truncate text-xs text-ink-2">{DIPS.sub}</span>
    </button>
  );
}
