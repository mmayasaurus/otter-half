// Three small drawings of our own. All decorative: the words are always beside them.
interface Glyph { size?: number; className?: string }

export function RibbonGlyph({ size = 34, className }: Glyph) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false" className={className}>
      <path d="M13 21 8 37l6-3 4 4 4-14ZM27 21l5 16-6-3-4 4-4-14Z" fill="currentColor" opacity="0.7" />
      <path d="m20 2 3.6 2.7 4.5-.1 1.4 4.3 3.7 2.6-1.5 4.2 1.5 4.3-3.7 2.6-1.4 4.2-4.5-.1L20 29.4l-3.6-2.7-4.5.1-1.4-4.2-3.7-2.6 1.5-4.3-1.5-4.2 3.7-2.6 1.4-4.3 4.5.1Z" fill="currentColor" />
      <circle cx="20" cy="15.7" r="7.6" className="fill-surface" />
      <path d="M20 20.6c-3.2-2-5-3.9-5-6 0-1.5 1.1-2.6 2.5-2.6 1 0 1.9.5 2.5 1.5.6-1 1.5-1.5 2.5-1.5 1.4 0 2.5 1.1 2.5 2.6 0 2.1-1.8 4-5 6Z" fill="currentColor" />
    </svg>
  );
}

const FAN = 'M6 21C5 12 11 5 20 5s15 7 14 16c-1.5 5-6 8-10 9l-1 4h-6l-1-4C12 29 7.5 26 6 21Z';

/** Open and full, with a sparkle: "has". Closed and empty, with a bubble: "hasn't". */
export function ShellGlyph({ size = 40, className, full }: Glyph & { full: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" focusable="false" className={className}>
      <path d={FAN} fill={full ? 'currentColor' : 'none'} fillOpacity={full ? 0.28 : 0} strokeDasharray={full ? undefined : '3.5 3.5'} />
      {full ? (
        <>
          <path d="M20 29V11M16 29 11.5 13M24 29l4.5-16" />
          <path d="M34 1.5 35 5l3.5 1L35 7l-1 3.5L33 7l-3.5-1L33 5Z" fill="currentColor" stroke="none" />
        </>
      ) : <circle cx="34" cy="5" r="2.8" />}
    </svg>
  );
}

/** Two ropes and a nail: what a plaque hangs from. */
export function Ropes({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 26" width="120" height="26" aria-hidden="true" focusable="false" className={className}>
      <path d="M60 5 14 26M60 5l46 21" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="60" cy="5" r="4" fill="currentColor" />
    </svg>
  );
}
