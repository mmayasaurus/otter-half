// A reply under seal is a closed clam with its owner's otter on the lid. It opens when both replies do.
import type { ReactNode } from 'react';
import { OtterAvatar } from '@/kits/pet-otter-kit';
import type { MemberId } from '../types';
import './voyages.css';

export function Clam({ memberId, open, snap = false, size = 96, label }: {
  memberId: MemberId; open: boolean; snap?: boolean; size?: number; label: string;
}): ReactNode {
  return (
    <span className="pvy-clam relative inline-block" data-open={open} data-snap={snap} role="img" aria-label={label} style={{ width: size, height: size * 0.82 }}>
      <svg className="absolute inset-0 overflow-visible" width={size} height={size * 0.82} viewBox="0 0 100 82" aria-hidden="true" focusable="false">
        <ellipse cx="50" cy="77" rx="38" ry="4" fill="#0b2a33" opacity=".16" />
        <path d="M10 48C12 68 30 76 50 76S88 68 90 48Z" fill="#c7a08c" stroke="#6d4b3e" strokeWidth="2.600" strokeLinejoin="round" />
        <path d="M24 52q3 12 12 19M42 52q1 13 4 23M58 52q-1 13-4 23M76 52q-3 12-12 19" fill="none" stroke="#a87c69" strokeWidth="2.200" strokeLinecap="round" />
        <ellipse cx="50" cy="48" rx="38" ry="6" fill="#fbeee6" />
        {open && <circle cx="50" cy="46" r="6.500" fill="#f3ecfb" stroke="#bda9d6" strokeWidth="1.600" />}
        <g className="pvy-lid">
          <path d="M10 48C10 22 28 8 50 8S90 22 90 48Q50 56 10 48Z" fill="#e2bda8" stroke="#6d4b3e" strokeWidth="2.600" strokeLinejoin="round" />
          <path d="M22 46Q24 26 36 13M40 49Q41 28 46 10M60 49Q59 28 54 10M78 46Q76 26 64 13" fill="none" stroke="#c4967f" strokeWidth="2.200" strokeLinecap="round" />
        </g>
      </svg>
      {!open && <span className="absolute left-1/2 -translate-x-1/2" style={{ top: size * 0.2 }}><OtterAvatar memberId={memberId} size={32} face="cheeky" ring /></span>}
    </span>
  );
}
