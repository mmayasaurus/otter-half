// One otter: loads a profile when asked, merges previews, drives breath and loft, and is a real button when it
// can be tapped. All drawing is in rig/OtterArt.tsx, which does not re-render while a pacer moves `breath`.
import { useLayoutEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { haptics, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { POSE_TEXT } from './content';
import { describeOtter } from './describe';
import { useOtterToDraw } from './profile';
import { usePauseOffscreen } from './rig/life';
import { LiveArt } from './rig/LiveArt';
import { resolvePose } from './rig/poses';
import type { OtterLook, OtterProfile, OtterProps } from './types';
import { WEAR_SLOTS } from './wearables';

const PLAIN: OtterLook = { coat: 'kelp', muzzle: 'cream', eyes: 'round', whiskers: 'short', cheeks: 'none', bibSeed: 'otter', worn: {} };

/** The look that is drawn: the profile's, then the explicit look, then the try-ons. */
export function mergeLook(base: OtterLook, preview: OtterProps['preview'], previewLook: OtterProps['previewLook']): OtterLook {
  if (!preview && !previewLook) return base;
  const worn = { ...base.worn };
  for (const slot of WEAR_SLOTS) {
    const id = preview?.[slot];
    if (id === null) delete worn[slot];
    else if (id !== undefined) worn[slot] = id;
  }
  const out: OtterLook = { ...base, worn };
  for (const [key, value] of Object.entries(previewLook ?? {})) {
    if (value !== undefined && key !== 'bibSeed' && key !== 'worn') Object.assign(out, { [key]: value });
  }
  return out;
}

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

/** What a breath moves: `b` is the belly (0..1), `r` everything else (0 with reduced motion). */
const LIVE: Record<string, (b: number, r: number) => string> = {
  'ok-rise': (_, r) => `translateY(${(r * -3).toFixed(2)}px)`,
  'ok-belly': (b) => `scale(${(1 + b * 0.03).toFixed(4)}, ${(1 + b * 0.06).toFixed(4)})`,
  'ok-headrise': (_, r) => `translateY(${(r * -2.5).toFixed(2)}px)`,
  'ok-armout-l': (_, r) => `rotate(${(r * 2).toFixed(2)}deg)`,
  'ok-armout-r': (_, r) => `rotate(${(r * -2).toFixed(2)}deg)`,
  'ok-ripple': (_, r) => `scale(${(1 + r * 0.08).toFixed(4)})`,
  'ok-raft-live': (_, r) => `rotate(${(r * 1.2).toFixed(2)}deg)`,
};
const LIVE_SELECTOR = Object.keys(LIVE).map((c) => `.${c}`).join(',');

/** Writes breath and loft onto the drawing itself, so the memoised art never hears about them. Breath goes straight
    to the few groups it moves: as an inherited variable it would restyle every shape in the picture each frame. */
export function useLiveValues(ref: RefObject<Element | null>, breath: number | undefined, loft: number | undefined, reduced: boolean): void {
  const moved = useRef<Map<SVGElement, string>>(new Map()); // each group and the transform it has now
  // After every render, not only when breath changes: a new pose or partner brings new groups.
  useLayoutEffect(() => {
    // An otter drawn inside a scene's children has a breath of its own.
    const groups = breath === undefined ? [] : [...ref.current?.querySelectorAll<SVGElement>(LIVE_SELECTOR) ?? []].filter((el) => el.closest('.ok-svg') === ref.current);
    const next = new Map<SVGElement, string>();
    const b = clamp01(breath ?? 0) * (reduced ? 0.5 : 1);
    const r = reduced ? 0 : b;
    for (const el of groups) {
      const name = Object.keys(LIVE).find((c) => el.classList.contains(c));
      if (!name) continue;
      const to = LIVE[name]!(b, r);
      // Holding a breath, or a step too small to see, costs nothing.
      if (moved.current.get(el) !== to) el.style.transform = to;
      next.set(el, to);
    }
    for (const el of moved.current.keys()) if (!next.has(el)) el.style.transform = '';
    moved.current = next;
  });
  useLayoutEffect(() => {
    const style = (ref.current as SVGElement | null)?.style;
    if (loft === undefined) style?.removeProperty('--ok-l');
    else style?.setProperty('--ok-l', clamp01(loft).toFixed(3));
  }, [ref, loft]);
}

function OtterView({ profile, loading = false, ...props }: OtterProps & { profile?: OtterProfile; loading?: boolean }): ReactNode {
  const { pose = 'float', size = 120, facing = 'right', animate = true, breath, loft, sky, onTap, className } = props;
  const reduced = useReducedMotion();
  const motion = animate && !reduced;
  const svg = usePauseOffscreen<SVGSVGElement>(true);
  const squash = useRef<HTMLSpanElement | null>(null);
  useLiveValues(svg, breath, loft, reduced || !animate);

  const look = mergeLook(props.look ?? profile?.look ?? PLAIN, props.preview, props.previewLook);
  const stage = props.stage ?? profile?.stage ?? 'raftmate';
  const baby = props.keepBabyCoat ?? profile?.keepBabyCoat ?? false;
  const seed = props.memberId ?? look.bibSeed;

  const drawnFace = resolvePose(pose, props.face, stage, facing).face;
  const label = props.label ?? (profile
    ? describeOtter(profile, pose, props.face ? drawnFace : undefined, sky)
    : describeOtter({ name: 'An otter', pronouns: { subject: 'it', object: 'it', possessive: 'its' } }, POSE_TEXT[pose] ? pose : 'float', props.face ? drawnFace : undefined, sky));

  const art = (
    <svg ref={svg} className={cx('ok-svg', !onTap && className)} width={size} height={size} viewBox="0 0 240 240"
      role={onTap ? undefined : 'img'} aria-label={onTap ? undefined : label} aria-hidden={onTap ? true : undefined} focusable="false">
      <LiveArt look={look} stage={stage} keepBabyCoat={baby} pose={pose} face={props.face} facing={facing} motion={motion}
        breathing={breath !== undefined} seed={seed} px={size} sky={sky} settled={!loading} />
    </svg>
  );
  if (!onTap) return art;
  return (
    <button type="button" aria-label={label} className={cx('ok-tap', className)} onClick={() => {
      haptics.light();
      if (motion) squash.current?.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.02, 0.96)', offset: 0.45 }, { transform: 'scale(1)' }], { duration: 180, easing: 'ease-in-out' });
      onTap();
    }}>
      <span ref={squash} className="ok-tap__art">{art}</span>
    </button>
  );
}

function StoredOtter(props: OtterProps & { memberId: string }): ReactNode {
  const { profile, loading } = useOtterToDraw(props.memberId);
  return <OtterView {...props} profile={profile} loading={loading} />;
}

/** One otter, drawn from a member's saved profile or from an explicit look. */
export function Otter(props: OtterProps): ReactNode {
  return props.memberId ? <StoredOtter {...props} memberId={props.memberId} /> : <OtterView {...props} />;
}
