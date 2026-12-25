// The built-in otter: floats on its back, head up, in the member's own fur. Drawn facing right in a 150 x 100 box;
// `facing: 'left'` mirrors it. Used until `configureHome({ otterArt })` brings richer art.
import { useId } from 'react';
import type { ReactNode } from 'react';
import { DEFAULT_OTTER_LOOK } from '@/core/ui';
import { port } from '../port';
import type { HomeFace, HomePose, OtterArtProps } from '../types';

const OTTER_ASPECT = 1.5;
const INK = '#2a1d1b';

const BODY = 'M17 70C17 53 38 47 63 47s45 6 47 21c1 15-20 24-48 24S17 86 17 70Z';
const REST = { near: 'M90 62C83 53 75 52 70 57', far: 'M84 75C75 70 66 67 61 62' };

function Arms({ pose, tone, paw }: { pose: HomePose; tone: string; paw: string }) {
  const arm = (d: string, x: number, y: number, className?: string): ReactNode => (
    <g className={className}>
      <path d={d} fill="none" stroke={tone} strokeWidth={11} strokeLinecap="round" />
      <circle cx={x} cy={y} r={5.2} fill={paw} />
    </g>
  );
  switch (pose) {
    case 'wave':
      return <>{arm(REST.far, 61, 62)}{arm('M88 62C80 49 76 37 75 24', 75, 23, 'mh-arm-wave')}</>;
    case 'hug':
      return <>{arm('M84 77C72 76 62 71 62 60', 62, 59)}{arm('M91 62C80 52 66 55 60 66', 59, 67)}</>;
    case 'cheer':
      return <>{arm('M88 62C79 50 73 38 70 26', 70, 25)}{arm('M126 60C136 50 140 40 142 28', 142, 27)}</>;
    case 'paws-up':
      return <>{arm('M90 68C84 64 84 58 89 55', 90, 54)}{arm('M124 72C136 70 138 62 132 56', 131, 55)}</>;
    case 'hold-left':
    case 'hold-right':
      return <>{arm(REST.far, 61, 62)}{arm('M108 72C122 74 134 72 145 67', 145, 67)}</>;
    case 'nap-blanket':
      return arm('M92 62C88 58 82 57 78 60', 78, 60);
    case 'sleep-kelp':
      return <>{arm('M84 74C75 70 68 68 63 65', 62, 64)}{arm('M91 63C83 57 76 57 71 61', 70, 62)}</>;
    default:
      return <>{arm(REST.far, 61, 62)}{arm(REST.near, 70, 57)}</>;
  }
}

function Face({ face, eyes }: { face: HomeFace; eyes?: string }) {
  const shut = (x: number, up: boolean): ReactNode => (
    <path d={up ? `M${x - 4.5} 45q4.5-6 9 0` : `M${x - 4.5} 43q4.5 4.5 9 0`} fill="none" stroke={INK} strokeWidth={2.3} strokeLinecap="round" />
  );
  const open = (x: number): ReactNode => (
    <>
      <circle cx={x} cy={43.5} r={3.7} fill={INK} />
      <circle cx={x + 1.3} cy={42.1} r={1.25} fill="#fff" />
    </>
  );
  const drowsy = eyes === 'sleepy' && face === 'content';
  return (
    <>
      {(face === 'happy' || face === 'tender') && (
        <g fill="#f0887c" opacity={0.5}>
          <ellipse cx={95.5} cy={51.5} rx={4.2} ry={2.6} />
          <ellipse cx={128.5} cy={51.5} rx={4.2} ry={2.6} />
        </g>
      )}
      {face === 'sleepy' ? <>{shut(102, false)}{shut(122, false)}</>
        : face === 'happy' ? <>{shut(102, true)}{shut(122, true)}</>
        : face === 'tender' || drowsy ? <>{shut(102, drowsy ? false : true)}{shut(122, drowsy ? false : true)}</>
        : face === 'cheeky' ? <>{open(102)}{shut(122, true)}</>
        : <>{open(102)}{open(122)}</>}
      <path d="M107.6 47.6c1.6-1.6 7.2-1.6 8.8 0 .8 2-2.6 4.6-4.4 4.6s-5.2-2.6-4.4-4.6Z" fill={INK} />
      {face === 'happy' ? (
        <path d="M106 54.6c2.6 1.4 9.4 1.4 12 0 .3 4.4-3 6.8-6 6.8s-6.3-2.4-6-6.8Z" fill="#8f3530" />
      ) : (
        <path d="M112 52.2v2.2M112 54.4c-1.4 2.6-5 2.6-6.2.4M112 54.4c1.4 2.6 5 2.6 6.2.4" fill="none" stroke={INK} strokeWidth={1.7} strokeLinecap="round" />
      )}
      <path d="M98 53.5l-9-1.5M98.5 56.5l-8 2M126 53.5l9-1.5M125.5 56.5l8 2" stroke={INK} strokeWidth={0.9} strokeLinecap="round" opacity={0.45} />
    </>
  );
}

function Blanket({ clip }: { clip: string }) {
  return (
    <g clipPath={`url(#${clip})`}>
      <path d="M8 58c12-14 34-15 52-12 6 12 6 34 2 50H8Z" fill="#4f9a90" />
      <path d="M20 44c-4 16-4 34 0 50M36 43c-4 16-4 34 0 52M51 43c-3 16-3 34 1 52" fill="none" stroke="#bfe3cf" strokeWidth={3} opacity={0.8} />
      <path d="M59 45c5 14 5 32 2 50" fill="none" stroke="#f6e4c0" strokeWidth={3.4} />
    </g>
  );
}

function Kelp({ clip }: { clip: string }) {
  return (
    <g clipPath={`url(#${clip})`} fill="none" strokeLinecap="round">
      <path d="M34 40c-4 18-2 40 6 58M54 40c-6 18-4 40 4 58" stroke="#3f7f55" strokeWidth={7} />
      <path d="M34 40c-4 18-2 40 6 58M54 40c-6 18-4 40 4 58" stroke="#6fae6d" strokeWidth={2} />
    </g>
  );
}

const NO_FACE: Record<HomePose, HomeFace> = {
  float: 'content', wave: 'happy', hug: 'tender', cheer: 'happy', 'paws-up': 'cheeky',
  'nap-blanket': 'sleepy', 'sleep-kelp': 'sleepy', 'hold-left': 'content', 'hold-right': 'content',
};

function useMemberLook(memberId: string | undefined) {
  const p = port();
  const me = p.useMe();
  const partner = p.usePartner();
  return (memberId === partner?.id ? partner?.otter : me?.otter) ?? DEFAULT_OTTER_LOOK;
}

export function PlainOtter({ memberId, pose, face = NO_FACE[pose], size, facing, outline, label }: OtterArtProps) {
  const look = useMemberLook(memberId);
  const clip = `mh-body-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const width = Math.round(size * OTTER_ASPECT);
  const mirror = facing === 'left' ? 'translate(150 0) scale(-1 1)' : undefined;
  const named = label ? ({ role: 'img', 'aria-label': label } as const) : ({ 'aria-hidden': true } as const);

  if (outline) {
    return (
      <svg viewBox="0 0 150 100" width={width} height={size} {...named} style={{ overflow: 'visible' }}>
        <g transform={mirror} fill="rgb(255 255 255 / 0.22)" stroke="#fffdf4" strokeWidth={2.6} strokeDasharray="6 5.5" strokeLinecap="round">
          <path d={BODY} />
          <path d="M86 44a26 23 0 1 1 52 0 26 23 0 1 1-52 0Z" />
          <path d="M87 31a6.5 6.5 0 0 1 9-7M128 24a6.5 6.5 0 0 1 9 7" fill="none" />
        </g>
      </svg>
    );
  }

  const fur = look.fur || DEFAULT_OTTER_LOOK.fur;
  const belly = look.belly || DEFAULT_OTTER_LOOK.belly;
  const shade = `color-mix(in oklab, ${fur} 84%, ${INK})`;
  const deep = `color-mix(in oklab, ${fur} 66%, ${INK})`;
  const asleep = pose === 'nap-blanket' || pose === 'sleep-kelp';
  return (
    <svg viewBox="0 0 150 100" width={width} height={size} {...named} style={{ overflow: 'visible' }}>
      <defs>
        <clipPath id={clip}>
          <path d={BODY} />
        </clipPath>
      </defs>
      <g transform={mirror}>
        <path d="M26 74C12 78 3 70 5 58" fill="none" stroke={shade} strokeWidth={10} strokeLinecap="round" />
        <ellipse cx={24} cy={51} rx={6.5} ry={10} transform="rotate(-24 24 51)" fill={shade} />
        <ellipse cx={37} cy={47} rx={6.5} ry={10} transform="rotate(-12 37 47)" fill={fur} />
        <path d="M34 42.5v5M38.5 42v5" stroke={deep} strokeWidth={1.3} strokeLinecap="round" opacity={0.6} />
        <path d={BODY} fill={fur} />
        <ellipse cx={64} cy={60} rx={38} ry={12.5} fill={belly} clipPath={`url(#${clip})`} />
        {pose === 'nap-blanket' && <Blanket clip={clip} />}
        {pose === 'sleep-kelp' && <Kelp clip={clip} />}
        <circle cx={92.5} cy={27.5} r={6.8} fill={shade} />
        <circle cx={131.5} cy={27.5} r={6.8} fill={shade} />
        <circle cx={93} cy={28.5} r={3.2} fill={belly} opacity={0.75} />
        <circle cx={131} cy={28.5} r={3.2} fill={belly} opacity={0.75} />
        <ellipse cx={112} cy={44.5} rx={26.5} ry={23} fill={fur} />
        <path d="M94 52c0-9 8-12.5 18-12.5s18 3.5 18 12.5-8 14-18 14-18-5-18-14Z" fill={belly} />
        <Face face={face} eyes={look.eyes} />
        <Arms pose={pose} tone={shade} paw={deep} />
      </g>
      {asleep && (
        <g fill="none" stroke="#fffdf4" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <path className="mh-doze" d={facing === 'left' ? 'M12 14h7l-7 8h7' : 'M131 14h7l-7 8h7'} />
          <path className="mh-doze" d={facing === 'left' ? 'M3 3h5l-5 6h5' : 'M142 3h5l-5 6h5'} />
        </g>
      )}
    </svg>
  );
}

/** Someone ashore: their float ring stays on the water with a little flag in their colour. */
export function FloatRing({ size, color }: { size: number; color: string }) {
  return (
    <svg viewBox="0 0 150 100" width={Math.round(size * OTTER_ASPECT)} height={size} aria-hidden="true" style={{ overflow: 'visible' }}>
      <path d="M75 66V20" stroke="#6b4a2f" strokeWidth={3.6} strokeLinecap="round" />
      <path d="M77 21c10-4 16 5 28 1-4 6-4 10 0 16-12 4-18-5-28-1Z" fill={color} />
      <ellipse cx={75} cy={71} rx={44} ry={17} fill="#fff6e4" />
      <g fill="none" stroke="#e56b55" strokeWidth={11}>
        <path d="M36.5 65a39 12.5 0 0 1 17-6.5M96 58.3a39 12.5 0 0 1 17.5 6.7M36.5 77.5a39 12.5 0 0 0 17 6M96 83.7a39 12.5 0 0 0 17.5-6.2" />
      </g>
      <ellipse cx={75} cy={70} rx={27} ry={8} fill="#3d8f9d" opacity={0.85} />
      <path d="M75 71v-8" stroke="#6b4a2f" strokeWidth={3.6} strokeLinecap="round" />
    </svg>
  );
}
