// The quiet pool: a strip of water across the whole screen, with somebody floating in it.
import type { ReactNode } from 'react';
import { WaterLine } from './WaterLine';

export function Pool({ children, flat }: { children: ReactNode; flat?: boolean }) {
  return (
    <div className="relative -mx-4 overflow-hidden pt-1">
      <div className="relative z-1 flex justify-center">{children}</div>
      <WaterLine className="-mt-[52px]" height={56} flat={flat} />
    </div>
  );
}
