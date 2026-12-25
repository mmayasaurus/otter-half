// The brass signal lamp, and the member's otter holding it.
import { useReducedMotion } from '@/core/fx';
import { DEFAULT_OTTER_LOOK, OtterAvatar } from '@/core/ui';
import type { OtterAvatarProps } from '@/core/ui';
import './signal.css';

export interface LampProps {
  size?: number;
  lit?: boolean;
  /** Bobs while the phone's own question is up. */
  bob?: boolean;
  /** One slow blink after four seconds (the offer chip). */
  wink?: boolean;
  className?: string;
}

export function SignalLamp({ size = 40, lit = false, bob = false, wink = false, className = '' }: LampProps) {
  const still = useReducedMotion();
  return (
    <svg
      className={`ps-lamp ${className}`} data-lit={lit} data-bob={bob} data-wink={wink} data-still={still}
      width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false" style={{ overflow: 'visible' }}
    >
      <g className="ps-lamp__glow">
        <circle cx="24" cy="22" r="25" fill="#ffc65c" opacity="0.16" />
        <circle cx="24" cy="22" r="18" fill="#ffd27a" opacity="0.34" />
      </g>
      <g className="ps-lamp__rays" fill="#ffd27a" opacity="0.85">
        <path d="M38 17.5 54 10v24L38 26.5z" opacity="0.55" />
        <path d="M10 17.5-6 10v24l16-7.5z" opacity="0.55" />
      </g>
      <path d="M17 9.5C17 4 31 4 31 9.5" fill="none" stroke="#7a5122" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M16.5 13.5 19 9h10l2.5 4.5z" fill="#c98b3a" stroke="#7a5122" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="13" y="13" width="22" height="19" rx="4.5" fill="#dba24b" stroke="#7a5122" strokeWidth="1.8" />
      <circle className="ps-lamp__glass" cx="24" cy="22.5" r="7" fill={lit ? '#fff0c2' : '#5d7886'} stroke="#7a5122" strokeWidth="1.8" />
      <path d="M19.6 20.6a5 5 0 0 1 3.2-2.7" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
      <path d="M17.5 32h13l2.6 7.2a1.6 1.6 0 0 1-1.5 2.1H16.4a1.6 1.6 0 0 1-1.5-2.1z" fill="#b57a2e" stroke="#7a5122" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M17 36.5h14" stroke="#e9bd72" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** A small corked bottle for the "no problem" state. */
export function CorkedBottle({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <g transform="rotate(24 24 24)">
        <rect x="20" y="3" width="8" height="7" rx="1.8" fill="#c79a63" stroke="#7a5122" strokeWidth="1.6" />
        <path d="M19 10h10v6c0 2 6 4 6 10v14a4 4 0 0 1-4 4H17a4 4 0 0 1-4-4V26c0-6 6-8 6-10z" fill="#a9d8d0" stroke="#2f6f6c" strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="18" y="25" width="12" height="14" rx="2" fill="#fff6df" stroke="#c9a873" strokeWidth="1.2" />
        <path d="M21 30h6M21 34h4" stroke="#b08e5c" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M17 26v8" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.75" />
      </g>
    </svg>
  );
}

export type SignalScene = 'idle' | 'asking' | 'on' | 'denied';

export function SignalOtter({ look, scene }: { look: OtterAvatarProps['look']; scene: SignalScene }) {
  const lit = scene === 'on';
  return (
    <div className="relative mx-auto flex h-32 w-52 items-end justify-center" aria-hidden="true">
      <div className="absolute inset-x-4 bottom-1 h-5 rounded-pill bg-tone-soft" />
      <OtterAvatar look={look ?? DEFAULT_OTTER_LOOK} size={116} mood={lit ? 'happy' : 'calm'} className="relative" />
      <div className="absolute bottom-1 right-3">
        <SignalLamp size={52} lit={lit} bob={scene === 'asking'} />
      </div>
      {scene === 'denied' && (
        <div className="absolute bottom-1 left-2">
          <CorkedBottle size={48} />
        </div>
      )}
    </div>
  );
}
