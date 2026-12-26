// The couple's own otters, from the Otter Kit. Loaded on demand: the touch host runs on every screen and must stay
// light, so only the Float itself waits for the art.
import { lazy, memo, Suspense } from 'react';
import type { ComponentType } from 'react';
import { PlainOtter } from '../sections/PlainOtter';
import { report } from '../touch/sendTouch';
import { playBuiltInCall } from '../touch/touchSound';
import type { OtterArt, OtterArtProps } from '../types';

type Kit = typeof import('@/kits/pet-otter-kit');
let kit: Kit | null = null;

async function loadKit(): Promise<Kit> {
  kit ??= await import('@/kits/pet-otter-kit');
  return kit;
}

const BOX = 1.5; // the Float lays otters out in a box half as wide again as it is tall
const DRAWN = 1.5; // the kit draws in a square with air around the otter

const Drawn = lazy(async (): Promise<{ default: ComponentType<OtterArtProps> }> => {
  let Otter: Kit['Otter'];
  try {
    ({ Otter } = await loadKit());
  } catch (err) {
    report('otter art')(err);
    return { default: PlainOtter };
  }
  return {
    default: memo(function CoveOtter({ memberId, pose, face, size, facing, animate, label, onTap }: OtterArtProps) {
      const side = Math.round(size * DRAWN);
      return (
        <div className="flex items-end justify-center" style={{ width: size * BOX, height: size }}>
          <Otter memberId={memberId} pose={pose} face={face} size={side} facing={facing} animate={animate} label={label} onTap={onTap} className="shrink-0" />
        </div>
      );
    }),
  };
});

export const coveArt: OtterArt = {
  Otter(props) {
    if (props.outline) return <PlainOtter {...props} />; // nobody to draw yet
    return (
      <Suspense fallback={<div style={{ width: props.size * BOX, height: props.size }} />}>
        <Drawn {...props} />
      </Suspense>
    );
  },
  playCall(call, o) {
    if (kit) kit.playOtterCall(call, o);
    else {
      // never late: the plain call now, the otter's own voice from the next one on
      playBuiltInCall(call, o?.volume ?? 1);
      loadKit().catch(report('otter calls'));
    }
  },
};
