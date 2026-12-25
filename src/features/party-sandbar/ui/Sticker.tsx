// Three stickers, drawn here (spec 6.5). A white die-cut edge and a faint shadow keep them stuck to the page.
import type { JSX, ReactNode } from 'react';
import { cx } from '@/core/ui';

const S = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** The outline twice: once fat and white for the cut edge, once as the sticker itself. */
function DieCut({ d, fill, children, className }: { d: string; fill: string; children: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 80 80" aria-hidden="true" className={cx('overflow-visible', className)}>
      <path d={d} transform="translate(1 2.6)" className="fill-ink stroke-ink opacity-15" strokeWidth="9" {...S} />
      <path d={d} className="fill-white stroke-white" strokeWidth="8.5" {...S} />
      <path d={d} className={cx(fill, 'stroke-ink')} strokeWidth="1.8" {...S} />
      {children}
    </svg>
  );
}

function CacklingClam({ className }: { className?: string }) {
  return (
    <DieCut className={className} fill="fill-pearl-soft" d="M12 40 C8 22 22 11 40 11 C58 11 72 22 68 40 C74 52 60 68 40 68 C20 68 6 52 12 40 Z">
      <path d="M15 41 C24 34 56 34 65 41 C60 55 20 55 15 41 Z" className="fill-accent" />
      <path d="M27 48 C33 43 47 43 53 48 C46 52.5 34 52.5 27 48 Z" className="fill-accent-soft" />
      <path d="M12 40 q4.6 -4.6 9.3 -2.4 q4.6 -4.4 9.3 -2.3 q4.7 -4.4 9.4 -0.4 q4.7 -4 9.4 0.4 q4.7 -2.1 9.3 2.3 q4.7 -2.2 9.3 2.4" className="fill-none stroke-ink" strokeWidth="1.8" {...S} />
      <path d="M40 14 V24 M27 16 L30 25 M53 16 L50 25 M17 58 C24 63 32 65 40 65 C48 65 56 63 63 58" className="fill-none stroke-pearl" strokeWidth="1.6" {...S} />
      <path d="M25 30 q4 -5.5 8 0 M47 30 q4 -5.5 8 0" className="fill-none stroke-ink" strokeWidth="2.4" {...S} />
      <path d="M61 29 c4 4.6 3.4 8 0.4 8 c-3 0 -3.6 -3.4 -0.4 -8 Z" className="fill-cove" />
    </DieCut>
  );
}

function SeaGlassHeart({ className }: { className?: string }) {
  return (
    <DieCut className={className} fill="fill-primary-soft" d="M40 69 C21 58 9 45 10.5 29 C11.8 16 27 9.5 36 18.6 C38 20.4 39.2 22 40.4 24 C42 21 44 18.6 47 16.4 C57 9.6 70 17 69.6 30 C69 46 58 58.6 40 69 Z">
      <path d="M39 61 C26 53 17.6 43 18.6 31 C19.2 24 26 20.4 31.6 24.6" className="fill-none stroke-primary opacity-50" strokeWidth="2.2" {...S} />
      <path d="M50 22.6 C56.6 19.8 63 24 62.6 31.6" className="fill-none stroke-white" strokeWidth="4.6" {...S} />
      <circle cx="60.6" cy="38" r="2" className="fill-white" />
      <path d="M27 40 l3 2.4 M46 53 l3.4 -2 M36 32 l2.4 1 M52 40 l2.6 -0.6 M33 50 l1.8 2" className="fill-none stroke-primary opacity-60" strokeWidth="1.4" {...S} />
    </DieCut>
  );
}

function GooglyStarfish({ className }: { className?: string }) {
  return (
    <DieCut className={className} fill="fill-shell-soft" d="M40 9 C44.6 9 46.6 24 50 28 C54.6 30.4 70 28 71.4 32.4 C72.8 37 59.6 43.6 57.4 48.4 C57 53.6 64 67 60 69.8 C56 72.6 45.6 61.4 40 61.4 C34.4 61.4 24 72.6 20 69.8 C16 67 23 53.6 22.6 48.4 C20.4 43.6 7.2 37 8.6 32.4 C10 28 25.4 30.4 30 28 C33.4 24 35.4 9 40 9 Z">
      <circle cx="31.6" cy="36" r="8.2" className="fill-white stroke-ink" strokeWidth="1.8" />
      <circle cx="48.4" cy="37.4" r="5.4" className="fill-white stroke-ink" strokeWidth="1.8" />
      <circle cx="28.4" cy="32.6" r="3.2" className="fill-black" />
      <circle cx="50.4" cy="39.6" r="2.2" className="fill-black" />
      <path d="M31.6 50 q4 5.6 8.6 1.6 q4 -3.6 8.4 -0.6" className="fill-none stroke-ink" strokeWidth="2.2" {...S} />
      <g className="fill-shell opacity-60"><circle cx="40" cy="17.6" r="1.7" /><circle cx="17.6" cy="34" r="1.5" /><circle cx="63" cy="34.4" r="1.5" /><circle cx="24.6" cy="62" r="1.6" /><circle cx="55" cy="62" r="1.6" /></g>
    </DieCut>
  );
}

const ART: Record<string, (p: { className?: string }) => JSX.Element> = { funniest: CacklingClam, sweetest: SeaGlassHeart, unhinged: GooglyStarfish };

export function StickerArt({ stamp, className }: { stamp: string; className?: string }) {
  const Art = ART[stamp] ?? SeaGlassHeart;
  return <Art className={className} />;
}
