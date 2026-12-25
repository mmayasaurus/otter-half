// The four touch glyphs and the little bottle. Flat shapes in the current colour, 24-unit box.
import type { TouchId } from '../types';

export function TouchGlyph({ touch, size = 24, className }: { touch: TouchId; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true" fill="currentColor">
      {touch === 'chirp' && (
        <path d="M8.5 3c.6 4 1.9 5.3 5.5 6-3.6.7-4.9 2-5.5 6-.6-4-1.9-5.3-5.5-6 3.6-.7 4.9-2 5.5-6Zm8.7-1c.3 2.2 1.1 3 3 3.3-1.9.4-2.7 1.1-3 3.3-.4-2.2-1.1-2.9-3-3.3 1.9-.3 2.6-1.1 3-3.3Zm.3 10.5c.4 2.9 1.4 3.9 4 4.4-2.6.5-3.6 1.5-4 4.4-.5-2.9-1.5-3.9-4-4.4 2.5-.5 3.5-1.5 4-4.4Z" />
      )}
      {touch === 'coo' && <path d="M12 20.5C5.5 16 2.8 12.7 2.8 9A4.9 4.9 0 0 1 12 6.7 4.9 4.9 0 0 1 21.2 9c0 3.7-2.7 7-9.2 11.5Z" />}
      {touch === 'chuckle' && (
        <>
          <path d="M7.5 3.5c3 0 5.3 2 5.3 4.6S10.5 12.7 7.5 12.7c-.5 0-1 0-1.5-.2L3.5 14l.5-3C2.8 10.2 2.2 9.2 2.2 8.1c0-2.6 2.3-4.6 5.3-4.6Z" />
          <path d="M17 7.5c2.7 0 4.8 1.8 4.8 4.1 0 1-.4 1.9-1.2 2.6l.5 2.6-2.4-1.3c-.5.1-1.1.2-1.7.2-2.7 0-4.8-1.8-4.8-4.1S14.3 7.5 17 7.5Z" opacity={0.75} />
          <path d="M9.8 14.5c2.3 0 4.1 1.5 4.1 3.4s-1.8 3.5-4.1 3.5c-.4 0-.8 0-1.2-.1l-2.1 1 .4-2.3c-.8-.6-1.2-1.3-1.2-2.1 0-1.9 1.8-3.4 4.1-3.4Z" opacity={0.55} />
        </>
      )}
      {touch === 'whistle' && <path d="M12 2.3c.7 0 1.1.4 1.4 1l2.2 4.6 5 .7c1.4.2 1.9 1.7.9 2.7l-3.7 3.6.9 5c.2 1.4-1.2 2.3-2.3 1.7L12 19.2l-4.4 2.4c-1.2.6-2.5-.3-2.3-1.7l.9-5-3.7-3.6c-1-1-.5-2.5.9-2.7l5-.7 2.2-4.6c.3-.6.7-1 1.4-1Z" />}
    </svg>
  );
}

export function BottleGlyph({ size = 24, className, letter = true }: { size?: number; className?: string; letter?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true" fill="none">
      <path d="M9.8 5.2v3.3C7.6 9.6 6.2 11.7 6.2 14v5.2c0 1.3 1 2.3 2.3 2.3h7c1.3 0 2.3-1 2.3-2.3V14c0-2.3-1.4-4.4-3.6-5.5V5.2Z" fill="currentColor" fillOpacity={0.16} stroke="currentColor" strokeWidth={1.9} strokeLinejoin="round" />
      <path d="M9.4 2.6h5.2v2.6H9.4Z" fill="currentColor" />
      {letter && <path d="M9.3 13.5h5.4v4.4H9.3Zm0 .2 2.7 2.2 2.7-2.2" stroke="currentColor" strokeWidth={1.3} strokeLinejoin="round" />}
    </svg>
  );
}

export const TOUCH_TONE: Readonly<Record<TouchId, { soft: string; ink: string }>> = {
  chirp: { soft: 'bg-shell-soft', ink: 'text-shell' },
  coo: { soft: 'bg-together-soft', ink: 'text-together' },
  chuckle: { soft: 'bg-play-soft', ink: 'text-play' },
  whistle: { soft: 'bg-pearl-soft', ink: 'text-pearl' },
};
