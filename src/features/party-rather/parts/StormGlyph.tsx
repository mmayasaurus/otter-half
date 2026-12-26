// Two little cards leaning away from each other, one wave and one sun: Split Second at a glance.
export function StormGlyph() {
  return (
    <svg viewBox="0 0 72 72" className="h-[4.5rem] w-[4.5rem] flex-none" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <g transform="rotate(-9 24 38)">
        <rect x="6" y="16" width="29" height="42" rx="9" className="fill-primary-soft stroke-primary" />
        <path d="M12.5 35c2.7-3.5 5.3-3.5 8 0s5.3 3.5 8 0M12.5 43c2.7-3.5 5.3-3.5 8 0s5.3 3.5 8 0" className="stroke-primary" />
      </g>
      <g transform="rotate(9 48 38)">
        <rect x="37" y="16" width="29" height="42" rx="9" className="fill-accent-soft stroke-accent" />
        <circle cx="51.5" cy="37" r="5" className="fill-accent stroke-accent" />
        <path d="M51.5 26.5v1.5M51.5 46v1.5M41.5 37h1.5M60 37h1.5" className="stroke-accent" />
      </g>
      <path d="M36 4v7M27 7l2 5M45 7l-2 5" className="stroke-shell" />
    </svg>
  );
}
