import type { ReactNode } from 'react';

/** The game's own emoji in a soft tile. */
export function GameTile({ icon, size = 44 }: { icon: string; size?: number }) {
  return (
    <span
      aria-hidden="true" style={{ width: size, height: size, fontSize: size * 0.55 }}
      className="inline-flex flex-none items-center justify-center rounded-control bg-play-soft leading-none"
    >
      {icon}
    </span>
  );
}

/** One quiet sentence standing in for a section that has nothing yet. */
export function QuietNote({ children }: { children: ReactNode }) {
  return <p className="rounded-card border-2 border-dashed border-line px-4 py-4 text-sm text-ink-2">{children}</p>;
}
