// The kit's small drawings, all in code and all in theme colours: rock with a sealed note, kelp bundle, bottle.
import { cx } from '@/core/ui';

interface ArtProps {
  className?: string;
}

/** A rock with the corner of a sealed note sticking out from under it. */
export function RockNote({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 120 84" className={cx('overflow-visible', className)} aria-hidden="true">
      <ellipse cx="62" cy="76" rx="54" ry="7" className="fill-line" />
      <g className="stroke-line-strong" strokeWidth="2" strokeLinejoin="round">
        <path d="M6 58 L38 47 L50 74 L16 79 Z" className="fill-surface" />
        <path d="M6 58 L16 79 L23 66 Z" className="fill-accent-soft" />
        <path d="M24 62 L38 57 M27 68 L41 63" fill="none" strokeLinecap="round" opacity="0.55" />
      </g>
      <path d="M30 76 C26 52 38 24 62 20 C86 16 108 40 110 66 C111 74 106 77 98 77 L38 77 C33 77 31 78 30 76 Z" className="fill-ink-3" />
      <path d="M42 50 C46 36 56 28 68 27 C60 34 54 42 52 54 C50 62 40 60 42 50 Z" className="fill-surface" opacity="0.28" />
      <path d="M80 36 C90 42 97 52 98 62" className="stroke-ink" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.25" />
      <path d="M92 22 C88 16 94 12 90 5 M99 27 C97 21 104 17 101 10" className="stroke-good" strokeWidth="4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** A gift wrapped in kelp. `untying` pulls the ribbon apart. */
export function KelpBundle({ className, untying = false }: ArtProps & { untying?: boolean }) {
  const move = 'transition-[transform,opacity] duration-300 ease-glide [transform-box:fill-box] motion-reduce:transition-none';
  return (
    <svg viewBox="0 0 72 72" className={cx('overflow-visible', className)} aria-hidden="true">
      <ellipse cx="36" cy="66" rx="25" ry="4" className="fill-line" />
      <path d="M12 34 C12 24 22 20 36 20 C50 20 60 24 60 34 L58 56 C57 64 50 66 36 66 C22 66 15 64 14 56 Z" className="fill-good-soft stroke-good" strokeWidth="2.5" />
      <path d="M20 30 C28 27 44 27 52 30" className="stroke-good" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.4" />
      <g className="stroke-good" strokeWidth="6" strokeLinecap="round" fill="none">
        <path d="M36 21 C33 34 39 48 36 65" className={cx(move, untying && 'translate-y-4 opacity-0')} />
        <path d="M13 45 C26 41 46 49 59 45" className={cx(move, untying && 'translate-y-5 opacity-0')} />
      </g>
      <g className="fill-good">
        <path d="M36 21 C28 6 14 6 15 14 C16 21 28 22 36 21 Z" className={cx(move, 'origin-bottom-right', untying && '-translate-x-4 -rotate-45 opacity-0')} />
        <path d="M36 21 C44 6 58 6 57 14 C56 21 44 22 36 21 Z" className={cx(move, 'origin-bottom-left', untying && 'translate-x-4 rotate-45 opacity-0')} />
      </g>
      <circle cx="36" cy="20" r="5" className="fill-shell" />
    </svg>
  );
}

/** A tiny bottle with a rolled note. */
export function Bottle({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 40 28" className={cx('overflow-visible', className)} aria-hidden="true">
      <g strokeWidth="2" strokeLinejoin="round" className="stroke-cove">
        <path d="M3 14 C3 8 7 5 12 5 L23 5 C26 5 27 9 30 9 L34 9 L34 19 L30 19 C27 19 26 23 23 23 L12 23 C7 23 3 20 3 14 Z" className="fill-cove-soft" />
        <rect x="33" y="10" width="5" height="8" rx="1.5" className="fill-shell stroke-shell" />
        <rect x="9" y="10" width="14" height="8" rx="2" className="fill-surface" />
        <path d="M13 10 L13 18" fill="none" />
      </g>
    </svg>
  );
}
