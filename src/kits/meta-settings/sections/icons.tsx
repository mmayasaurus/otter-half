import type { ReactElement } from 'react';
import type { IconSpec } from '../types';

export function IconTile({ icon }: { icon: IconSpec }): ReactElement {
  return (
    <span aria-hidden="true" className="lk-tile grid size-10 flex-none place-items-center rounded-[1rem] bg-surface-2 text-xl leading-none">
      {icon}
    </span>
  );
}
