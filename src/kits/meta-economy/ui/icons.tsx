// The kit's small drawings: Bond ring mark, half Pearl, resting otter, pouch, crate.
import { useId, type ReactElement } from 'react';

const deco = { 'aria-hidden': true as const, focusable: 'false' as const };

export function BondMark({ size = 18 }: { size?: number }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...deco}>
      <circle cx="12" cy="12" r="8.6" stroke="var(--oh-line)" strokeWidth="4" />
      <path d="M12 3.4a8.6 8.6 0 1 1-8.2 6" stroke="var(--oh-accent)" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** A half-disc sliding into a small shell. */
export function HalfPearl({ size = 22 }: { size?: number }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...deco}>
      <path d="M3.5 13.5h17c-.8 4.6-4.2 7-8.5 7s-7.7-2.4-8.5-7Z" fill="var(--oh-surface)" stroke="var(--oh-pearl)" strokeWidth="1.5" strokeLinejoin="round" />
      <g className="eco-half__disc">
        <path d="M12 4.2a7 7 0 0 0 0 14Z" fill="#d9c8f6" stroke="#7455b8" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M8 9.6c.4-1.3 1.2-2.2 2.4-2.7" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      </g>
      <path d="M12 4.2a7 7 0 0 1 0 14" stroke="var(--oh-pearl)" strokeWidth="1.5" strokeDasharray="2 2.6" strokeLinecap="round" />
    </svg>
  );
}

/** A dozing otter face. */
export function RestingOtter({ size = 24 }: { size?: number }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...deco}>
      <circle cx="5.6" cy="7" r="2.3" fill="#6e4a30" />
      <circle cx="18.4" cy="7" r="2.3" fill="#6e4a30" />
      <path d="M12 3.6c5 0 8.4 3.5 8.4 8.3S17 20.4 12 20.4s-8.4-3.7-8.4-8.5S7 3.6 12 3.6Z" fill="#8a6042" />
      <ellipse cx="12" cy="15" rx="5.4" ry="4" fill="#f0dcc0" />
      <path d="M6.6 10.6c.8.9 2 .9 2.8 0M14.6 10.6c.8.9 2 .9 2.8 0" stroke="#33211a" strokeWidth="1.4" strokeLinecap="round" />
      <ellipse cx="12" cy="12.9" rx="1.5" ry="1.1" fill="#33211a" />
      <path d="M12 14v1.2" stroke="#33211a" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  );
}

export function PouchArt({ size = 96, open = false }: { size?: number; open?: boolean }): ReactElement {
  const id = useId();
  return (
    <svg className="eco-pouch" data-open={open} width={size} height={size} viewBox="0 0 96 96" fill="none" {...deco}>
      <defs>
        <linearGradient id={id} x1="20" y1="34" x2="76" y2="90" gradientUnits="userSpaceOnUse">
          <stop stopColor="#e7a766" />
          <stop offset="1" stopColor="#b9713a" />
        </linearGradient>
      </defs>
      <ellipse cx="48" cy="88" rx="28" ry="4" fill="var(--oh-ink)" opacity="0.12" />
      <path d="M34 36C20 46 13 60 16 74c2 9 12 13 32 13s30-4 32-13c3-14-4-28-18-38Z" fill={`url(#${id})`} stroke="#7d4a22" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M25 62c2-7 6-13 11-17M70 58c-2-5-4-9-8-13" stroke="#f6cd98" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
      <g className="eco-pouch__neck">
        <path d="M34 36c-6-5-9-11-8-18 5 3 8 3 12 0 3 4 7 4 10 0 3 4 7 4 10 0 4 3 7 3 12 0 1 7-2 13-8 18Z" fill="#d9925a" stroke="#7d4a22" strokeWidth="2.5" strokeLinejoin="round" />
      </g>
      <g className="eco-pouch__string">
        <path d="M32 37c10 4 22 4 32 0" stroke="#fff3d6" strokeWidth="4" strokeLinecap="round" />
        <path d="M60 39c5 2 8 6 8 11M56 40c2 3 3 7 1 12" stroke="#fff3d6" strokeWidth="3" strokeLinecap="round" />
      </g>
      <path d="M48 74.6 42.6 72c-4.6-2.4-6-9-3.2-12 2.200-2.400 5.400-3 8.600-3s6.400.6 8.600 3c2.800 3 1.400 9.600-3.200 12Z" fill="#f5c24b" stroke="#a86f00" strokeWidth="2" strokeLinejoin="round" />
      <path d="M48 72.500V60M46 72l-3.600-9.500M50 72l3.600-9.500" stroke="#b97d08" strokeWidth="1.800" strokeLinecap="round" />
    </svg>
  );
}

/** A crate whose lid tilts open to show an emoji. */
export function CrateIcon({ icon, delay = 0 }: { icon: string; delay?: number }): ReactElement {
  const style = { animationDelay: `${delay}ms` };
  return (
    <span className="relative inline-flex h-11 w-11 shrink-0 items-end justify-center" aria-hidden="true">
      <span className="eco-crate__icon absolute -top-0.5 text-xl leading-none" style={{ animationDelay: `${delay + 160}ms` }}>{icon}</span>
      <svg width="44" height="44" viewBox="0 0 44 44" fill="none" {...deco}>
        <g className="eco-crate__lid" style={style}>
          <rect x="5" y="19" width="34" height="5" rx="1.500" fill="#c98c50" stroke="#7d4a22" strokeWidth="1.800" />
        </g>
        <path d="M7 25h30l-2 14H9Z" fill="#b9793f" stroke="#7d4a22" strokeWidth="1.800" strokeLinejoin="round" />
        <path d="M8 31.500h28M16 25.500l1 13M28 25.500l-1 13" stroke="#7d4a22" strokeWidth="1.400" opacity="0.6" />
      </svg>
    </span>
  );
}
