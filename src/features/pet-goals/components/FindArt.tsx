// What the otter brings up: one small drawing per area, and a plain clam for goals without one.
import type { ReactNode } from 'react';
import type { FindId } from '../content/areas';

const LINE = { stroke: '#5a4632', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const ART: Record<FindId, ReactNode> = {
  urchin: (
    <g {...LINE}>
      <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4M5.2 5.2l3 3M15.8 15.8l3 3M18.8 5.2l-3 3M8.2 15.8l-3 3" />
      <circle cx="12" cy="12" r="6" fill="#9b7bc4" />
      <path d="M9.6 10.4h.01M12 9.2h.01M14.4 10.4h.01M10.6 13.4h.01M13.4 13.4h.01" strokeWidth="1.8" />
    </g>
  ),
  pebble: (
    <g {...LINE}>
      <path d="M4 14.5c0-4.6 3.6-8 8.4-8 4.6 0 7.6 2.8 7.6 6.6 0 3.4-3 5.4-8 5.4-5 0-8-1.2-8-4z" fill="#b9c0c4" />
      <path d="M8 11.4c1-1.5 2.6-2.3 4.4-2.3" fill="none" stroke="#f4f6f6" />
    </g>
  ),
  'sea-glass': (
    <g {...LINE}>
      <path d="M6.5 6.2 14 4.2c1.2-.3 2 .1 2.5 1.2l3.2 7c.5 1 .2 1.9-.7 2.6l-6 4.4c-1 .7-2 .6-2.8-.3L4.7 13c-.6-.7-.7-1.5-.3-2.4z" fill="#8fd0c0" />
      <path d="m8.2 9.8 5.2-1.5M8 12.4l2.4 2.9" fill="none" stroke="#e8fbf5" />
    </g>
  ),
  snail: (
    <g {...LINE}>
      <circle cx="12" cy="11.5" r="7.3" fill="#e0a56e" />
      <path d="M12 11.5c0-1.2 1.9-1.2 1.9.4 0 2.3-4 2.5-4.2-.4-.1-3.7 6-4.5 6.7 0 .6 4.3-4.2 5.9-6.9 4.3" fill="none" />
      <path d="M5.5 15.2 4 20h9.5" fill="none" />
    </g>
  ),
  'twin-clam': (
    <g {...LINE}>
      <path d="M9.2 19 3.3 13c-1.2-3.5 1.3-7.2 5.2-7.2 2.6 0 4 1.5 4 3.9z" fill="#f0c5b4" />
      <path d="m14.8 19 5.9-6c1.2-3.5-1.3-7.2-5.2-7.2-2.6 0-4 1.5-4 3.9z" fill="#f7ddd0" />
      <path d="M9 17.2 6.3 9.6M15 17.2l2.7-7.6" fill="none" />
    </g>
  ),
  'kelp-bulb': (
    <g {...LINE}>
      <path d="M12 21v-5" fill="none" />
      <path d="M12 16c-3.2 0-4.8-2-4.8-4.7C7.2 8.4 9.2 6 12 6s4.8 2.4 4.8 5.3C16.8 14 15.2 16 12 16z" fill="#c2b24c" />
      <path d="M12 6c.2-2 2.4-3.4 6-2.6-1 2.4-3.4 3.4-6 2.6zM12 6C11.5 4.5 9.8 3.4 7 4c.8 1.9 2.8 2.6 5 2z" fill="#6f9a55" />
    </g>
  ),
  limpet: (
    <g {...LINE}>
      <path d="M3 18.2 10.5 6c.8-1.2 2.2-1.2 3 0L21 18.2c-5.5 2-12.5 2-18 0z" fill="#d8c08c" />
      <path d="M12 6.5V19M9.7 8 7 18.5M14.3 8 17 18.5" fill="none" />
    </g>
  ),
  feather: (
    <g {...LINE}>
      <path d="M19.5 3.5c-7 .3-12 4.2-12.6 11.7l-.2 2c7.8.2 12.6-5 12.8-13.7z" fill="#a9cbe0" />
      <path d="M4 20.5 15 8M10 13.6l-.4-4M12.6 10.7l4.2.3" fill="none" />
    </g>
  ),
  clam: (
    <g {...LINE}>
      <path d="M10 19.5 3.6 13C2.5 8.2 6.4 4.5 12 4.5s9.5 3.7 8.4 8.5L14 19.5z" fill="#f3d9a6" />
      <path d="M12 18V6M10.2 17.5 7 8M13.8 17.5 17 8" fill="none" />
    </g>
  ),
};

export function FindArt({ find, size = 20, className }: { find: FindId; size?: number; className?: string }): ReactNode {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">{ART[find]}</svg>;
}
