// Every picture of this kit, drawn in code with the app's own colour tokens. All of them are decorative: the
// words beside them carry the meaning.
import type { ReactNode, SVGProps } from 'react';
import type { DeliveryState, ReactionId } from '../types';

type ArtProps = { size?: number; className?: string };

function Svg({ size, box, children, ...rest }: { size: number; box: string; children: ReactNode } & SVGProps<SVGSVGElement>) {
  return (
    <svg width={size} height={size} viewBox={box} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...rest}>
      {children}
    </svg>
  );
}

const GLASS = 'M19 14h10v5.2c0 1.5.6 2.5 1.9 3.6 2.6 2.2 4.1 5 4.1 8.6V38a5 5 0 0 1-5 5H18a5 5 0 0 1-5-5v-6.600c0-3.600 1.500-6.400 4.100-8.600 1.300-1.100 1.900-2.100 1.900-3.600Z';

/** A bottle with a rolled note inside. `sealed` adds the wax; `corked={false}` leaves the neck open. */
export function BottleArt({ size = 40, className, sealed = false, corked = true }: ArtProps & { sealed?: boolean; corked?: boolean }) {
  return (
    <Svg size={size} box="0 0 48 48" className={className}>
      <path d={GLASS} className="fill-cove-soft stroke-cove" strokeWidth="2" />
      <path d="M13.200 32.500c3.200-1.700 5.400 1.500 9 .4 3.700-1.100 6.300-2.600 12.600-.9V38a4.800 4.800 0 0 1-4.800 4.800H18A4.800 4.800 0 0 1 13.200 38Z" className="fill-cove" opacity=".28" />
      <g transform="rotate(-14 24 33)">
        <rect x="19" y="26" width="10" height="13" rx="2" className="fill-surface stroke-shell" strokeWidth="1.500" />
        <path d="M21.500 30h5M21.500 33h5M21.500 36h3" className="stroke-shell" strokeWidth="1.300" />
      </g>
      <path d="M17.200 29.500c.5-1.700 1.500-3 2.700-4" className="stroke-surface" strokeWidth="2" opacity=".9" />
      <rect x="17.500" y="12" width="13" height="4" rx="2" className="fill-cove-soft stroke-cove" strokeWidth="2" />
      {corked && <path d="M20 5.500h8l-1 6.500h-6Z" className="fill-shell-soft stroke-shell" strokeWidth="2" />}
      {sealed && (
        <g>
          <path d="M24 28.500c2-.1 2.400 1.300 4 1.800 1.500.6 2.500 1.700 2 3.400-.5 1.500.3 2.600-.8 3.800-1.200 1.200-2.700.5-4.200 1.100-1.600.5-3 .4-4.100-.8-1-1.200-.5-2.500-1-4-.4-1.700.2-2.900 1.700-3.500 1-.5 1.200-1.700 2.400-1.800Z" className="fill-accent" />
          <path d="M24.500 36.300c-1.700-1-2.600-1.900-2.600-3 0-1.500 1.800-1.900 2.600-.6.8-1.300 2.600-.9 2.600.6 0 1.100-.9 2-2.600 3Z" className="fill-accent-ink" />
        </g>
      )}
    </Svg>
  );
}

/** The cork on its own, for the moment it pops. */
export function CorkArt({ size = 40, className }: ArtProps) {
  return (
    <Svg size={size} box="0 0 48 48" className={className}>
      <path d="M20 5.500h8l-1 6.500h-6Z" className="fill-shell-soft stroke-shell" strokeWidth="2" />
    </Svg>
  );
}

/** The rest of an otter lying on its back: tummy, folded paws, two feet and a tail. The head is the member's avatar. */
export function OtterAfloatArt({ fur, belly, className }: { fur: string; belly: string; className?: string }) {
  return (
    <svg viewBox="0 0 200 112" fill="none" className={className} aria-hidden="true" focusable="false">
      <path d="M166 74c10 0 18-2 25-10 3-3 7 0 5 4-5 11-16 17-30 17Z" style={{ fill: fur }} />
      <path d="M157 66c-1-9 0-17 5-19 6-2 9 4 8 12l-2 12ZM168 70c1-8 4-15 9-15 6 0 7 6 4 13l-5 9Z" style={{ fill: fur }} />
      <path d="M62 78c4-18 26-25 52-25 30 0 56 8 58 22 1 12-24 20-56 20-32 0-56-6-54-17Z" style={{ fill: fur }} />
      <path d="M76 74c5-10 21-15 40-15 21 0 38 5 39 13 0 8-17 13-39 13-23 0-43-4-40-11Z" style={{ fill: belly }} />
      <path d="M88 56c6-4 17-3 20 2 2 4-2 7-7 7-6 0-14-1-17-4-1-2 1-4 4-5ZM132 57c-6-4-16-3-19 1-2 4 1 7 6 7 6 0 14 0 17-3 1-2-1-4-4-5Z" style={{ fill: fur }} />
    </svg>
  );
}

/** A waterline to lie in, drawn in front. */
export function CalmWaterArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 112" fill="none" strokeLinecap="round" className={className} aria-hidden="true" focusable="false">
      <path d="M8 80c10-5 18-5 28 0s18 5 28 0 18-5 28 0 18 5 28 0 18-5 28 0 18 5 28 0c6-3 11-4 16-3-6 20-42 32-92 32S14 98 8 80Z" className="fill-cove-soft" />
      <path d="M8 80c10-5 18-5 28 0s18 5 28 0 18-5 28 0 18 5 28 0 18-5 28 0 18 5 28 0c6-3 11-4 16-3" className="stroke-cove" strokeWidth="2.500" />
      <path d="M48 93c7-3 13-3 20 0M94 97c7-3 13-3 20 0M138 92c6-3 12-3 18 0" className="stroke-cove" strokeWidth="2" opacity=".45" />
    </svg>
  );
}

const SMALL_BOTTLE = 'M8 5.500h4v2.200c0 .6.300 1 .800 1.500 1 .900 1.700 2 1.700 3.500v2.300a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2v-2.300c0-1.500.700-2.600 1.700-3.500.500-.500.800-.900.800-1.500Z';

/** One glyph per delivery state: adrift on a dotted wake, resting on a plank, or marked with a paw. */
export function StampArt({ state, size, className }: { state: DeliveryState; size: number; className?: string }) {
  return (
    <Svg size={size} box="0 0 20 20" className={className} stroke="currentColor" strokeWidth="1.500">
      {state === 'sending' && (
        <>
          <g transform="rotate(-16 10 10) translate(0 -1.500)"><path d={SMALL_BOTTLE} /><path d="M8.500 3.500h3" strokeWidth="2" /></g>
          <path d="M2 17.800h.01M6 18.600h.01M10 17.800h.01M14 18.600h.01M18 17.800h.01" strokeWidth="1.900" />
        </>
      )}
      {state === 'on-raft' && (
        <>
          <g transform="translate(0 -1.600)"><path d={SMALL_BOTTLE} fill="currentColor" fillOpacity=".18" /><path d="M8.500 3.500h3" strokeWidth="2" /></g>
          <path d="M2 17.800h16" strokeWidth="2.200" />
        </>
      )}
      {state === 'on-their-device' && (
        <>
          <path d={SMALL_BOTTLE} transform="translate(-3 .800)" fill="currentColor" fillOpacity=".18" />
          <path d="M5.500 4.300h3" strokeWidth="2" />
          <g fill="currentColor" stroke="none">
            <path d="M15.500 11.200c1.500 0 2.700 1.500 2.700 2.700 0 1-.8 1.300-1.500 1.300-.5 0-.7-.2-1.200-.2s-.7.200-1.200.200c-.7 0-1.500-.3-1.500-1.300 0-1.200 1.200-2.700 2.700-2.700Z" />
            <circle cx="12.900" cy="9.700" r="1" /><circle cx="14.700" cy="8.200" r="1.050" /><circle cx="16.700" cy="8.300" r="1.050" /><circle cx="18.300" cy="10" r="1" />
          </g>
        </>
      )}
    </Svg>
  );
}

const PAD = 'M0-1.200c2.300 0 4.200 2.300 4.200 4.200 0 1.500-1.200 2.100-2.400 2.100C1 5.100.8 4.700 0 4.700s-1 .4-1.800.4c-1.200 0-2.400-.6-2.400-2.100 0-1.900 1.900-4.200 4.200-4.200Z';

function Paw({ transform }: { transform: string }) {
  return (
    <g transform={transform} fill="currentColor" stroke="none">
      <path d={PAD} />
      <circle cx="-4.200" cy="-3" r="1.450" /><circle cx="-1.500" cy="-5" r="1.550" /><circle cx="1.700" cy="-5" r="1.550" /><circle cx="4.300" cy="-3" r="1.450" />
    </g>
  );
}

const REACTION_TINT: Record<ReactionId, string> = {
  heart: 'text-together', laugh: 'text-shell', wow: 'text-pearl', proud: 'text-good', hug: 'text-play',
};

/** Heart, laughing otter, starburst, raised paw, a heart in two arms. They have to read at 18 px. */
export function ReactionArt({ id, size = 24, className }: ArtProps & { id: ReactionId }) {
  return (
    <Svg size={size} box="0 0 24 24" className={`${REACTION_TINT[id]} ${className ?? ''}`} stroke="currentColor" strokeWidth="1.700">
      {id === 'heart' && (
        <path d="M12 20c-5-3.300-8.300-6.300-8.300-10.200C3.700 6.700 6 5 8.200 5c1.700 0 3 .9 3.800 2.400C12.800 5.900 14.100 5 15.800 5c2.200 0 4.500 1.700 4.500 4.800C20.300 13.700 17 16.700 12 20Z" fill="currentColor" />
      )}
      {id === 'laugh' && (
        <>
          <circle cx="5.700" cy="6.500" r="2.300" fill="currentColor" fillOpacity=".35" /><circle cx="18.300" cy="6.500" r="2.300" fill="currentColor" fillOpacity=".35" />
          <circle cx="12" cy="12.500" r="8.300" className="fill-shell-soft" />
          <path d="M7.200 11.300c.7-1.100 1.900-1.100 2.600 0M14.200 11.300c.7-1.100 1.900-1.100 2.600 0" />
          <path d="M8.300 14.200h7.400c0 2.600-1.600 4-3.700 4s-3.700-1.400-3.700-4Z" fill="currentColor" />
          <ellipse cx="12" cy="12.500" rx="1.300" ry=".9" fill="currentColor" stroke="none" />
        </>
      )}
      {id === 'wow' && (
        <>
          <path d="m12 4.500 1.900 4.700 5 .4-3.800 3.300 1.200 4.900L12 15.200l-4.300 2.600 1.200-4.900-3.800-3.300 5-.4Z" fill="currentColor" />
          <path d="M12 1.500v.6M21 6.500l-.6.300M3 6.500l.6.300M19.500 20l-.5-.4M4.500 20l.5-.4" strokeWidth="2" />
        </>
      )}
      {id === 'proud' && (
        <>
          <Paw transform="translate(12 14.200) scale(1.600)" />
          <path d="M4.700 4.900 3.500 3.700M19.300 4.900l1.200-1.200M12 3V1.500" strokeWidth="1.900" />
        </>
      )}
      {id === 'hug' && (
        <>
          <path d="M12 14.300c-3.300-2.200-5.200-4-5.200-6.400C6.800 6 8.200 4.900 9.600 4.900c1 0 1.900.6 2.400 1.500.5-.9 1.400-1.500 2.400-1.500 1.400 0 2.800 1.100 2.800 3 0 2.400-1.900 4.200-5.200 6.400Z" fill="currentColor" stroke="none" />
          <path d="M3.500 10.500c0 4.900 2.700 8.300 6.700 9.200M20.500 10.500c0 4.900-2.700 8.300-6.700 9.200" strokeWidth="3.600" />
        </>
      )}
    </Svg>
  );
}

export function PaperBoatArt({ size = 24, className }: ArtProps) {
  return (
    <Svg size={size} box="0 0 32 32" className={className}>
      <path d="M16 6 8 18h16Z" className="fill-surface stroke-cove" strokeWidth="1.800" />
      <path d="M16 6v12" className="stroke-cove" strokeWidth="1.400" />
      <path d="M3.500 17.500 9 25h14l5.500-7.500L16 20Z" className="fill-shell-soft stroke-cove" strokeWidth="1.800" />
      <path d="M3 28.500c2.200-1.300 4.400-1.300 6.500 0s4.300 1.300 6.500 0 4.300-1.300 6.500 0 4.300 1.300 6.500 0" className="stroke-cove" strokeWidth="1.500" opacity=".5" />
    </Svg>
  );
}

/** A moon over one long wave: quiet tide. */
export function QuietArt({ size = 24, className }: ArtProps) {
  return (
    <Svg size={size} box="0 0 24 24" className={className} stroke="currentColor" strokeWidth="1.900">
      <path d="M14.800 3.300a6.200 6.200 0 1 0 5 8.800 5.300 5.300 0 0 1-5-8.800Z" fill="currentColor" fillOpacity=".25" />
      <path d="M2.500 19.500c1.900-1.700 3.800-1.700 5.700 0s3.800 1.700 5.700 0 3.800-1.700 5.700 0c.6.500 1.200.8 1.900 1" />
    </Svg>
  );
}

/** The wake itself: a wavy trail that repeats down the left margin, linking the rows. */
export function WakeTrail({ className }: { className?: string }) {
  return (
    <svg className={className} width="12" height="100%" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="oh-wake-trail" width="12" height="28" patternUnits="userSpaceOnUse">
          <path d="M6 0c4.500 4.700 4.500 9.300 0 14s-4.500 9.300 0 14" fill="none" className="stroke-cove" strokeWidth="1.700" />
        </pattern>
      </defs>
      <rect width="12" height="100%" fill="url(#oh-wake-trail)" opacity=".45" />
    </svg>
  );
}

/** Rings on still water, for an empty Wake. */
export function StillWaterArt({ size = 96, className }: ArtProps) {
  return (
    <Svg size={size} box="0 0 96 96" className={className}>
      <ellipse cx="48" cy="56" rx="42" ry="17" className="stroke-cove" strokeWidth="2" opacity=".25" />
      <ellipse cx="48" cy="56" rx="29" ry="11.500" className="stroke-cove" strokeWidth="2" opacity=".5" />
      <ellipse cx="48" cy="56" rx="16" ry="6" className="fill-cove-soft stroke-cove" strokeWidth="2" />
      <path d="M48 22c4.500 6 7 9.700 7 13.300a7 7 0 0 1-14 0C41 31.700 43.500 28 48 22Z" className="fill-cove-soft stroke-cove" strokeWidth="2" />
      <path d="M45 36.500c.3 1.400 1.200 2.400 2.600 2.800" className="stroke-surface" strokeWidth="2" />
    </Svg>
  );
}
