// Where the hundred lanterns of a coast stand: a shoreline that winds down the picture in three bends. Pure.
export interface Point { x: number; y: number }

export const SHORE = { width: 360, height: 216 } as const;
const LEFT = 42;
const RIGHT = 318;
const TOP = 42;
const GAP = 66;

function trace(): Point[] {
  const points: Point[] = [];
  const wave = (x: number, row: number): number => TOP + row * GAP + Math.sin(x / 31 + row * 2.1) * 7;
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i <= 60; i++) {
      const k = row % 2 === 0 ? i / 60 : 1 - i / 60;
      const x = LEFT + (RIGHT - LEFT) * k;
      points.push({ x, y: wave(x, row) });
    }
    if (row === 2) break;
    const side = row % 2 === 0 ? 1 : -1;
    const x = side > 0 ? RIGHT : LEFT;
    const from = wave(x, row);
    const to = wave(x, row + 1);
    for (let i = 1; i < 20; i++) {
      const a = (i / 20) * Math.PI;
      points.push({ x: x + side * Math.sin(a) * 24, y: (from + to) / 2 - (Math.cos(a) * (to - from)) / 2 });
    }
  }
  return points;
}

const LINE = trace();

/** The shore as an SVG path. */
export const SHORE_PATH = LINE.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');

/** `count` points at equal steps along the shore. */
export function shorePoints(count: number): Point[] {
  const lengths = [0];
  for (let i = 1; i < LINE.length; i++) lengths.push(lengths[i - 1]! + Math.hypot(LINE[i]!.x - LINE[i - 1]!.x, LINE[i]!.y - LINE[i - 1]!.y));
  const total = lengths[lengths.length - 1]!;
  const out: Point[] = [];
  let at = 1;
  for (let i = 0; i < count; i++) {
    const want = (total * i) / Math.max(1, count - 1);
    while (at < LINE.length - 1 && lengths[at]! < want) at++;
    const a = LINE[at - 1]!;
    const b = LINE[at]!;
    const span = lengths[at]! - lengths[at - 1]! || 1;
    const k = Math.min(1, Math.max(0, (want - lengths[at - 1]!) / span));
    out.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
  }
  return out;
}
