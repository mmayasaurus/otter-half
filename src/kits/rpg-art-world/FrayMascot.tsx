import type { JSX } from 'react';
import { describeFray } from './describe';
import { own } from './ids';
import { AMBER, INK, ROPE, ROPE_SHADE } from './palette';
import { Art, Parts, Rim, safeSize, useLive, vars } from './rig';
import type { Part } from './rig';
import type { FrayMascotProps, FrayMood } from './types';

interface Pose { body: readonly Part[]; band?: string; tuft: string; tuftAt: readonly [number, number]; arms?: string; eyes: string; ink?: string; loop?: string }

const TUFT = 'M0 1C-1 -4 -6 -5 -8 -9M0 1C0 -4 0 -7 1 -11M0 1C2 -4 6 -4 9 -8';
const FAN = 'M0 1C-3 -3 -9 -3 -13 -6M0 1C-1 -5 -4 -8 -6 -12M0 1C1 -5 4 -8 6 -12M0 1C3 -3 9 -3 13 -6';
const dots = (x1: number, x2: number, y: number, r = 2.2): string => [x1, x2].map((x) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`).join('');
const twist = (d: string): Part => ({ d, k: 'shade', w: 1.8 });
const rope = (d: string, w = 13): Part => ({ d, k: 'body', w, o: true });

const POSES: Record<FrayMood, Pose> = {
  bouncy: {
    body: [rope('M35 53C27 50 28 44 31 39C34 34 34 30 31 25'), twist('M29 53L36 47M27 31L36 27M30 23L36 21')],
    band: 'M25.500 41.500L36 45', tuft: TUFT, tuftAt: [31, 19],
    arms: 'M27 37C22 34 19 31 17 25M37 36C42 34 45 31 47 25', eyes: dots(29, 36.5, 33), loop: 'rw-hop',
  },
  holding: {
    body: [rope('M36 53C28 51 28 45 30 40C32 35 32 30 29 25'), twist('M30 54L36 48M25 30L34 27M27 23L33 21')],
    band: 'M24.500 41L35 44.500', tuft: TUFT, tuftAt: [28, 19],
    arms: 'M31 47C36 51 42 49 47.500 45M36 40C42 41 48 42 53.500 44', eyes: dots(28.5, 35.5, 33), ink: 'M25.500 28L30.500 29.500M34 29.500L39 28', loop: 'rw-strain',
  },
  tangled: {
    body: [
      rope('M47 54C41 49 24 46 20 37C17 27 24 21 33 21C42 21 49 27 46 37C42 46 26 49 18 54', 10),
      { d: 'M43 42C39 46 32 48.300 26 50.300', k: 'body', w: 10, o: true, b: true },
      twist('M17 35L23 32M49 34L43 31M43 54L46 49'),
    ],
    band: 'M20 48.500L24.500 55.500', tuft: TUFT, tuftAt: [33, 15],
    arms: 'M18 37C12 35 8 30 7 23', eyes: dots(30.5, 38, 22, 2), ink: 'M27.500 17.700L31.500 17M36.500 17L40.500 18', loop: 'rw-wriggle',
  },
  proud: {
    body: [rope('M31 53C27 48 38 45 37 38C36 33 33 32 33 25', 14), twist('M26 51L34 47M30 27L38 24')],
    band: 'M29 43.500L41.500 45.500', tuft: FAN, tuftAt: [33, 18],
    arms: 'M29 41C22 41 21 47 27 49M42 40C48 40 48 47 42 49', eyes: 'M29 34.500Q31.500 31 34 34.500M36.800 34.500Q39.300 31 41.800 34.500',
  },
  asleep: {
    body: [
      { d: 'M14 48a19 7.500 0 1 0 38 0a19 7.500 0 1 0 -38 0Z', k: 'shade', o: true },
      rope('M52 52C58 52 60 48 59 43', 5),
      rope('M14 48C14 57 52 57 52 48C52 40 14 40 14 48Z', 9),
      rope('M21 42C21 48 46 48 46 42C46 36 21 36 21 42Z', 8),
      twist('M46 55L45 49M17 46L21 50M39 47.500L38 42M27 38.500L29 35'),
    ],
    band: 'M39 57.500L38.500 50', tuft: 'M0 1C-2 -3 -4 -4 -5 -7M0 1C0 -3 0 -5 1 -8M0 1C2 -2 4 -3 6 -5', tuftAt: [59, 42],
    eyes: 'M22 52.500Q24.500 55.500 27 52.500M30 53.500Q32.500 56.500 35 53.500', loop: 'rw-sleep',
  },
};

const LINE: readonly Part[] = [{ d: 'M36 45L70 34', k: 'body', w: 3, o: true }];

/** Fray's shapes alone, for nesting inside a portrait frame. */
export function FrayShapes({ mood, side = 'right' }: { mood: FrayMood; side?: 'left' | 'right' }): JSX.Element {
  const pose = own(POSES, mood) ?? POSES.bouncy;
  const holding = mood === 'holding';
  const arms: readonly Part[] = pose.arms ? [{ d: pose.arms, k: 'body', w: holding ? 3.4 : 4, o: true }] : [];
  const tuft: readonly Part[] = [{ d: pose.tuft, k: 'body', w: 3, o: true }];
  const closed = mood === 'proud' || mood === 'asleep';
  return (
    <g transform={holding && side === 'left' ? 'translate(64 0) scale(-1 1)' : undefined}>
      {holding && <Rim parts={LINE} w={4} />}
      {holding && <Parts parts={LINE} />}
      <g transform={holding ? 'rotate(-14 34 56)' : undefined}>
        <g className={pose.loop && `rw-ground ${pose.loop}`}>
          <Rim parts={[...pose.body, ...arms]} w={4} />
          <g transform={`translate(${pose.tuftAt[0]} ${pose.tuftAt[1]})`}>
            <g className={mood === 'bouncy' ? 'rw-foot rw-spring' : mood === 'asleep' ? 'rw-foot rw-strand' : undefined}>
              <Rim parts={tuft} w={4} />
              <Parts parts={tuft} />
            </g>
          </g>
          {!holding && <Parts parts={arms} />}
          <Parts parts={pose.body} />
          {pose.band && <path d={pose.band} stroke={INK} strokeWidth="6.500" />}
          {pose.band && <path d={pose.band} stroke={AMBER} strokeWidth="4" />}
          {holding && <Parts parts={arms} />}
          <path className={closed ? undefined : 'rw-blink'} d={pose.eyes} fill={closed ? 'none' : INK} stroke={closed ? INK : undefined} strokeWidth="1.800" strokeLinecap="round" />
          {pose.ink && <path d={pose.ink} stroke={INK} strokeWidth="1.800" strokeLinecap="round" />}
        </g>
      </g>
      {mood === 'proud' && <path className="rw-self rw-twinkle" d="M53 16L54.500 20.500L59 22L54.500 23.500L53 28L51.500 23.500L47 22L51.500 20.500Z" fill={AMBER} />}
    </g>
  );
}
export const FRAY_VARS = vars({ '--rw-body': ROPE, '--rw-shade': ROPE_SHADE });

export function FrayMascot(p: FrayMascotProps): JSX.Element {
  const size = safeSize(p.size, 64);
  const mood = own(POSES, p.mood) ? p.mood : 'bouncy';
  return (
    <Art p={p} label={describeFray(mood)} box={[64, 64]} size={[size, size]} live={useLive(p.still)} style={FRAY_VARS}>
      <ellipse cx="33" cy="59" rx={mood === 'asleep' ? 24 : 13} ry="2.200" fill={INK} opacity="0.18" />
      <FrayShapes mood={mood} side={p.side} />
    </Art>
  );
}
