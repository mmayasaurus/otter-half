import { describe, expect, it } from 'vitest';
import { IN } from '../rules';
import { createDrag, type DragConfig } from './drag';

function rig(over: Partial<DragConfig> = {}) {
  const out: number[] = [];
  const drag = createDrag((c) => out.push(c), () => ({ cell: 30, width: 300, dragPerColumn: 0.8, tapSides: true, ...over }));
  /** Move in a straight line, one sample every 16 ms. */
  const line = (from: [number, number, number], to: [number, number], ms: number): number => {
    const n = Math.max(1, Math.round(ms / 16));
    for (let i = 1; i <= n; i++) {
      drag.move(1, from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n, from[2] + (ms * i) / n);
    }
    return from[2] + ms;
  };
  return { out, drag, line };
}

describe('drag anywhere', () => {
  it('turns on a tap: clockwise on the right, the other way on the left', () => {
    const { out, drag } = rig();
    drag.down(1, 200, 100, 0);
    drag.up(1, 203, 102, 100);
    drag.down(1, 40, 100, 400);
    drag.up(1, 40, 100, 480);
    expect(out).toEqual([IN.CW, IN.CCW]);
    const plain = rig({ tapSides: false });
    plain.drag.down(1, 40, 100, 0);
    plain.drag.up(1, 40, 100, 50);
    expect(plain.out).toEqual([IN.CW]);
  });

  it('does nothing for a long press', () => {
    const { out, drag } = rig();
    drag.down(1, 200, 100, 0);
    drag.up(1, 200, 100, 400);
    expect(out).toEqual([]);
  });

  it('moves one column per crossing, both ways', () => {
    const { out, drag, line } = rig();
    drag.down(1, 100, 100, 0);
    const t = line([100, 100, 0], [100 + 24 * 3 + 2, 102], 300);
    expect(out).toEqual([IN.RIGHT, IN.RIGHT, IN.RIGHT]);
    line([174, 102, t], [174 - 26, 102], 200);
    expect(out.slice(3)).toEqual([IN.LEFT]);
  });

  it('honours the distance setting', () => {
    const { out, drag, line } = rig({ dragPerColumn: 0.6 });
    drag.down(1, 100, 100, 0);
    line([100, 100, 0], [100 + 73, 100], 300);
    expect(out).toHaveLength(4);
  });

  it('steps down on a slow drag and rests the sideways output', () => {
    const { out, drag, line } = rig();
    drag.down(1, 150, 100, 0);
    const t = line([150, 100, 0], [150, 100 + 18 * 3 + 1], 600);
    expect(out).toEqual([IN.DOWN, IN.DOWN, IN.DOWN]);
    line([150, 155, t], [180, 155], 100);
    expect(out).toHaveLength(3);
    line([180, 155, t + 400], [210, 155], 200);
    expect(out.slice(3)).toEqual([IN.RIGHT]);
  });

  it('drops once on a flick, before the finger lifts, and is then spent', () => {
    const { out, drag, line } = rig();
    drag.down(1, 150, 100, 0);
    const t = line([150, 100, 0], [152, 240], 90);
    expect(out.filter((c) => c === IN.DROP)).toHaveLength(1);
    const n = out.length;
    line([152, 240, t], [250, 300], 100);
    drag.up(1, 250, 300, t + 110);
    expect(out).toHaveLength(n);
  });

  it('pockets on a swipe up', () => {
    const { out, drag, line } = rig();
    drag.down(1, 150, 300, 0);
    line([150, 300, 0], [155, 200], 150);
    expect(out).toEqual([IN.POCKET]);
  });

  it('turns when a second finger taps, and forgets a cancelled gesture', () => {
    const { out, drag } = rig();
    drag.down(1, 100, 100, 0);
    drag.down(2, 250, 100, 300);
    drag.up(2, 250, 100, 380);
    expect(out).toEqual([IN.CW]);
    drag.cancel(1);
    drag.down(1, 200, 100, 600);
    drag.cancel(1);
    expect(out).toEqual([IN.CW]);
  });
});
