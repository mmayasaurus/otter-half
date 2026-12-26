// My heart on a game, and my partner's behind it.
import { useRef, useState } from 'react';
import { motion, useAnimate } from 'motion/react';
import { Heart as HeartIcon } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { IconButton, cx, toast } from '@/core/ui';
import { TOAST } from '../content/copy';
import { setHeart } from '../data/picks';
import { useHub } from '../data/useHub';

const SPARKS = [{ x: -15, y: -16 }, { x: 0, y: -23 }, { x: 15, y: -15 }];

export function useHeart(game: string): { mine: boolean; theirs: boolean; toggle(): void } {
  const hub = useHub();
  const mine = hub.mine.favs.has(game);
  return {
    mine,
    theirs: hub.theirs.favs.has(game),
    toggle: () => {
      sfx.play('pop', { pitch: mine ? 0.85 : 1 });
      haptics.light();
      setHeart(hub.me.id, game, !mine).catch((err: unknown) => {
        console.error('[table-nook] could not keep the heart', err);
        toast(TOAST.failed);
      });
    },
  };
}

export function HeartButton({ game, describedBy, className }: { game: string; describedBy: string; className?: string }) {
  const { mine, theirs, toggle } = useHeart(game);
  const still = useReducedMotion();
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const other = useRef<HTMLSpanElement>(null);
  const [sparks, setSparks] = useState(0);

  const onClick = (): void => {
    toggle();
    if (still) return;
    void animate(scope.current, { scale: [1, 1.3, 1] }, { duration: 0.22 });
    if (mine || !theirs || !other.current) return;
    void animate(scope.current, { x: [0, 4, 0] }, { duration: 0.3, delay: 0.12 });
    void animate(other.current, { x: [0, -4, 0] }, { duration: 0.3, delay: 0.12 });
    setSparks((n) => n + 1);
  };

  return (
    <IconButton label={mine ? 'Remove from favourites' : 'Add to favourites'} aria-describedby={describedBy} onClick={onClick} className={className}>
      <span className="relative grid size-6 place-items-center">
        {theirs && (
          <span ref={other} className="absolute top-0 left-2.5 text-pearl" data-heart="theirs">
            <HeartIcon size={16} strokeWidth={2.4} className={cx(mine && 'fill-current')} aria-hidden="true" />
          </span>
        )}
        <span ref={scope} className={cx('relative inline-flex', theirs && '-translate-x-1 translate-y-0.5', mine ? 'text-accent' : 'text-ink-3')} data-heart={mine ? 'mine' : 'none'}>
          <HeartIcon size={21} strokeWidth={2.2} className={mine ? 'fill-current' : 'fill-surface'} aria-hidden="true" />
        </span>
        {sparks > 0 &&
          SPARKS.map((p, i) => (
            <motion.span
              key={`${sparks}-${i}`}
              className="pointer-events-none absolute size-1.5 rounded-pill bg-shell"
              initial={{ opacity: 1, x: 0, y: 0, scale: 0.4 }}
              animate={{ opacity: 0, x: p.x, y: p.y, scale: 1.3 }}
              transition={{ duration: 0.55, delay: 0.24 + i * 0.05 }}
            />
          ))}
      </span>
    </IconButton>
  );
}
