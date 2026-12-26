// Six shell silhouettes, drawn on a 24 x 24 grid: a body, a second tone, and one highlight stroke.
import type { ShellShape, ShellSpot } from '../logic/shoreline';

const TONES = ['shell', 'accent', 'pearl', 'primary'] as const;

interface Art { body: string; shade: string; light: string }

const ART: Record<ShellShape, Art> = {
  cockle: {
    body: 'M12 21.5 C9.5 21.5 8.6 20 8.8 18.8 C4.2 17.2 1.9 13.2 2.4 9.2 C3 9 3.6 6 5.4 6.4 C6 4 8.2 3.4 9.2 4.2 C10 2.4 14 2.4 14.8 4.2 C15.8 3.4 18 4 18.6 6.4 C20.4 6 21 9 21.6 9.2 C22.1 13.2 19.8 17.2 15.2 18.8 C15.4 20 14.5 21.5 12 21.5 Z',
    shade: 'M12 18.6 L12 5 M10.4 18.2 L7 6.6 M13.6 18.2 L17 6.6 M9.4 17.6 L4 10.4 M14.6 17.6 L20 10.4',
    light: 'M4.6 9.8 C5.4 7.6 7 6 8.8 5.6',
  },
  whelk: {
    body: 'M10.2 2 C12.4 3 13.4 4.4 13.6 5.8 C16 6.4 17 8 16.8 9.6 C19.6 10.6 20.8 13.4 19.6 16 C18.2 19 14.6 20 12.4 22.4 C11 20.2 6.4 19.4 4.8 16 C3.6 13.4 4.8 10.6 7 9.6 C6.4 8 7 6.4 8.8 5.8 C8.6 4.4 9 3 10.2 2 Z',
    shade: 'M8.8 6 C10.4 7 12.2 7 13.6 5.9 M7 9.7 C10 11.4 14 11.4 16.8 9.7 M12.6 21.4 C10.4 18.4 11.4 14.4 17.8 13.4',
    light: 'M6.8 14.8 C6.4 13.2 7 11.8 8.2 11.2',
  },
  fan: {
    body: 'M12 21.6 L9 20.8 L9.4 18.6 L1.8 10 C1.6 8.4 2.8 7.6 3.8 7.8 C4 6 5.6 5 7 5.6 C7.6 3.8 9.4 3.2 10.4 4 C11.2 2.8 12.8 2.8 13.6 4 C14.6 3.2 16.4 3.8 17 5.6 C18.4 5 20 6 20.2 7.8 C21.2 7.6 22.4 8.4 22.2 10 L14.6 18.6 L15 20.8 Z',
    shade: 'M12 18.4 L12 5.4 M10.8 18.2 L7.6 7.4 M13.2 18.2 L16.4 7.4 M10 18 L4 9.6 M14 18 L20 9.6 M9.4 18.7 H14.6',
    light: 'M5 7.8 C5.4 7 6.2 6.8 6.8 7',
  },
  cone: {
    body: 'M12 1.8 L14 4.6 L18.4 6.4 C20 7.6 19.4 10 18.4 12 L13.7 21 C13 22.2 11 22.2 10.3 21 L5.6 12 C4.6 10 4 7.6 5.6 6.4 L10 4.6 Z',
    shade: 'M10 4.7 C11.2 5.5 12.8 5.5 14 4.7 M5.4 6.8 C9 9.2 15 9.2 18.6 6.8 M5.8 12.2 C9.6 14.2 14.4 14.2 18.2 12.2 M7.9 16.4 C10.4 17.7 13.6 17.7 16.1 16.4',
    light: 'M7 9.7 L7.6 11.3',
  },
  limpet: {
    body: 'M11.4 4.4 C13 3.6 14.4 4.6 15 6 L21.4 16 C22.4 17.8 21 19.4 19 19.8 C15 20.8 9 20.8 5 19.8 C3 19.4 1.6 17.8 2.6 16 L9.4 6 C9.9 5.2 10.6 4.7 11.4 4.4 Z',
    shade: 'M12 7 L12 20.4 M10.8 7.2 L7.4 20 M13.4 7.2 L16.8 20 M9.8 8 L3.8 18 M14.4 8 L20.2 18',
    light: 'M7.4 11.4 L9.8 7.8',
  },
  'sand-dollar': {
    body: 'M12 2.2 C17.8 2.2 21.8 6.4 21.8 12 C21.8 17.6 17.8 21.8 12 21.8 C6.2 21.8 2.2 17.6 2.2 12 C2.2 6.4 6.2 2.2 12 2.2 Z',
    shade: 'M12 11 C10.4 9 10.6 6.4 12 5 C13.4 6.4 13.6 9 12 11 Z M12.9 11.8 C14 9.6 16.4 8.6 18.4 9.2 C17.8 11.2 15.4 12.6 12.9 11.8 Z M12.6 12.9 C15 13.2 16.8 15 16.6 17.1 C14.6 17.2 12.6 15.4 12.6 12.9 Z M11.4 12.9 C11.4 15.4 9.4 17.2 7.4 17.1 C7.2 15 9 13.2 11.4 12.9 Z M11.1 11.8 C8.6 12.6 6.2 11.2 5.6 9.2 C7.6 8.6 10 9.6 11.1 11.8 Z',
    light: 'M4.8 9.4 C5.5 7.4 6.9 5.9 8.8 5.1',
  },
};

export function Shell({ shape, tone = 0, size = 32, rot = 0, className }: {
  shape: ShellShape; tone?: ShellSpot['tone']; size?: number; rot?: number; className?: string;
}) {
  const colour = TONES[tone];
  const art = ART[shape];
  const line = `color-mix(in srgb, var(--oh-${colour}) 72%, var(--oh-surface))`;
  return (
    <svg
      viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={className}
      style={{ transform: rot ? `rotate(${rot}deg)` : undefined, overflow: 'visible' }}
    >
      <ellipse cx="12.6" cy="22.4" rx="7.5" ry="1.5" fill="var(--oh-ink)" opacity="0.12" />
      <path
        d={art.body} strokeWidth="1.3" strokeLinejoin="round" stroke={line}
        fill={`color-mix(in srgb, var(--oh-${colour}) 16%, var(--oh-${colour}-soft))`}
      />
      <path d={art.shade} fill="none" stroke={line} strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" opacity="0.75" />
      <path d={art.light} fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

/** Where the next shell will lie: a dashed cockle. */
export function ShellOutline({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={className}>
      <path d={ART.cockle.body} fill="var(--oh-surface)" fillOpacity="0.45" stroke="var(--oh-ink-2)" strokeWidth="1.1" strokeDasharray="2.2 2.2" strokeLinecap="round" />
    </svg>
  );
}

export function Starfish({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={className}>
      <path
        d="M12 1.8 C13.6 1.8 14 6.8 15.3 8 C16.9 9 21.8 7.8 22.2 9.4 C22.6 10.9 18 13 17.3 14.6 C16.9 16.4 19.6 20.6 18.3 21.5 C17 22.4 13.8 18.7 12 18.7 C10.2 18.7 7 22.4 5.7 21.5 C4.4 20.6 7.1 16.4 6.7 14.6 C6 13 1.4 10.9 1.8 9.4 C2.2 7.8 7.1 9 8.7 8 C10 6.8 10.4 1.8 12 1.8 Z"
        fill="var(--oh-accent)" stroke="color-mix(in srgb, var(--oh-accent) 72%, var(--oh-ink))" strokeWidth="1.2" strokeLinejoin="round"
      />
      <g fill="var(--oh-accent-soft)">
        <circle cx="12" cy="6" r="0.9" /><circle cx="12" cy="9.6" r="1" /><circle cx="16.8" cy="11" r="0.9" />
        <circle cx="7.2" cy="11" r="0.9" /><circle cx="14.8" cy="16.6" r="0.9" /><circle cx="9.2" cy="16.6" r="0.9" />
      </g>
    </svg>
  );
}
