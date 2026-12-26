// The lantern, drawn in code: paper, ribs, a small flame. Also the two otters who hold its cord.
import type { ReactElement } from 'react';
import type { Member } from '@/core/sdk';
import { useReducedMotion } from '@/core/fx';
import { DEFAULT_OTTER_LOOK, OtterAvatar, cx } from '@/core/ui';
import type { OtterMood } from '@/core/ui';
import '../decks.css';

/** 'catch' = the flame takes · 'out' = blown out, with smoke · 'fade' = it simply goes, after a quiet evening. */
export type LanternMoment = 'catch' | 'out' | 'fade';

export function Lantern({ lit = true, moment, size = 72 }: { lit?: boolean; moment?: LanternMoment; size?: number }): ReactElement {
  const still = useReducedMotion();
  // While it goes out, the flame is still there to be seen going.
  const flame = lit || (!still && moment !== undefined);
  return (
    <span className="dk-lantern" data-lit={lit} data-moment={moment} data-still={still} aria-hidden="true">
      <span className="dk-lantern__glow" />
      <svg className="dk-lantern__svg" width={size} height={(size * 100) / 72} viewBox="0 0 72 100">
        <path className="dk-loop" d="M28 13q8-13 16 0" />
        <path className="dk-paper" d="M22 17h28c13 8 17 18 17 28s-4 21-17 29H22C9 66 5 55 5 45s4-20 17-28Z" />
        <ellipse className="dk-heart-light" cx="36" cy="50" rx="17" ry="20" />
        <path className="dk-rib" d="M10 32q26 7 52 0M5.5 45q30.5 8 61 0M9 58q27 7 54 0M26 18q-8 27 0 55M46 18q8 27 0 55" />
        {flame && <Flame x={36} y={62} />}
        {!flame && <path className="dk-wick" d="M36 64v-8" />}
        <path className="dk-smoke" d="M36 50q-8-10 0-19t0-19 4-20" />
        <rect className="dk-cap" x="19" y="12" width="34" height="7" rx="3.5" />
        <rect className="dk-cap" x="19" y="72" width="34" height="7" rx="3.5" />
        <path className="dk-tassel" d="M36 80v12M31 81v7M41 81v7" />
      </svg>
    </span>
  );
}

function Flame({ x, y }: { x: number; y: number }): ReactElement {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="dk-flame">
        <path className="dk-flame__outer" d="M0-25C2-17 9-13 9-6 9-1 5 2 0 2S-9-1-9-6C-9-13-3-16 0-25Z" />
        <path className="dk-flame__inner" d="M0-13c1 4 4.5 6 4.5 9.5C4.5-1 2.5 1 0 1s-4.5-2-4.5-4.5C-4.5-7-1-9 0-13Z" />
      </g>
    </g>
  );
}

/** Just the flame, for the row that says whose turn it is. */
export function LooseFlame(): ReactElement {
  return <svg width="28" height="30" viewBox="-14 -27 28 30" aria-hidden="true"><Flame x={0} y={0} /></svg>;
}

type Look = Pick<Member, 'otter'> | null;

/** Both otters, one cord, one lantern. Without a partner the other end is held by a stranger's silhouette of an otter. */
export function LanternScene({ me, partner, lit = true, moment, mood = 'happy', size = 92 }: {
  me: Look; partner: Look; lit?: boolean; moment?: LanternMoment; mood?: OtterMood; size?: number;
}): ReactElement {
  return (
    <div className="dk-scene" aria-hidden="true">
      <svg className="dk-scene__cord" viewBox="0 0 300 168" preserveAspectRatio="none">
        <path d="M84 134C70 40 100 14 150 25M216 134C230 40 200 14 150 25" />
      </svg>
      <span className="dk-scene__lantern"><Lantern lit={lit} moment={moment} size={76} /></span>
      <span className="dk-scene__otter" data-side="left"><OtterAvatar look={me?.otter} size={size} mood={mood} /></span>
      <span className="dk-scene__otter" data-side="right"><OtterAvatar look={partner?.otter} size={size} mood={mood} className={partner ? undefined : 'opacity-60'} /></span>
      <span className="dk-scene__paw" data-side="left" style={{ background: (me?.otter ?? DEFAULT_OTTER_LOOK).fur }} />
      <span className={cx('dk-scene__paw', !partner && 'opacity-60')} data-side="right" style={{ background: (partner?.otter ?? DEFAULT_OTTER_LOOK).fur }} />
    </div>
  );
}
