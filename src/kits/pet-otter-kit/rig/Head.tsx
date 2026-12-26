// The otter's head: fur, muzzle, eyes, brows, mouth, whiskers and the two slots that sit on it. Drawn in rig
// coordinates (head coordinates are rig coordinates before the pose tilts the head). `detail` is the level of
// detail: 0 for 24-32 px avatars, 1 at 40 px, 2 everywhere else.
import type { CSSProperties, ReactNode } from 'react';
import { ART, darken, mix } from '../palette';
import type { FurColors } from '../palette';
import { stageIndex } from '../stages';
import type { OtterLook, OtterPose, OtterStage, WearableDef } from '../types';
import type { BrowDef, FaceDef } from './faces';
import { EYES, HEAD, MOUTH, MUZZLE, NOSE, NOSE_PATH, onEllipse, tuftPath } from './geometry';
import { timing } from './life';
import type { Rhythm } from './life';

export type Detail = 0 | 1 | 2;

/** Outline once around a group of shapes: stroke them all, then fill them all. */
export function Fur({ children, fill, outline, sw }: { children: ReactNode; fill: string; outline: string; sw: number }) {
  return (
    <>
      <g fill={outline} stroke={outline} strokeWidth={sw * 1.6} strokeLinejoin="round" strokeLinecap="round">{children}</g>
      <g fill={fill}>{children}</g>
    </>
  );
}

export function Tufts({ on, spec }: { on: { cx: number; cy: number; rx: number; ry: number }; spec: readonly (readonly [deg: number, size: number, lean?: number])[] }) {
  return (
    <>
      {spec.map(([deg, size, lean = 0]) => {
        const p = onEllipse(on, deg);
        return <path key={deg} transform={`translate(${p.x} ${p.y}) rotate(${p.a + lean})`} d={tuftPath(size)} />;
      })}
    </>
  );
}

const SHAGGY_HEAD = [[-90, 10, 24], [-112, 8, -14], [-68, 8, 18], [178, 9, -12], [156, 9, -6], [2, 9, 12], [24, 9, 6]] as const;
const PADDLER_HEAD = [[-90, 9, 22], [168, 8, -8], [12, 8, 8]] as const;
const LOFT_HEAD = [[-96, 7, -16], [-82, 8, 16], [166, 7, -8], [14, 7, 8]] as const;

/** The plain silhouette, shared by the fur and the night rim. */
export function HeadShape({ stage, shaggy }: { stage: OtterStage; shaggy: boolean }) {
  return (
    <>
      <circle cx={90} cy={44} r={8} />
      <circle cx={150} cy={44} r={8} />
      <ellipse {...HEAD} />
      {shaggy ? <Tufts on={HEAD} spec={SHAGGY_HEAD} /> : stage === 'paddler' ? <Tufts on={HEAD} spec={PADDLER_HEAD} /> : null}
    </>
  );
}

function Eye({ side, look, face, fur, minR }: { side: 'l' | 'r'; look: OtterLook['eyes']; face: FaceDef; fur: FurColors; minR: number }) {
  const [x, y] = EYES[side];
  const r = Math.max(minR, EYES.radius * (look === 'bright' ? 1.1 : 1) * (face.eyeScale ?? 1));
  const lid = mix(fur.base, fur.belly, 0.24);
  const curve = { fill: 'none', stroke: ART.eye, strokeWidth: Math.max(2, minR * 0.62), strokeLinecap: 'round' } as const;
  const shape = face.eyes === 'wink' ? (side === 'r' ? 'arc' : 'open') : face.eyes;
  if (shape === 'arc') return <path d={`M${x - 5} ${y + 1.6} Q${x} ${y - 5.4} ${x + 5} ${y + 1.6}`} {...curve} />;
  if (shape === 'closed-level') return <path d={`M${x - 5} ${y + 0.4} Q${x} ${y + 2.6} ${x + 5} ${y + 0.4}`} {...curve} />;
  if (shape === 'closed-down') return <path d={`M${x - 5} ${y - 0.8} Q${x} ${y + 4.6} ${x + 5} ${y - 0.8}`} {...curve} />;
  const [px, py] = face.pupil ?? [0, 0];
  // Lids are chords of the eye: 30% from the top for the sleepy look, half for a half-lidded face, 35% from below.
  const top = shape === 'half' ? 0.42 : look === 'sleepy' ? 0.3 : 0;
  const bottom = shape === 'lower' ? 0.3 : 0;
  const chord = (cover: number, up: boolean): string => {
    const dy = r * (1 - 2 * cover);
    const dx = Math.sqrt(Math.max(0, r * r - dy * dy)) + 0.5;
    const yy = up ? y - dy : y + dy;
    return `M${x - dx} ${yy} A${r + 0.5} ${r + 0.5} 0 0 ${up ? 1 : 0} ${x + dx} ${yy} Z`;
  };
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={ART.eye} />
      {face.glint === 'star'
        ? <path transform={`translate(${x + r * 0.3} ${y - r * 0.3})`} d="M0 -2.6 Q0.5 -0.5 2.6 0 Q0.5 0.5 0 2.6 Q-0.5 0.5 -2.6 0 Q-0.5 -0.5 0 -2.6Z" fill={ART.glint} />
        : <circle cx={x + r * 0.32 + px * 0.7} cy={y - r * 0.34 + py * 0.7} r={r * 0.32} fill={ART.glint} />}
      {(look === 'bright' || face.glint === 'star') && <circle cx={x - r * 0.36 + px * 0.5} cy={y + r * 0.36 + py * 0.5} r={r * 0.19} fill={ART.glint} />}
      {top > 0 && <path d={chord(top, true)} fill={lid} />}
      {top > 0 && <path d={`M${x - r} ${y - r * (1 - 2 * top)} H${x + r}`} stroke={fur.outline} strokeWidth={1.3} strokeLinecap="round" />}
      {bottom > 0 && <path d={chord(bottom, false)} fill={lid} />}
      {bottom > 0 && <path d={`M${x - r * 0.95} ${y + r * (1 - 2 * bottom)} Q${x} ${y + r * (1 - 2 * bottom) - 1.4} ${x + r * 0.95} ${y + r * (1 - 2 * bottom)}`} fill="none" stroke={fur.outline} strokeWidth={1.1} strokeLinecap="round" />}
    </g>
  );
}

/** Positive tilt lifts the inner end (toward the nose). */
function Brow({ side, def, color }: { side: 'l' | 'r'; def: BrowDef; color: string }) {
  const [x] = EYES[side];
  const y = 52.4 - def.raise;
  return <path transform={`translate(${x} ${y}) rotate(${side === 'l' ? -def.tilt : def.tilt})`} d="M-4.4 0.8 Q0 -1.6 4.4 0.8" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" />;
}

function Mouth({ face, sw }: { face: FaceDef; sw: number }) {
  const m = face.mouth;
  const w = m.width / 2;
  const x = MOUTH[0] + (m.dx ?? 0);
  const y = MOUTH[1];
  const stroke = { stroke: ART.mouth, strokeWidth: Math.max(1.7, sw * 0.62), strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  const up = m.cornerUp ?? 0;
  if (m.kind === 'o') return <ellipse cx={x} cy={y + 1.6} rx={w * 0.82} ry={w} fill={ART.mouth} />;
  if (m.kind === 'open') {
    const d = `M${x - w} ${y - m.curve * 0.4} Q${x} ${y + m.curve * 0.6} ${x + w} ${y - m.curve * 0.4} Q${x + w * 0.7} ${y + m.width * 0.62} ${x} ${y + m.width * 0.64} Q${x - w * 0.7} ${y + m.width * 0.62} ${x - w} ${y - m.curve * 0.4}Z`;
    return (
      <g>
        <path d={d} fill={ART.mouth} {...stroke} strokeWidth={1.2} />
        <ellipse cx={x} cy={y + m.width * 0.47} rx={w * 0.52} ry={m.width * 0.13} fill={ART.tongue} />
      </g>
    );
  }
  return (
    <g>
      {m.tongue && <path d={`M${x - 0.6} ${y + m.curve * 0.8} q0.2 5.2 3.2 4.6 q2.6 -0.6 1.6 -5.2Z`} fill={ART.tongue} stroke={ART.mouth} strokeWidth={0.9} strokeLinejoin="round" />}
      <path d={`M${x - w} ${y - m.curve * 0.5} Q${x} ${y + m.curve * 1.5} ${x + w} ${y - m.curve * 0.5 - up}`} fill="none" {...stroke} />
    </g>
  );
}

function Whiskers({ kind, long, color }: { kind: OtterLook['whiskers']; long: boolean; color: string }) {
  const len = (kind === 'short' ? 12 : kind === 'long' ? 20 : 16) * (long ? 1.15 : 1);
  return (
    <g fill="none" stroke={color} strokeWidth={1.3} strokeLinecap="round">
      {[-1, 0, 1].map((i) => {
        const a = i * 13;
        const d = kind === 'curly'
          ? `M0 0 Q${-len * 0.55} ${-2.4} ${-len * 0.86} ${1.6} q-2.6 3.2 -0.4 4 q2.2 0.2 1.6 -2.2`
          : `M0 0 Q${-len * 0.5} ${-1.8} ${-len} ${1.6}`;
        return <path key={i} transform={`translate(0 ${i * 3.6}) rotate(${-a})`} d={d} />;
      })}
    </g>
  );
}

export interface HeadProps {
  look: OtterLook;
  stage: OtterStage;
  shaggy: boolean;
  fur: FurColors;
  face: FaceDef;
  pose: OtterPose;
  sw: number;
  detail: Detail;
  /** smallest eye radius in rig units, so tiny avatars still have eyes */
  minEye?: number;
  /** idle life; null draws a still head */
  life?: { rhythm: Rhythm; loops: boolean } | null;
  faceItem?: WearableDef;
  headItem?: WearableDef;
  drop?: 'head' | 'face' | null;
}

export function Head({ look, stage, shaggy, fur, face, pose, sw, detail, minEye = 0, life, faceItem, headItem, drop }: HeadProps) {
  const n = stageIndex(stage);
  const closed = face.eyes === 'closed-level' || face.eyes === 'closed-down' || face.eyes === 'arc';
  const loops = life?.loops === true;
  const lift = face.cheekLift ?? 0;
  const blush = look.cheeks === 'blush' ? 0.4 : (face.blush ?? 0) * 0.55;
  const socket = mix(fur.base, fur.belly, 0.24);
  const ear = (side: 'l' | 'r'): ReactNode => {
    const x = side === 'l' ? 90 : 150;
    const flick: CSSProperties | undefined = loops && life!.rhythm.earSide === side ? timing(life!.rhythm.flick, life!.rhythm.phase) : undefined;
    return (
      <g transform={`translate(${x + (side === 'l' ? 4 : -4)} 51)`}>
        <g className={flick && 'ok-a ok-a-flick'} style={flick}>
          <circle cx={side === 'l' ? -4 : 4} cy={-7} r={8 + sw * 0.8} fill={fur.outline} />
          <circle cx={side === 'l' ? -4 : 4} cy={-7} r={8} fill={fur.shade} />
          <circle cx={side === 'l' ? -4 : 4} cy={-6.4} r={4} fill={fur.dark} />
        </g>
      </g>
    );
  };
  return (
    <g>
      {ear('l')}
      {ear('r')}
      {detail === 2 && (
        <g className="ok-tufts">
          <Fur fill={fur.base} outline={fur.outline} sw={sw}><Tufts on={HEAD} spec={LOFT_HEAD} /></Fur>
        </g>
      )}
      <Fur fill={fur.base} outline={fur.outline} sw={sw}>
        <ellipse {...HEAD} />
        {detail > 0 && shaggy && <Tufts on={HEAD} spec={SHAGGY_HEAD} />}
        {detail > 0 && !shaggy && stage === 'paddler' && <Tufts on={HEAD} spec={PADDLER_HEAD} />}
      </Fur>
      {n >= 3 && <path d="M92 48 Q104 36.5 120 36 Q136 36.5 148 48 Q134 46 127 51 Q123 54.5 120 58.5 Q117 54.5 113 51 Q106 46 92 48Z" fill={fur.crown} />}
      {detail > 0 && look.coat === 'silvertip' && (
        <g fill={ART.fleck} opacity={0.85}>
          {([[104, 41, -30], [112, 38.6, -14], [120, 41.4, 0], [128, 38.6, 14], [136, 41, 30]] as const).map(([x, y, a]) => (
            <ellipse key={x} cx={x} cy={y} rx={1.1} ry={2.6} transform={`rotate(${a} ${x} ${y})`} />
          ))}
        </g>
      )}
      {detail === 2 && (
        <g className="ok-wet" fill="none" stroke={mix(fur.base, ART.glint, 0.6)} strokeWidth={2.4} strokeLinecap="round">
          <path d="M97 47 Q103 41 111 39.4" />
        </g>
      )}
      {!closed && [EYES.l, EYES.r].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx={8.4} ry={8.6} fill={socket} />)}
      {closed && <path d="M95 63 Q105 55 114 62 M126 62 Q135 55 145 63" stroke={socket} strokeWidth={11} strokeLinecap="round" fill="none" />}
      {n >= 4 && <path d="M93 78 Q100 70 112 72 L112 92 Q98 90 93 78Z M147 78 Q140 70 128 72 L128 92 Q142 90 147 78Z" fill={fur.muzzle} />}
      <ellipse {...MUZZLE} fill={fur.muzzle} />
      {detail > 0 && look.cheeks === 'freckles' && (
        <g fill={mix(fur.shade, fur.muzzle, n >= 4 ? 0.1 : 0)}>
          {([[-3, -2], [1, -3.4], [4, -0.6], [-1.4, 1.6], [2.4, 2.6]] as const).map(([dx, dy], i) => (
            <g key={i}>
              <circle cx={95 + dx} cy={76 - lift + dy} r={1.15} fill={fur.dark} />
              <circle cx={145 - dx} cy={76 - lift + dy} r={1.15} fill={fur.dark} />
            </g>
          ))}
        </g>
      )}
      {detail > 0 && blush > 0 && (
        <g fill={ART.blush} opacity={Math.min(0.75, blush + 0.12)}>
          <ellipse cx={94.6} cy={76 - lift} rx={6.6} ry={5} />
          <ellipse cx={145.4} cy={76 - lift} rx={6.6} ry={5} />
        </g>
      )}
      <Eye side="l" look={look.eyes} face={face} fur={fur} minR={minEye} />
      <Eye side="r" look={look.eyes} face={face} fur={fur} minR={minEye} />
      {life && !closed && (
        <g className={`ok-a ${loops ? 'ok-a-blink' : 'ok-a-blink-soft'}`} style={{ opacity: 0, ...timing(loops ? life.rhythm.blink : life.rhythm.blink + 4, life.rhythm.phase), ...(loops ? {} : { ['--ok-blink' as string]: `${life.rhythm.blink + 4}s` }) }}>
          {[EYES.l, EYES.r].map(([x, y]) => (
            <g key={x}>
              <ellipse cx={x} cy={y} rx={7} ry={7} fill={socket} />
              <path d={`M${x - 5} ${y + 0.6} Q${x} ${y + 3.6} ${x + 5} ${y + 0.6}`} fill="none" stroke={ART.eye} strokeWidth={2} strokeLinecap="round" />
            </g>
          ))}
        </g>
      )}
      {detail === 2 && face.brows?.l && <Brow side="l" def={face.brows.l} color={darken(fur.outline, 0.1)} />}
      {detail === 2 && face.brows?.r && <Brow side="r" def={face.brows.r} color={darken(fur.outline, 0.1)} />}
      {detail > 0 && <path d={`M${NOSE[0]} 74 L${NOSE[0]} 80.6`} stroke={mix(fur.muzzle, fur.dark, 0.5)} strokeWidth={1.2} strokeLinecap="round" />}
      {detail > 0 && <Mouth face={face} sw={sw} />}
      <g transform={`translate(${NOSE[0]} ${NOSE[1]})${detail === 0 ? ' scale(1.35)' : ''}`}>
        <path d={NOSE_PATH} fill={darken(fur.dark, 0.25)} />
        {detail > 0 && <ellipse cx={-2} cy={-2.6} rx={2} ry={0.9} fill={ART.glint} opacity={0.55} />}
      </g>
      {detail > 0 && [1, -1].map((s) => (
        <g key={s} transform={s === 1 ? 'translate(101 80)' : 'translate(139 80) scale(-1 1)'}>
          <g className={loops && s === 1 ? 'ok-a ok-a-twitch' : undefined} style={loops && s === 1 ? timing(life!.rhythm.twitch, life!.rhythm.phase) : undefined}>
            <Whiskers kind={look.whiskers} long={n >= 3} color={fur.whisker} />
          </g>
        </g>
      ))}
      {stage === 'keystone' && detail > 0 && (
        <g fill={ART.glint} opacity={0.85}>
          <path transform="translate(98 50)" d="M0 -4 Q0.6 -0.6 4 0 Q0.6 0.6 0 4 Q-0.6 0.6 -4 0 Q-0.6 -0.6 0 -4Z" />
          <path transform="translate(145 57) scale(0.7)" d="M0 -4 Q0.6 -0.6 4 0 Q0.6 0.6 0 4 Q-0.6 0.6 -4 0 Q-0.6 -0.6 0 -4Z" />
        </g>
      )}
      {faceItem && (
        <g transform="translate(120 62)"><g className={drop === 'face' ? 'ok-equip' : undefined}>{faceItem.render({ pose, stage })}</g></g>
      )}
      {headItem && (
        <g transform="translate(120 38)"><g className={drop === 'head' ? 'ok-equip' : undefined}>{headItem.render({ pose, stage })}</g></g>
      )}
    </g>
  );
}
