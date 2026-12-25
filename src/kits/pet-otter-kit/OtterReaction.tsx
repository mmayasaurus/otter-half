// One call as a tiny performance: a pose, a face, a drawn bubble, the sound, and a line for screen readers.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { playOtterCall } from './calls';
import { CALL_TEXT } from './content';
import { Otter } from './Otter';
import { ART } from './palette';
import { useOtterToDraw } from './profile';
import type { OtterCall, OtterFace, OtterPose, OtterReactionProps } from './types';

/** Pose, face, length and bubble glyph (24 x 24, centred on 0,0) for each call. */
export const REACTIONS: Record<OtterCall, { pose: OtterPose; face: OtterFace; seconds: number; glyph: ReactNode }> = {
  chirp: { pose: 'wave', face: 'happy', seconds: 1.2, glyph: <path d="M-5 5 Q-1 0 -5 -5 M0 8 Q7 0 0 -8" /> },
  chuckle: { pose: 'float', face: 'cheeky', seconds: 1.4, glyph: <path d="M-8 -6 V6 M-8 0 H-3 M-3 -6 V6 M2 6 L5 -5 L8.4 6 M3.2 2.4 H7.2" /> },
  coo: { pose: 'hug', face: 'tender', seconds: 1.6, glyph: <><path d="M0 8 C-12 0 -8 -8 -3 -7 Q0 -6 0 -3 Q0 -6 3 -7 C8 -8 12 0 0 8Z" fill={ART.shellPink} /><path d="M0 8 V-2 M0 8 L-5 -2 M0 8 L5 -2" strokeWidth={1.4} /></> },
  whistle: { pose: 'paws-up', face: 'curious', seconds: 1.5, glyph: <><path d="M-9 7 Q0 6 6 -5" /><circle cx={7} cy={-6} r={2.6} fill={ART.ink} /></> },
  twitter: { pose: 'cheer', face: 'delighted', seconds: 1.3, glyph: <path d="M0 -9 V-4.4 M8.6 -2.8 L4.2 -1.4 M5.3 7.3 L2.6 3.6 M-5.3 7.3 L-2.6 3.6 M-8.6 -2.8 L-4.2 -1.4" strokeWidth={3} /> },
  buzz: { pose: 'float', face: 'cheeky', seconds: 1.2, glyph: <path d="M-9 0 L-6 -5 L-2 5 L2 -5 L6 5 L9 0" /> },
  hum: { pose: 'breathe', face: 'calm', seconds: 1.8, glyph: <path d="M-9 0 Q-4.5 -6 0 0 T9 0" /> },
  squeak: { pose: 'cheer', face: 'curious', seconds: 1, glyph: <><path d="M0 -8 V2" strokeWidth={3.4} /><path d="M0 7.4 v0.2" strokeWidth={4} /><path d="M-6 -6 L-8.4 -8.4 M6 -6 L8.4 -8.4" /></> },
  purr: { pose: 'sleep-kelp', face: 'sleepy', seconds: 1.8, glyph: <path d="M0 0 Q3 -3 4 1 Q3.4 6 -1.6 5 Q-7.4 3 -5.4 -3.4 Q-2 -9 4.6 -7 Q9.6 -4.6 9 2" /> },
  hah: { pose: 'wave', face: 'cheeky', seconds: 1, glyph: <path d="M0 -9 L2.4 -3.4 L8.4 -4.6 L4.6 0 L8.4 4.6 L2.4 3.4 L0 9 L-2.4 3.4 L-8.4 4.6 L-4.6 0 L-8.4 -4.6 L-2.4 -3.4Z" fill={ART.lantern} /> },
};

/** Plays once, then calls `onDone`. Give it a new `key` to play again. */
export function OtterReaction({ memberId, call, onDone, size = 96, silent = false }: OtterReactionProps): ReactNode {
  const { profile } = useOtterToDraw(memberId);
  const reduced = useReducedMotion();
  const r = REACTIONS[call] ?? REACTIONS.chirp;
  const verb = (CALL_TEXT[call] ?? CALL_TEXT.chirp).verb;
  const name = profile?.name ?? 'The otter';
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);
  const [shown, setShown] = useState(true);
  const [said, setSaid] = useState('');
  useEffect(() => {
    setShown(true);
    if (!silent) playOtterCall(call, { memberId });
    const t = setTimeout(() => {
      setShown(false);
      done.current?.();
    }, r.seconds * 1000);
    return () => clearTimeout(t);
  }, [call, memberId, silent, r.seconds]);
  // The region is mounted empty and filled a moment later: that is what makes it announce.
  useEffect(() => {
    const t = setTimeout(() => setSaid(`${name} ${verb}`), 60);
    return () => clearTimeout(t);
  }, [name, verb]);
  return (
    <span className="relative inline-block" style={{ width: size, height: size }}>
      <Otter memberId={memberId} pose={r.pose} face={r.face} size={size} label={`${name} ${verb}`} />
      {shown && (
        <svg className={`ok-svg absolute${reduced ? '' : ' ok-pop'}`} style={{ right: -size * 0.04, top: -size * 0.02, ...(reduced ? {} : { animationDuration: `${r.seconds}s` }) }}
          width={size * 0.4} height={size * 0.4} viewBox="-18 -18 36 38" aria-hidden="true" focusable="false">
          <path d="M-15 -1 A15 14.4 0 1 1 -4 13.4 L-12 18 L-10 10.6 A15 14.4 0 0 1 -15 -1Z" fill={ART.cream} stroke={ART.ink} strokeWidth={2} strokeLinejoin="round" />
          <g transform="translate(0 -1)" fill="none" stroke={ART.ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">{r.glyph}</g>
        </svg>
      )}
      <span role="status" aria-live="polite" className="sr-only">{said}</span>
    </span>
  );
}
