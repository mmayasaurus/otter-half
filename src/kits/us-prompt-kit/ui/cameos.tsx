// Two small otter moments: "nothing here" (an empty clamshell) and "best not to look" (paws over the eyes).
import type { ReactElement } from 'react';
import { DEFAULT_OTTER_LOOK, OtterAvatar } from '@/core/ui';
import type { Member } from '@/core/sdk';

export function EmptyClamOtter({ member, size = 104 }: { member: Member | null; size?: number }): ReactElement {
  return (
    <span className="pk-cameo" style={{ width: size, height: size }} aria-hidden="true">
      <OtterAvatar look={member?.otter ?? DEFAULT_OTTER_LOOK} size={size} mood="worried" />
      <svg viewBox="0 0 120 120" className="pk-cameo__over">
        <g transform="translate(60 119) scale(.74) translate(-60 -114)">
        <path d="M39 95 Q41 73 60 72 Q79 73 81 95 Q60 87 39 95Z" fill="var(--oh-pearl-soft)" stroke="var(--oh-pearl)" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M50 77 L53 90 M60 74 V89 M70 77 L67 90" stroke="var(--oh-pearl)" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        <path d="M37 97 Q60 89 83 97 Q79 112 60 113 Q41 112 37 97Z" fill="var(--oh-pearl-soft)" stroke="var(--oh-pearl)" strokeWidth="2.4" strokeLinejoin="round" />
        <ellipse cx="60" cy="99.5" rx="16" ry="3.4" fill="var(--oh-surface)" />
        </g>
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
        <g style={{ fill: `color-mix(in oklab, ${look.fur} 72%, white)` }} stroke="black" strokeOpacity="0.55" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 96 Q15 66 27 52 Q38 42 52 48 Q59 54 53 63 Q44 70 40 76 Q38 86 39 98Z" />
          <path d="M100 96 Q105 66 93 52 Q82 42 68 48 Q61 54 67 63 Q76 70 80 76 Q82 86 81 98Z" />
          <path d="M44 49 L42 57 M51 51 L48 58 M76 49 L78 57 M69 51 L72 58" fill="none" />
        </g>
      </svg>
    </span>
  );
}
