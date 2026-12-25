import type { ReactNode } from 'react';
import { OtterAvatar } from '@/kits/pet-otter-kit';
import { cx } from '@/core/ui';
import { crewIds } from '../logic/phase';
import type { VoyageDoc } from '../types';
import type { Named } from '../data/store';
import type { Passenger } from './Boat';

export const passengers = (v: VoyageDoc): Passenger[] => crewIds(v).map((id) => ({ id, role: v.crew[id]?.role ?? 'paddling' }));

/** Who is aboard: an avatar each, with a paddle or a snore. */
export function CrewChips({ voyage, named, className }: { voyage: VoyageDoc; named: (id: string) => Named; className?: string }): ReactNode {
  return (
    <ul className={cx('flex flex-wrap gap-2', className)} aria-label="Aboard">
      {passengers(voyage).map((c) => (
        <li key={c.id} className="flex items-center gap-2 rounded-pill bg-surface-2 py-1 pr-3.5 pl-1">
          <OtterAvatar memberId={c.id} size={40} badge={c.role === 'riding' ? '💤' : '🛶'} face={c.role === 'riding' ? 'sleepy' : 'happy'} />
          <span className="text-sm leading-tight">
            <span className="block font-bold text-ink">{named(c.id).name}</span>
            <span className="block text-ink-2">{c.role === 'riding' ? 'asleep in the bow' : 'paddling'}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** "Pip is out at the Tall Green", "Pip and Moss are out …". */
export function crewLine(v: VoyageDoc, named: (id: string) => Named, place: string): string {
  const up = passengers(v).filter((c) => c.role === 'paddling').map((c) => named(c.id).name);
  return up.length > 1 ? `${up.join(' and ')} are out at ${place}` : `${up[0] ?? 'An otter'} is out at ${place}`;
}
