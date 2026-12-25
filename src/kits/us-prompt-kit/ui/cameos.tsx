// Two small otter moments: "nothing here" (an empty clamshell) and "best not to look" (paws over the eyes).
import type { ReactElement } from 'react';
import { DEFAULT_OTTER_LOOK, OtterAvatar } from '@/core/ui';
import type { Member } from '@/core/sdk';

export function EmptyClamOtter({ member, size = 104 }: { member: Member | null; size?: number }): ReactElement {
  return (
    <span className="pk-cameo" style={{ width: size, height: size }} aria-hidden="true">
      <OtterAvatar look={member?.otter ?? DEFAULT_OTTER_LOOK} size={size} mood="worried" />
      <svg viewBox="0 0 120 120" className="pk-cameo__over">
        <path d="M39 95 Q41 73 60 72 Q79 73 81 95 Q60 87 39 95Z" fill="var(--oh-pearl-soft)" stroke="var(--oh-pearl)" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M50 77 L53 90 M60 74 V89 M70 77 L67 90" stroke="var(--oh-pearl)" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        <path d="M37 97 Q60 89 83 97 Q79 112 60 113 Q41 112 37 97Z" fill="var(--oh-pearl-soft)" stroke="var(--oh-pearl)" strokeWidth="2.4" strokeLinejoin="round" />
        <ellipse cx="60" cy="99.5" rx="16" ry="3.4" fill="var(--oh-surface)" />
      </svg>
    </span>
  );
}

export function PawsOverEyesOtter({ member, size = 76 }: { member: Member | null; size?: number }): ReactElement {
  const look = member?.otter ?? DEFAULT_OTTER_LOOK;
  return (
    <span className="pk-cameo" style={{ width: size, height: size }} aria-hidden="true">
      <OtterAvatar look={look} size={size} mood="calm" animated={false} />
      <svg viewBox="0 0 120 120" className="pk-cameo__over">
        <g fill={look.fur} stroke="var(--oh-ink)" strokeOpacity="0.45" strokeWidth="2">
          <path d="M22 88 Q22 60 38 49 Q52 44 55 56 Q55 68 42 73 Q38 82 38 94Z" />
          <path d="M98 88 Q98 60 82 49 Q68 44 65 56 Q65 68 78 73 Q82 82 82 94Z" />
        </g>
      </svg>
    </span>
  );
}
