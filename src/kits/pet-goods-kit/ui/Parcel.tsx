// A wrapped parcel on its own: pocket, wrapping and unwrapping all show this one.
import { useId } from 'react';
import type { ReactNode } from 'react';
import { ParcelArt } from '../art/special';
import type { ItemId } from '../types';
import './ui.css';

export function Parcel({ wrap, size, open = false, className }: { wrap: ItemId; size: number; open?: boolean; className?: string }): ReactNode {
  const uid = `gp${useId().replace(/[^A-Za-z0-9]/g, '')}`;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} overflow="visible" aria-hidden="true" focusable="false" className={`block shrink-0 ${className ?? ''}`}>
      <ParcelArt wrapId={wrap} uid={uid} open={open} />
    </svg>
  );
}
