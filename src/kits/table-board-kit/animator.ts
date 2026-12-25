import { createElement, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import type { Comfort } from '@/kits/table-core-kit';
import { attachNearby } from './connect';
import { AnimatorController, bind } from './controller';
import type { BoardAnimator } from './types';

function AnimatorLayer({ controller }: { controller: AnimatorController }): ReactElement {
  const ref = useRef<HTMLSpanElement>(null);
  // An ordinary effect: by then every board of this commit has registered itself.
  useEffect(() => (ref.current ? attachNearby(ref.current, controller) : undefined), [controller]);
  return createElement('span', { ref, hidden: true, 'aria-hidden': true, 'data-tb-layer': '' });
}

function create(): [AnimatorController, BoardAnimator] {
  const c = new AnimatorController();
  const face: BoardAnimator = {
    run: (a, o) => c.run(a, o),
    skip: () => c.skip(),
    release: () => c.release(),
    get busy() {
      return c.isBusy();
    },
    layer: createElement(AnimatorLayer, { controller: c }),
  };
  return [c, bind(face, c)];
}

/**
 * Animates the pieces of one board. Pass the result as `<Board anim>` (or render `anim.layer`), and `until: p.playing`
 * so the last frame is held exactly until the shell moves on. The returned object never changes identity.
 */
export function useBoardAnimator(speed: Comfort['speed'], o: { until?: unknown } = {}): BoardAnimator {
  const [[controller, face]] = useState(create);
  const reduced = useReducedMotion();
  const { until } = o;
  useLayoutEffect(() => {
    controller.speed = speed;
    controller.reduced = reduced;
  }, [controller, speed, reduced]);
  useLayoutEffect(() => controller.setUntil(until), [controller, until]);
  useEffect(() => () => controller.release(), [controller]);
  useSyncExternalStore(controller.subscribe, controller.isBusy, controller.isBusy);
  return face;
}
