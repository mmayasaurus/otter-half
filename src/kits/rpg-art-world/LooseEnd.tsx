import type { JSX } from 'react';
import { MarkIcon } from '@/kits/rpg-art';
import type { MarkId } from '@/kits/rpg-engine';
import { describeLooseEnd } from './describe';
import { FAMILY_ART, KEY, TIER_MARKS } from './families';
import type { FamilyArt } from './families';
import { clamp, clampInt, knotStage, phaseOf } from './geom';
import { resolveFamily, resolveVariant, warnUnknown } from './ids';
import { AMBER, FAMILY_COLORS, INK, NEUTRAL_BODY, PAPER, shadeOf } from './palette';
import { Art, Eyes, Parts, Rim, TopKnot, inkOf, safeSize, useAwake, useBeats, useFlash, useLive, vars } from './rig';
import type { EyeMode } from './rig';
import type { LooseEndProps } from './types';

const BOX = [64, 64] as const;
/** hold still, come undone, eyes close, curls rise, done */
const SETTLE_BEATS = [120, 560, 900, 1200] as const;

/** Up to three badges in a row, then a paper pill with the rest. */
export function MarkRow({ marks, x = 32, y = 4 }: { marks: readonly MarkId[]; x?: number; y?: number }): JSX.Element | null {
  if (marks.length === 0) return null;
  const shown = marks.slice(0, 3);
  const more = marks.length - shown.length;
  const left = x - ((shown.length + (more ? 1 : 0)) * 15 - 1) / 2;
  return (
    <g data-overlay="marks">
      {shown.map((m, i) => <g key={`${m}${i}`} transform={`translate(${left + i * 15} ${y - 7})`} data-mark={m}><MarkIcon mark={m} size={14} /></g>)}
      {more > 0 && (
        <g transform={`translate(${left + shown.length * 15} ${y - 5})`}>
          <rect width="15" height="10" rx="5" fill={PAPER} stroke={INK} />
          <text x="7.5" y="7.800" fontSize="8" textAnchor="middle" fill={INK}>{`+${more}`}</text>
        </g>
      )}
    </g>
  );
}

function TierMark({ tier, art }: { tier: 1 | 2 | 3 | 4; art: FamilyArt }): JSX.Element {
  const m = TIER_MARKS[tier];
  const [x, y] = art[m.at];
  return (
    <g transform={`translate(${x} ${y})`} data-tier={tier} strokeLinejoin="round" strokeLinecap="round">
      {m.fill && <path className="rw-detail" d={m.fill} fill={inkOf('detail')} stroke={INK} strokeWidth="1.5" />}
      {m.ink && <path d={m.ink} fill="none" stroke={INK} strokeWidth="1.2" />}
      {m.line && <path d={m.line} fill="none" stroke={INK} strokeWidth="4" />}
      {m.line && <path className="rw-detail" d={m.line} fill="none" stroke={inkOf('detail')} strokeWidth="1.800" />}
    </g>
  );
}

const WIND_TICKS = 'M22 4L20.500 -0.500M32 2V-3M42 4L43.500 -0.500';

/** How high the badges stand: clear of the top-knot, which shows the Tangle left, and of the hat, which shows tier 3. */
export function marksY(art: FamilyArt, tier: number): number {
  const top = Math.min(art.knot[1] - 9, tier === 3 ? art.hat[1] - 7.5 : 64);
  return Math.min(4, top - 8);
}

const TUG_MS = 300;

export function LooseEnd(p: LooseEndProps): JSX.Element {
  const live = useLive(p.still);
  const family = resolveFamily(p.family);
  if (!family) warnUnknown('le', p.family);
  const kind = family ?? 'ravels';
  const art = FAMILY_ART[kind];
  const variant = resolveVariant(kind, Object.keys(art.variants), p.art, p.defId) ?? art.defaultVariant;
  const parts = art.variants[variant]!;
  const tier = clampInt(p.tier, 1, 4) as 1 | 2 | 3 | 4;
  const body = family ? FAMILY_COLORS[family].bodies[tier - 1]! : NEUTRAL_BODY;
  const size = safeSize(p.size, 96);
  const flip = p.facing === 'right';

  const settling = p.mood === 'settling' && !p.silhouette;
  const awake = useAwake();
  const { beat, take } = useBeats(settling, live ? SETTLE_BEATS : [250], p.onSettled);
  // Without motion the settled pose fades in at once; with it, the pose arrives beat by beat.
  const rest = p.mood === 'settled' || (settling && (live ? beat >= 4 : awake || beat > 0));
  const undone = rest || (settling && beat >= 1);
  const eased = rest || (settling && beat >= 2);
  const mood = rest ? 'settled' : p.mood;
  const { n: tugs, on: tugged } = useFlash(p.tug, TUG_MS);
  const tug = tugged && !settling && !rest ? `rw-tug-${tugs % 2}` : undefined;

  const seed = p.seed ?? p.defId;
  const style = vars({
    '--rw-body': body, '--rw-shade': shadeOf(body), '--rw-detail': eased ? AMBER : FAMILY_COLORS[kind].detail,
    '--rw-d': `${phaseOf(seed, 4200)}ms`,
  });
  const label = describeLooseEnd({ family: p.family, mood, name: p.name, marks: p.marks });
  const root = { p, label, box: BOX, size: [size, size] as const, live: live && !p.silhouette, style };

  if (p.silhouette) {
    return (
      <Art {...root}>
        <g transform={flip ? 'translate(64 0) scale(-1 1)' : undefined} opacity="0.35" fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
          {art.legs && <path d={art.legs} fill="none" strokeWidth="2.400" />}
          {parts.filter((s) => s.o || s.k === 'body').map((s, i) => <path key={i} d={s.d} fill={s.w ? 'none' : undefined} strokeWidth={s.w ? s.w + 2 : 2} />)}
        </g>
      </Art>
    );
  }

  const winding = mood === 'winding-up';
  const wary = mood === 'wary';
  const eyes: EyeMode = eased ? 'arc' : winding || (settling && beat < 2) ? 'wide' : 'dot';
  const e = art.eyes;
  const stage = undone ? 0 : (Math.max(1, knotStage(p.tangle ?? 100)) as 1 | 2 | 3);
  const loop = winding ? 'rw-coil' : rest ? 'rw-breathe' : wary || settling ? undefined : 'rw-bob';

  return (
    <Art {...root}>
      <ellipse cx="32" cy="59" rx={art.float ? 13 : 19} ry={art.float ? 1.8 : 2.4} fill={INK} opacity="0.18" />
      <g key={`${rest && !live ? 'rest' : 'now'}${take}`} className={rest && settling && !live ? 'rw-fade' : undefined} transform={flip ? 'translate(64 0) scale(-1 1)' : undefined}>
        <g className={tug ? `rw-ground ${tug}` : undefined}>
          <g className={settling && awake && !rest ? 'rw-ground rw-exhale' : undefined}>
            <g transform={wary ? 'rotate(5 32 58)' : undefined}>
              <g className={loop && `rw-ground ${loop}`}>
                {art.legs && (
                  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                    <path d={art.legs} stroke={PAPER} strokeWidth="5.400" />
                    <path d={art.legs} stroke={INK} strokeWidth="2.400" />
                  </g>
                )}
                <Rim parts={parts} />
                {art.key && (
                  <g transform={`translate(${art.key[0]} ${art.key[1]})`}>
                    <g className={winding ? 'rw-self rw-key' : undefined}><Parts parts={KEY} line={1.6} /></g>
                  </g>
                )}
                <Parts parts={parts} />
                <TierMark tier={tier} art={art} />
                <g className={wary ? 'rw-self rw-glance' : undefined}>
                  <Eyes at={e} mode={eyes} dx={wary ? -1.2 : 0} inward={mood === 'tangled' ? 0.5 : 0} squint={art.squint && !eased} blink={eyes === 'dot'} />
                </g>
                {wary && <path d={`M${e.x1 - 4} ${e.y - 5}H${e.x1 + 2}M${e.x2 - 4} ${e.y - 5}H${e.x2 + 2}`} stroke={INK} strokeWidth="1.800" strokeLinecap="round" />}
                {art.brow && !eased && !wary && <path d={`M${e.x1 - 3.5} ${e.y - 6.500}Q${(e.x1 + e.x2) / 2} ${e.y - 3} ${e.x2 + 3.5} ${e.y - 6.500}`} fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />}
                <TopKnot at={art.knot} stage={stage} ms={live ? (settling ? 500 : 240) : 0} jitter={winding} bead={settling} />
              </g>
            </g>
          </g>
        </g>
        {winding && (
          <g transform={`translate(0 ${clamp(art.knot[1] - 14, 0, 12)})`} strokeLinecap="round">
            <path d={WIND_TICKS} stroke={PAPER} strokeWidth="4.600" />
            <path d={WIND_TICKS} stroke={INK} strokeWidth="2" />
          </g>
        )}
        {settling && live && beat >= 2 && beat < 4 && <path className="rw-curl" d="M18 14C14 10 20 6 22 10M46 10C50 6 54 11 50 13" fill="none" stroke={INK} strokeWidth="1.800" strokeLinecap="round" />}
      </g>
      {p.marks && <MarkRow marks={p.marks} y={marksY(art, tier)} />}
    </Art>
  );
}
