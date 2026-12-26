import { describe, expect, it } from 'vitest';
import { layoutScene, screenRowY, type Box, type SceneWants } from './layout';

const want: SceneWants = { previews: 3, bag: true, gauge: true, echo: false, pane: 0, rail: false, mirrored: false, label: 11 };
const PADS = 148;
const HUD = 48;

function parts(s: ReturnType<typeof layoutScene>): Box[] {
  return [s.pane, s.next, s.pocket, s.echo, s.bag, s.gauge].filter((b): b is Box => !!b);
}

describe('the play layout', () => {
  const cases: Array<[string, number, number, Partial<SceneWants>]> = [
    ['360x640 drag', 360, 640 - HUD, {}],
    ['360x640 pads', 360, 640 - HUD - PADS, {}],
    ['360x640 pads, echo and strip', 360, 640 - HUD - PADS - 32, { echo: true }],
    ['360x640 duel with pads', 360, 640 - HUD - PADS, { pane: 150, bag: false, rail: true, previews: 1 }],
    ['390x844 drag, echo', 390, 844 - HUD, { echo: true }],
    ['390x844 pads, mirrored', 390, 844 - HUD - PADS, { mirrored: true }],
    ['430x932 drag', 430, 932 - HUD, {}],
    ['390x844 big text', 390, 844 - HUD - PADS, { label: 22 }],
  ];
  it.each(cases)('fits everything at %s', (_name, w, h, over) => {
    const s = layoutScene(w, h, { ...want, ...over });
    expect(s.board.cell).toBeGreaterThanOrEqual(24);
    expect(s.side.w).toBeGreaterThanOrEqual(64);
    expect(s.pocket.w).toBeGreaterThanOrEqual(56);
    expect(s.pocket.h).toBeGreaterThanOrEqual(56);
    // Inside the surface, the frame included.
    expect(s.board.x - 10).toBeGreaterThanOrEqual(0);
    expect(s.board.x + s.board.w + 10).toBeLessThanOrEqual(w);
    expect(s.board.y + s.board.h + 10).toBeLessThanOrEqual(h + 0.5);
    let y = -Infinity;
    for (const box of parts(s)) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.w).toBeLessThanOrEqual(w);
      expect(box.y).toBeGreaterThanOrEqual(y);
      expect(box.y + box.h).toBeLessThanOrEqual(h + 0.5);
      y = box.y + box.h;
    }
  });

  it('mirrors the side column', () => {
    expect(layoutScene(390, 700, want).side.x).toBeGreaterThan(layoutScene(390, 700, want).board.x);
    expect(layoutScene(390, 700, { ...want, mirrored: true }).side.x).toBeLessThan(layoutScene(390, 700, { ...want, mirrored: true }).board.x);
  });

  it('leaves the NEXT card out when there is nothing to show', () => {
    const s = layoutScene(360, 420, { ...want, previews: 0, bag: false, gauge: false });
    expect(s.next).toBeNull();
    expect(s.pocket.y).toBe(s.side.y);
  });

  it('hides the bag tray before the echo well', () => {
    const tight = layoutScene(360, 412, { ...want, echo: true, previews: 1 });
    expect(tight.echo).not.toBeNull();
    expect(tight.bag).toBeNull();
  });

  it('puts screen row 13 under the rope and row 0 on the water bed', () => {
    const { board } = layoutScene(390, 700, want);
    expect(screenRowY(board, 13)).toBe(board.y + board.cell);
    expect(screenRowY(board, 0) + board.cell).toBeCloseTo(board.y + board.h - board.cell);
  });
});
