import { cx } from '@/core/ui';
import { haptics, sfx } from '@/core/fx';
import { categoryOf } from '../content';
import { difficultyName } from '../decks';
import type { CategoryId, Difficulty } from '../logic/types';

/** Three doors. Also shown, disabled, to the partner who is waiting for the choice. */
export function CategoryTiles({ offer, tier, onPick, busy }: {
  offer: readonly CategoryId[]; tier: Difficulty; onPick?: (cat: CategoryId) => void;
  /** The tile that was tapped, while its question is being drawn. */
  busy?: CategoryId | null;
}) {
  return (
    <div className="flex flex-col gap-3" role="group" aria-label="Categories to choose from">
      {offer.map((id) => {
        const category = categoryOf(id);
        return (
          <button key={id} type="button" data-category={id} disabled={!onPick || !!busy} aria-busy={busy === id}
            onClick={() => { haptics.light(); sfx.play('flip'); onPick?.(id); }}
            className={cx('flex min-h-20 w-full items-center gap-4 rounded-card bg-surface px-4 py-3 text-left shadow-card transition-transform duration-150 active:scale-[0.98]',
              !onPick && 'opacity-75', busy === id && 'ring-2 ring-primary')}>
            <span aria-hidden="true" className="flex h-13 w-13 flex-none items-center justify-center rounded-control bg-tone-soft text-3xl">{category.glyph}</span>
            <span className="min-w-0">
              <span className="block font-display text-xl font-semibold leading-tight text-ink">{category.title}</span>
              <span className="block text-sm font-bold text-ink-2">{difficultyName(tier)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
