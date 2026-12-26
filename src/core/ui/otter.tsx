// OtterAvatar: the original Otter Half otter, head and shoulders, drawn in code. Driven by OtterLook from the
// SDK; cosmetic ids it does not know are ignored. Shapes are flat with one soft shade, so it stays crisp from
// 24 px to 240 px — small sizes drop whiskers, paws and held items instead of turning to mush.
import type { ReactNode } from 'react';
import type { OtterLook } from '@/core/sdk';
import { cx } from './internal';

export type OtterMood = 'calm' | 'happy' | 'excited' | 'sleepy' | 'love' | 'worried';
export type OtterEyes = NonNullable<OtterLook['eyes']>;

/** A type alias, not an interface, so a palette can be passed straight in as a `look`. */
export type OtterFur = {
  id: string;
  name: string;
  fur: string;
  belly: string;
};

/** Fur palettes onboarding can offer. `fur` and `belly` go straight into an OtterLook. */
export const OTTER_FURS: readonly OtterFur[] = [
  { id: 'river', name: 'River brown', fur: '#8a5a3c', belly: '#f1dcb9' },
  { id: 'chestnut', name: 'Chestnut', fur: '#a9653a', belly: '#f7e0bb' },
  { id: 'honey', name: 'Honey', fur: '#c88c42', belly: '#fcebc8' },
  { id: 'cocoa', name: 'Cocoa', fur: '#5e4034', belly: '#e3c7a4' },
  { id: 'driftwood', name: 'Driftwood', fur: '#8d7c6c', belly: '#f0e4d1' },
  { id: 'storm', name: 'Storm grey', fur: '#5f707b', belly: '#e4e9e6' },
  { id: 'snow', name: 'Snowdrift', fur: '#d8ccbb', belly: '#fff8ec' },
  { id: 'ink', name: 'Night ink', fur: '#3c3542', belly: '#d2c6d1' },
  { id: 'lagoon', name: 'Lagoon', fur: '#3f8f8a', belly: '#def2e6' },
  { id: 'coral', name: 'Coral reef', fur: '#d8765e', belly: '#ffe7da' },
  { id: 'plum', name: 'Plum', fur: '#7c5a9c', belly: '#f0e1f5' },
  { id: 'moss', name: 'Mossy', fur: '#6f8a4a', belly: '#eff3d3' },
];

export const OTTER_EYES: readonly { id: OtterEyes; name: string }[] = [
  { id: 'round', name: 'Round' },
  { id: 'sleepy', name: 'Sleepy' },
  { id: 'sparkle', name: 'Sparkly' },
  { id: 'wink', name: 'Winking' },
];

export const OTTER_MOODS: readonly OtterMood[] = ['calm', 'happy', 'excited', 'sleepy', 'love', 'worried'];

export interface OtterCosmetic {
  id: string;
  name: string;
}

/** Built-in cosmetics, by OtterLook slot. Any other id in a look is ignored. */
export const OTTER_COSMETICS: {
  readonly hat: readonly OtterCosmetic[];
  readonly accessory: readonly OtterCosmetic[];
  readonly held: readonly OtterCosmetic[];
  readonly pattern: readonly OtterCosmetic[];
} = {
  hat: [
    { id: 'beanie', name: 'Knit beanie' },
    { id: 'straw', name: 'Straw sun hat' },
    { id: 'captain', name: "Captain's cap" },
    { id: 'shell-crown', name: 'Shell crown' },
    { id: 'party', name: 'Party hat' },
    { id: 'flower', name: 'Flower tucked by the ear' },
    { id: 'kelp', name: 'Kelp sprout' },
  ],
  accessory: [
    { id: 'scarf', name: 'Striped scarf' },
    { id: 'glasses', name: 'Round glasses' },
    { id: 'shades', name: 'Sunglasses' },
    { id: 'bowtie', name: 'Bow tie' },
    { id: 'pearls', name: 'Pearl necklace' },
    { id: 'bandana', name: 'Bandana' },
  ],
  held: [
    { id: 'shell', name: 'Scallop shell' },
    { id: 'heart', name: 'Heart' },
    { id: 'starfish', name: 'Starfish' },
    { id: 'pebble', name: 'Favourite pebble' },
    { id: 'daisy', name: 'Daisy' },
    { id: 'mug', name: 'Mug of cocoa' },
  ],
  pattern: [
    { id: 'freckles', name: 'Freckles' },
    { id: 'blaze', name: 'Forehead blaze' },
    { id: 'mask', name: 'Eye patches' },
    { id: 'tuft', name: 'Head tuft' },
    { id: 'rosy', name: 'Rosy cheeks' },
  ],
};

export interface MemberColor {
  id: string;
  name: string;
  color: string;
}

/** Ring colours a partner can pick for themselves; each reads clearly on both themes. */
export const MEMBER_COLORS: readonly MemberColor[] = [
  { id: 'coral', name: 'Coral', color: '#e8674f' },
  { id: 'teal', name: 'Kelp teal', color: '#1e9e94' },
  { id: 'gold', name: 'Shell gold', color: '#d99a1c' },
  { id: 'lilac', name: 'Pearl lilac', color: '#9b7be0' },
  { id: 'rose', name: 'Sea rose', color: '#e0588c' },
  { id: 'sky', name: 'Shallow blue', color: '#3d9bd6' },
  { id: 'moss', name: 'Moss', color: '#7ba43a' },
  { id: 'tangerine', name: 'Tangerine', color: '#ee8830' },
];

export const DEFAULT_OTTER_LOOK: OtterLook = { fur: OTTER_FURS[0].fur, belly: OTTER_FURS[0].belly, eyes: 'round' };

/** A stable, pleasant look made from any string (an id, a name …) — for AI opponents, previews and tests. */
export function otterLookFrom(seed: string): OtterLook {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const next = (): number => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return (h >>> 0) / 4294967296;
  };
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(next() * list.length)];
  const maybe = (list: readonly OtterCosmetic[], chance: number): string | undefined =>
    next() < chance ? pick(list).id : undefined;
  const fur = pick(OTTER_FURS);
  const look: OtterLook = { fur: fur.fur, belly: fur.belly, eyes: pick(OTTER_EYES).id };
  const hat = maybe(OTTER_COSMETICS.hat, 0.55);
  const accessory = maybe(OTTER_COSMETICS.accessory, 0.4);
  const pattern = maybe(OTTER_COSMETICS.pattern, 0.4);
  if (hat) look.hat = hat;
  if (accessory) look.accessory = accessory;
  if (pattern) look.pattern = pattern;
  return look;
}

/* ---------------------------------------------------------------------------------------------------------
   Colour helpers
   --------------------------------------------------------------------------------------------------------- */

function parseHex(hex: unknown): [number, number, number] | null {
  if (typeof hex !== 'string') return null;
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1];
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(rgb: readonly number[]): string {
  return `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
}

function mix(a: readonly number[], b: readonly number[], t: number): number[] {
  return a.map((v, i) => v + (b[i] - v) * t);
}

const INK: readonly number[] = [43, 27, 20];
const WHITE: readonly number[] = [255, 252, 244];

/** After the slot in an id: 'hat-beret', 'hat:beret', 'hat_beret'. Spelled this way because Tailwind reads a bracketed set as a class. */
const SLOT_MARK = '(?:-|:|_)';

function cosmeticId(value: unknown, slot: string): string | null {
  if (typeof value !== 'string') return null;
  const id = value.trim().toLowerCase().replace(new RegExp(`^${slot}${SLOT_MARK}`), '');
  return id || null;
}

/* ---------------------------------------------------------------------------------------------------------
   Parts. Coordinates are in a 120 × 120 box; the head group sits 4 units lower to leave room for hats.
   --------------------------------------------------------------------------------------------------------- */

const FEATURE = '#2b1b14';

function Eye({ x, kind, big }: { x: number; kind: 'open' | 'sparkle' | 'half'; big: boolean }): ReactNode {
  const r = big ? 6.2 : kind === 'sparkle' ? 5.9 : 4.9;
  if (kind === 'half') {
    return (
      <g>
        <path d={`M${x - r} 50.5 a${r} ${r} 0 0 0 ${r * 2} 0 z`} fill={FEATURE} />
        {/* the lid droops outwards: drowsy, not cross */}
        <path d={`M${x - r - 1} ${x < 60 ? 51.8 : 49.6} Q${x} 48.4 ${x + r + 1} ${x < 60 ? 49.6 : 51.8}`} fill="none" stroke={FEATURE} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx={x - 1.6} cy={51.2} r={1.2} fill="#fff" opacity="0.9" />
      </g>
    );
  }
  return (
    <g>
      <circle cx={x} cy={50.5} r={r} fill={FEATURE} />
      <circle cx={x - r * 0.32} cy={50.5 - r * 0.36} r={r * 0.33} fill="#fff" />
      {kind === 'sparkle' && <circle cx={x + r * 0.36} cy={50.5 + r * 0.34} r={r * 0.17} fill="#fff" opacity="0.9" />}
    </g>
  );
}

function Arc({ x, up }: { x: number; up: boolean }): ReactNode {
  const d = up ? `M${x - 5.6} 53 Q${x} 45 ${x + 5.6} 53` : `M${x - 5.6} 49.5 Q${x} 55.5 ${x + 5.6} 49.5`;
  return <path d={d} fill="none" stroke={FEATURE} strokeWidth="2.8" strokeLinecap="round" />;
}

function HeartShape({ x, y, s, fill }: { x: number; y: number; s: number; fill: string }): ReactNode {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 3.4 C-1.2 -1.6 -8 -1.2 -8 4 C-8 9 -2.6 12.4 0 15 C2.6 12.4 8 9 8 4 C8 -1.2 1.2 -1.6 0 3.4 Z"
      fill={fill}
    />
  );
}

function Scallop({ x, y, s, fill, rib }: { x: number; y: number; s: number; fill: string; rib: string }): ReactNode {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 10 L-3.4 8.6 C-10.5 5.5 -12 -3 -7.5 -7 C-5 -10.6 5 -10.6 7.5 -7 C12 -3 10.5 5.5 3.4 8.6 Z" fill={fill} />
      <path d="M0 9 V-8.6 M-1.6 9 L-6.6 -5.6 M1.6 9 L6.6 -5.6" stroke={rib} strokeWidth="1.3" strokeLinecap="round" fill="none" />
    </g>
  );
}

function hatArt(id: string): { art: ReactNode; earsOnTop: boolean } | null {
  switch (id) {
    case 'beanie':
      return {
        earsOnTop: true,
        art: (
          <g>
            <circle cx="60" cy="3.5" r="7" fill="#fff3dc" stroke="#ead9b8" strokeWidth="1.4" />
            <path d="M29 30 C28 11 43 4 60 4 C77 4 92 11 91 30 Z" fill="#e2664d" />
            <path d="M44 8.5 C41 14 40 20 40 27 M60 5 V27 M76 8.5 C79 14 80 20 80 27" stroke="#c44d38" strokeWidth="2" strokeLinecap="round" fill="none" />
            <rect x="26" y="24" width="68" height="11.5" rx="5.75" fill="#fff3dc" />
            <path d="M36 27 v6 M46 27 v6 M56 27 v6 M66 27 v6 M76 27 v6 M86 27 v6" stroke="#ead9b8" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        ),
      };
    case 'straw':
      return {
        earsOnTop: false,
        art: (
          <g>
            <ellipse cx="60" cy="27" rx="52" ry="9.5" fill="#d9ae52" />
            <ellipse cx="60" cy="25.5" rx="52" ry="9" fill="#edc86c" />
            <path d="M35 26 C34 9 46 3 60 3 C74 3 86 9 85 26 C78 30 42 30 35 26 Z" fill="#f3d27c" />
            <path d="M35.2 20 C44 24.5 76 24.5 84.8 20 L85 26 C78 30 42 30 35 26 Z" fill="#1c8a84" />
            <path d="M42 9 C48 6.5 54 6 60 6" stroke="#fbe6a6" strokeWidth="2" strokeLinecap="round" fill="none" />
          </g>
        ),
      };
    case 'captain':
      return {
        earsOnTop: true,
        art: (
          <g>
            <path d="M30 23 C26 8 45 3 60 3 C75 3 94 8 90 23 Z" fill="#fffaf0" />
            <path d="M31 19.5 H89 L88 28 C78 31 42 31 32 28 Z" fill="#1f3b57" />
            <path d="M36 28.5 C44 36.5 76 36.5 84 28.5 C76 31.5 44 31.5 36 28.5 Z" fill="#14283c" />
            <circle cx="60" cy="13" r="5" fill="#f2c14e" />
            <path d="M60 10 v6 M57.4 13.6 c0.6 2.4 4.6 2.4 5.2 0" stroke="#9a6a00" strokeWidth="1.3" strokeLinecap="round" fill="none" />
          </g>
        ),
      };
    case 'shell-crown':
      return {
        earsOnTop: true,
        art: (
          <g>
            <path d="M36 25 C44 20 76 20 84 25 L83 29 C75 25 45 25 37 29 Z" fill="#f2c14e" />
            <Scallop x={42} y={16} s={0.74} fill="#f7b6c3" rib="#e58aa0" />
            <Scallop x={78} y={16} s={0.74} fill="#f7b6c3" rib="#e58aa0" />
            <Scallop x={60} y={10.5} s={1} fill="#fbe3a2" rib="#e0b048" />
            <circle cx="51.5" cy="23" r="2" fill="#fffaf0" />
            <circle cx="68.5" cy="23" r="2" fill="#fffaf0" />
          </g>
        ),
      };
    case 'party':
      return {
        earsOnTop: true,
        art: (
          <g transform="rotate(-9 60 20)">
            <path d="M43 27 L60 -3 L77 27 C70 31 50 31 43 27 Z" fill="#7b5cc4" />
            <path d="M49.2 16 L70.8 16 L67 9.4 L53 9.4 Z M45.6 22.4 L74.4 22.4 L77 27 C70 31 50 31 43 27 Z" fill="#f2c14e" />
            <circle cx="60" cy="-2" r="4.6" fill="#f08a74" />
          </g>
        ),
      };
    case 'flower':
      return {
        earsOnTop: false,
        art: (
          <g transform="translate(89 26)">
            <path d="M-9 8 C-13 6 -15 2 -13 -1 C-10 0 -8 3 -9 8 Z" fill="#5a9a4a" />
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} cx="0" cy="-6.2" rx="4.3" ry="5.6" fill="#f7a8b8" transform={`rotate(${a})`} />
            ))}
            <circle r="3.6" fill="#f6c94f" />
          </g>
        ),
      };
    case 'kelp':
      return {
        earsOnTop: true,
        art: (
          <g>
            <path d="M60 20 C59 12 55 6 47 4 C46 12 51 18 60 20 Z" fill="#4f9a5d" />
            <path d="M60 20 C60 11 64 4 73 1 C75 10 69 17 60 20 Z" fill="#6fb36a" />
            <path d="M60 20 C61 13 65 7 71 3.5" stroke="#3f8450" strokeWidth="1.2" strokeLinecap="round" fill="none" />
          </g>
        ),
      };
    default:
      return null;
  }
}

function neckArt(id: string): ReactNode {
  switch (id) {
    case 'scarf':
      return (
        <g>
          <path d="M31 90 C42 99 78 99 89 90 L91 99 C79 108 41 108 29 99 Z" fill="#e2664d" />
          <path d="M43 96.5 l-1.4 8.6 M55 98.4 l-0.5 8.8 M67 98.2 l0.8 8.8 M79 95.6 l2 8.4" stroke="#fff3dc" strokeWidth="3" strokeLinecap="round" />
          <path d="M71 100 L84 99 L88 117 L76 119 Z" fill="#e2664d" />
          <path d="M74.6 108 l11.4 -1.6 M76 114 l11 -1.8" stroke="#fff3dc" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      );
    case 'bowtie':
      return (
        <g>
          <path d="M60 99 L45 91 C43 96 43 104 45 109 Z" fill="#b6372a" />
          <path d="M60 99 L75 91 C77 96 77 104 75 109 Z" fill="#b6372a" />
          <rect x="56" y="94.5" width="8" height="9.5" rx="3" fill="#d9523f" />
        </g>
      );
    case 'pearls':
      return (
        <g fill="#fffaf0" stroke="#d9cbe6" strokeWidth="0.8">
          {[
            [36, 92.5],
            [42.5, 96.6],
            [49.6, 99.3],
            [56.4, 100.6],
            [63.6, 100.6],
            [70.4, 99.3],
            [77.5, 96.6],
            [84, 92.5],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="3.3" />
          ))}
        </g>
      );
    case 'bandana':
      return (
        <g>
          <path d="M31 90 C42 98 78 98 89 90 L60 117 Z" fill="#1c8a84" />
          <path d="M31 90 C42 98 78 98 89 90 L87 95 C77 102 43 102 33 95 Z" fill="#136b66" />
          <circle cx="52" cy="104" r="1.7" fill="#def2e6" />
          <circle cx="66" cy="103" r="1.7" fill="#def2e6" />
          <circle cx="60" cy="110" r="1.7" fill="#def2e6" />
        </g>
      );
    default:
      return null;
  }
}

function faceWear(id: string): ReactNode {
  switch (id) {
    case 'glasses':
      return (
        <g fill="none" stroke="#3a2a22" strokeWidth="2.4">
          <circle cx="42" cy="50.5" r="10.5" fill="#fff" fillOpacity="0.16" />
          <circle cx="78" cy="50.5" r="10.5" fill="#fff" fillOpacity="0.16" />
          <path d="M52.5 49.5 Q60 46 67.5 49.5 M31.5 49 L21 46 M88.5 49 L99 46" strokeLinecap="round" />
        </g>
      );
    case 'shades':
      return (
        <g>
          <path d="M29 44 H55 V51 C55 59 49 61.5 42 61.5 C35 61.5 29 59 29 51 Z" fill="#1d2a33" />
          <path d="M65 44 H91 V51 C91 59 85 61.5 78 61.5 C71 61.5 65 59 65 51 Z" fill="#1d2a33" />
          <path d="M54 46.5 H66 M29.5 46 L19 43 M90.5 46 L101 43" stroke="#1d2a33" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M33.5 47.5 L40 47.5 M69.5 47.5 L76 47.5" stroke="#fff" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    default:
      return null;
  }
}

function heldArt(id: string): ReactNode {
  switch (id) {
    case 'shell':
      return <Scallop x={60} y={99} s={1.05} fill="#fbe3a2" rib="#e0b048" />;
    case 'heart':
      return <HeartShape x={60} y={90} s={1.15} fill="#e8604c" />;
    case 'starfish':
      return (
        <g transform="translate(60 99)">
          <path
            d="M0 -12 L3.2 -3.8 L12 -3.4 L5.2 2 L7.4 10.6 L0 5.8 L-7.4 10.6 L-5.2 2 L-12 -3.4 L-3.2 -3.8 Z"
            fill="#f39a5c"
            stroke="#f39a5c"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="0" cy="-5" r="1" fill="#fbd7b0" />
          <circle cx="-4.4" cy="-0.6" r="1" fill="#fbd7b0" />
          <circle cx="4.4" cy="-0.6" r="1" fill="#fbd7b0" />
          <circle cx="0" cy="1.6" r="1" fill="#fbd7b0" />
        </g>
      );
    case 'pebble':
      return (
        <g>
          <path d="M48 100 C48 92 55 89 62 90 C70 91 73 96 72 101 C71 107 64 109 58 108.5 C52 108 48 105 48 100 Z" fill="#8f9aa0" />
          <path d="M53 96 C55 93.5 59 92.6 62.5 93" stroke="#c3ccd0" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </g>
      );
    case 'daisy':
      return (
        <g>
          <path d="M60 100 V114" stroke="#5a9a4a" strokeWidth="2.4" strokeLinecap="round" />
          <g transform="translate(60 95)">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
              <ellipse key={a} cx="0" cy="-6.6" rx="2.9" ry="5" fill="#fffaf0" transform={`rotate(${a})`} />
            ))}
            <circle r="3.8" fill="#f6c94f" />
          </g>
        </g>
      );
    case 'mug':
      return (
        <g>
          <path d="M70 95 h3.5 a4.6 4.6 0 0 1 0 9.2 H70" fill="none" stroke="#fffaf0" strokeWidth="2.6" />
          <path d="M49 90 H71 V104 C71 108 68 110 64 110 H56 C52 110 49 108 49 104 Z" fill="#fffaf0" />
          <ellipse cx="60" cy="90.5" rx="11" ry="2.6" fill="#7a4a30" />
          <path d="M53 99 h14" stroke="#e2664d" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    default:
      return null;
  }
}

/* ---------------------------------------------------------------------------------------------------------
   Component
   --------------------------------------------------------------------------------------------------------- */

export interface OtterAvatarProps {
  /** The otter's appearance. Missing or malformed colours fall back to River brown. */
  look: OtterLook | null | undefined;
  /** Width and height in CSS px. Default 64. Crisp from 24 to 240. */
  size?: number;
  /** Default 'calm'. */
  mood?: OtterMood;
  /** Idle blink and floating mood marks. Default true; reduced motion turns it off by itself. */
  animated?: boolean;
  /** Accessible name. Without it the otter is decorative (hidden from screen readers). */
  title?: string;
  className?: string;
}

export function OtterAvatar({ look, size = 64, mood = 'calm', animated = true, title, className }: OtterAvatarProps) {
  const furRgb = parseHex(look?.fur) ?? parseHex(DEFAULT_OTTER_LOOK.fur)!;
  const bellyRgb = parseHex(look?.belly) ?? parseHex(DEFAULT_OTTER_LOOK.belly)!;
  const fur = toHex(furRgb);
  const belly = toHex(bellyRgb);
  const furDark = toHex(mix(furRgb, INK, 0.3));
  const furLight = toHex(mix(furRgb, WHITE, 0.22));
  const bellyShade = toHex(mix(bellyRgb, furRgb, 0.3));

  const full = size >= 56;
  const mid = size >= 34;
  const baseEyes: OtterEyes =
    look?.eyes === 'sleepy' || look?.eyes === 'sparkle' || look?.eyes === 'wink' ? look.eyes : 'round';
  const hatId = cosmeticId(look?.hat, 'hat');
  const accId = cosmeticId(look?.accessory, 'accessory');
  const heldId = cosmeticId(look?.held, 'held');
  const patternId = cosmeticId(look?.pattern, 'pattern');
  const hat = hatId ? hatArt(hatId) : null;
  const neck = accId ? neckArt(accId) : null;
  const wear = accId ? faceWear(accId) : null;
  const held = mid && heldId ? heldArt(heldId) : null;

  const eyesOpen = mood === 'calm' || mood === 'excited' || mood === 'worried';
  const blink = animated && eyesOpen && !(mood === 'calm' && baseEyes === 'wink');

  let eyes: ReactNode;
  if (mood === 'happy') {
    eyes = (
      <>
        <Arc x={42} up />
        <Arc x={78} up />
      </>
    );
  } else if (mood === 'sleepy') {
    eyes = (
      <>
        <Arc x={42} up={false} />
        <Arc x={78} up={false} />
      </>
    );
  } else if (mood === 'love') {
    eyes = (
      <>
        <HeartShape x={42} y={44} s={0.84} fill="#e8604c" />
        <HeartShape x={78} y={44} s={0.84} fill="#e8604c" />
      </>
    );
  } else if (mood === 'excited') {
    eyes = (
      <>
        <Eye x={42} kind="sparkle" big={!mid} />
        <Eye x={78} kind="sparkle" big={!mid} />
      </>
    );
  } else if (baseEyes === 'wink' && mood === 'calm') {
    eyes = (
      <>
        <Eye x={42} kind="open" big={!mid} />
        <Arc x={78} up />
      </>
    );
  } else {
    const kind = baseEyes === 'sleepy' ? 'half' : baseEyes === 'sparkle' ? 'sparkle' : 'open';
    eyes = (
      <>
        <Eye x={42} kind={kind} big={!mid} />
        <Eye x={78} kind={kind} big={!mid} />
      </>
    );
  }

  let mouth: ReactNode;
  if (mood === 'happy' || mood === 'excited' || mood === 'love') {
    const deep = mood === 'excited' ? 84.5 : 82;
    mouth = (
      <g>
        <path d={`M50.5 72.5 Q60 76.5 69.5 72.5 Q68.5 ${deep} 60 ${deep} Q51.5 ${deep} 50.5 72.5 Z`} fill="#5b2620" />
        <ellipse cx="60" cy={deep - 2.4} rx="4.6" ry="2.3" fill="#f08a8a" />
        <path d="M60 68 V72.6" stroke={FEATURE} strokeWidth="2.2" strokeLinecap="round" />
      </g>
    );
  } else if (mood === 'sleepy') {
    mouth = (
      <g>
        <path d="M60 68 V71.4" stroke={FEATURE} strokeWidth="2.2" strokeLinecap="round" />
        <ellipse cx="60" cy="75.4" rx="3" ry="3.4" fill="#5b2620" />
      </g>
    );
  } else if (mood === 'worried') {
    mouth = (
      <path
        d="M60 68 V71.6 M50.5 76 Q53 72.2 56.2 74.6 T60 74.4 T63.8 74.6 T69.5 76"
        fill="none"
        stroke={FEATURE}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  } else {
    mouth = (
      <path
        d="M60 68 V72 M60 72 C58 76.4 52.6 76.8 50 73.4 M60 72 C62 76.4 67.4 76.8 70 73.4"
        fill="none"
        stroke={FEATURE}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    );
  }

  const blush = mood === 'happy' || mood === 'love' || mood === 'excited' || patternId === 'rosy';

  return (
    <svg
      className={cx('oh-otter', className)}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      data-mood={mood}
      data-blink={blink ? 'true' : undefined}
    >
      {/* shoulders and belly */}
      <path d="M25 121 C25 100 39 88 60 88 C81 88 95 100 95 121 Z" fill={fur} />
      <path d="M41 121 C41 106 48 98 60 98 C72 98 79 106 79 121 Z" fill={belly} />
      {neck}

      <g transform="translate(0 4)">
        {/* ears (drawn first unless a hat tucks behind them) */}
        {!hat?.earsOnTop && (
          <g>
            <circle cx="23.5" cy="33" r="8.8" fill={fur} />
            <circle cx="96.5" cy="33" r="8.8" fill={fur} />
            <circle cx="24.2" cy="33.8" r="4.4" fill={furDark} />
            <circle cx="95.8" cy="33.8" r="4.4" fill={furDark} />
          </g>
        )}
        {/* head */}
        <path
          d="M60 19 C89 19 106 33 106 54.5 C106 76.5 86.5 90.5 60 90.5 C33.5 90.5 14 76.5 14 54.5 C14 33 31 19 60 19 Z"
          fill={fur}
        />
        {mid && <path d="M33 28.5 C40 23.8 49 21.8 58 21.6" stroke={furLight} strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.7" />}
        {patternId === 'blaze' && <path d="M60 19.2 C66 19.2 67.5 24 66.5 33 C65.6 41 63 48 60 54.5 C57 48 54.4 41 53.5 33 C52.5 24 54 19.2 60 19.2 Z" fill={belly} />}
        {patternId === 'mask' && (
          <g fill={furDark} opacity="0.75">
            <ellipse cx="41" cy="50" rx="12" ry="10.5" transform="rotate(-12 41 50)" />
            <ellipse cx="79" cy="50" rx="12" ry="10.5" transform="rotate(12 79 50)" />
          </g>
        )}
        {patternId === 'tuft' && !hat && (
          <path d="M53 21 C52 13 56 9 59 8 C58 12 60 14 62 10 C65 13 67 17 66 21 Z" fill={fur} stroke={fur} strokeWidth="1.5" strokeLinejoin="round" />
        )}

        {/* muzzle */}
        <path d="M60 55 C77 55 91 62 91 72 C91 82 77 88.2 60 88.2 C43 88.2 29 82 29 72 C29 62 43 55 60 55 Z" fill={belly} />

        {blush && (
          <g fill="#ff8a7a" opacity="0.5">
            <ellipse cx="25.5" cy="61.5" rx="6" ry="4" />
            <ellipse cx="94.5" cy="61.5" rx="6" ry="4" />
          </g>
        )}
        {patternId === 'freckles' && mid && (
          <g fill={furDark} opacity="0.75">
            <circle cx="22.5" cy="58.5" r="1.4" />
            <circle cx="27" cy="62.5" r="1.4" />
            <circle cx="21.5" cy="64.5" r="1.4" />
            <circle cx="97.5" cy="58.5" r="1.4" />
            <circle cx="93" cy="62.5" r="1.4" />
            <circle cx="98.5" cy="64.5" r="1.4" />
          </g>
        )}

        {/* whiskers */}
        {full && (
          <g stroke={bellyShade} strokeWidth="1.3" strokeLinecap="round" fill="none">
            <path d="M33 71 L13 66 M33 75.5 L13.5 78.5 M87 71 L107 66 M87 75.5 L106.5 78.5" />
          </g>
        )}
        {mid && (
          <g fill={bellyShade}>
            <circle cx="42" cy="70" r="1.25" />
            <circle cx="38" cy="74.5" r="1.25" />
            <circle cx="44" cy="76.5" r="1.25" />
            <circle cx="78" cy="70" r="1.25" />
            <circle cx="82" cy="74.5" r="1.25" />
            <circle cx="76" cy="76.5" r="1.25" />
          </g>
        )}

        {/* eyes */}
        <g className="oh-otter__eyes">{eyes}</g>
        {mood === 'worried' && (
          <path d="M34.5 43 L47.5 39.5 M85.5 43 L72.5 39.5" stroke={furDark} strokeWidth="2.6" strokeLinecap="round" />
        )}
        {mood === 'excited' && mid && (
          <path d="M35 41 Q42 37 49 40 M85 41 Q78 37 71 40" stroke={furDark} strokeWidth="2.4" strokeLinecap="round" fill="none" />
        )}

        {/* nose and mouth */}
        {mouth}
        <path d="M49.6 60.6 C49.6 56.4 70.4 56.4 70.4 60.6 C70.4 66 64.4 69.6 60 69.6 C55.6 69.6 49.6 66 49.6 60.6 Z" fill={FEATURE} />
        <ellipse cx="56.4" cy="60.2" rx="3.2" ry="1.25" fill="#fff" opacity="0.38" />

        {wear}
        {hat && <g transform="translate(0 3.5)">{hat.art}</g>}
        {hat?.earsOnTop && (
          <g>
            <circle cx="23.5" cy="33" r="8.8" fill={fur} />
            <circle cx="96.5" cy="33" r="8.8" fill={fur} />
            <circle cx="24.2" cy="33.8" r="4.4" fill={furDark} />
            <circle cx="95.8" cy="33.8" r="4.4" fill={furDark} />
          </g>
        )}
      </g>

      {/* paws, and whatever they are holding */}
      {held}
      {mid && (
        <g fill={toHex(mix(furRgb, INK, 0.16))}>
          <ellipse cx={held ? 47.5 : 53.6} cy="108" rx="6.6" ry="5.2" transform={`rotate(${held ? -24 : -14} ${held ? 47.5 : 53.6} 108)`} />
          <ellipse cx={held ? 72.5 : 66.4} cy="108" rx="6.6" ry="5.2" transform={`rotate(${held ? 24 : 14} ${held ? 72.5 : 66.4} 108)`} />
        </g>
      )}

      {/* mood marks */}
      {mid && mood === 'love' && (
        <g className="oh-otter__float">
          <HeartShape x={101} y={8} s={0.8} fill="#e8604c" />
          <HeartShape x={112} y={26} s={0.46} fill="#f08a74" />
        </g>
      )}
      {mid && mood === 'sleepy' && (
        <g className="oh-otter__float" fill="none" stroke={furDark} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M97 12 h9 l-9 9 h9" />
          <path d="M110 27 h5.4 l-5.4 5.4 h5.4" strokeWidth="2" />
        </g>
      )}
      {mid && mood === 'excited' && (
        <g className="oh-otter__float" fill="#f2c14e">
          <path d="M104 6 l2.2 6 l6 2.2 l-6 2.2 l-2.2 6 l-2.2 -6 l-6 -2.2 l6 -2.2 Z" />
          <path d="M12 12 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 l4 -1.5 Z" />
        </g>
      )}
      {mid && mood === 'worried' && (
        <path d="M103 30 C103 26 107 22 107 19 C107 22 111 26 111 30 C111 33 109 34.6 107 34.6 C105 34.6 103 33 103 30 Z" fill="#74cfe4" />
      )}
    </svg>
  );
}
