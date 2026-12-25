// The ten sea-token glyphs: single-colour fill paths in a 100 x 100 box, centred on (50, 50) and fitting
// inside a circle of radius 37. The same path string feeds the canvas sprites (Path2D) and the SVG icon,
// so a token looks identical in a game and in a how-to line. Every silhouette is distinct in OUTLINE, not
// only in interior detail, and has no feature thinner than about 7 units (they must read at 11 px).
// All sub-paths wind clockwise (holes counter-clockwise) so the default non-zero fill rule is correct.

export type SeaGlyph = 'drop' | 'wave' | 'branch' | 'star' | 'leaf' | 'ring' | 'fish' | 'fan' | 'pebble' | 'sun';

function n(v: number): string {
  const r = Math.round(v * 10) / 10;
  return Object.is(r, -0) ? '0' : String(r);
}

/** A stroke with round ends as a filled outline (clockwise). */
function capsule(ax: number, ay: number, bx: number, by: number, width: number): string {
  const r = width / 2;
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * r;
  const ny = (dx / len) * r;
  return (
    `M${n(ax - nx)} ${n(ay - ny)} L${n(bx - nx)} ${n(by - ny)} A${n(r)} ${n(r)} 0 0 1 ${n(bx + nx)} ${n(by + ny)} ` +
    `L${n(ax + nx)} ${n(ay + ny)} A${n(r)} ${n(r)} 0 0 1 ${n(ax - nx)} ${n(ay - ny)} Z`
  );
}

/** Five points, first point up, outer radius 36, inner radius 17, corners rounded by 3. */
function starPath(): string {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? 36 : 17;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push([50 + radius * Math.cos(a), 51 + radius * Math.sin(a)]);
  }
  const round = 3;
  let d = '';
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[(i + pts.length - 1) % pts.length]!;
    const cur = pts[i]!;
    const next = pts[(i + 1) % pts.length]!;
    const inLen = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
    const outLen = Math.hypot(next[0] - cur[0], next[1] - cur[1]);
    const ax = cur[0] + ((prev[0] - cur[0]) / inLen) * round;
    const ay = cur[1] + ((prev[1] - cur[1]) / inLen) * round;
    const bx = cur[0] + ((next[0] - cur[0]) / outLen) * round;
    const by = cur[1] + ((next[1] - cur[1]) / outLen) * round;
    d += `${i === 0 ? 'M' : 'L'}${n(ax)} ${n(ay)} Q${n(cur[0])} ${n(cur[1])} ${n(bx)} ${n(by)} `;
  }
  return d + 'Z';
}

/** A disc of radius 15 plus eight triangular rays every 45 degrees (base 13 wide at radius 20, tip at 36). */
function sunPath(): string {
  let d = 'M50 35 A15 15 0 1 1 50 65 A15 15 0 1 1 50 35 Z';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const bx = 50 + ux * 20;
    const by = 50 + uy * 20;
    // base corners perpendicular to the ray; order chosen so the triangle is clockwise on screen
    d += ` M${n(bx + uy * 6.5)} ${n(by - ux * 6.5)} L${n(50 + ux * 36)} ${n(50 + uy * 36)} L${n(bx - uy * 6.5)} ${n(by + ux * 6.5)} Z`;
  }
  return d;
}

/** Two stacked bands, each 60 wide and 12 thick, one full sine period of amplitude 8, at y = 38 and y = 62. */
function wavePath(): string {
  const band = (cy: number): string => {
    const steps = 20;
    const top: string[] = [];
    const bottom: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = 20 + 60 * t;
      const y = cy - 8 * Math.sin(t * Math.PI * 2);
      const slope = (-8 * Math.cos(t * Math.PI * 2) * Math.PI * 2) / 60;
      const len = Math.hypot(1, slope);
      const nx = (-slope / len) * 6;
      const ny = (1 / len) * 6;
      top.push(`${n(x - nx)} ${n(y - ny)}`);
      bottom.push(`${n(x + nx)} ${n(y + ny)}`);
    }
    return `M${top.join(' L')} L${bottom.reverse().join(' L')} Z`;
  };
  return `${band(38)} ${band(62)}`;
}

/** A Y of driftwood coral: trunk, two arms and one short twig, every end rounded. */
function branchPath(): string {
  return [
    capsule(50, 80, 50, 52, 12),
    capsule(50, 53, 31, 25, 11.5),
    capsule(50, 53, 69, 25, 11.5),
    capsule(51, 68, 74, 52, 10),
  ].join(' ');
}

const PATHS: Record<SeaGlyph, string> = {
  drop: 'M50 12 C50 12 22 44 22 60 A28 28 0 0 0 78 60 C78 44 50 12 50 12 Z',
  ring: 'M50 16 A34 34 0 1 1 50 84 A34 34 0 1 1 50 16 Z M50 34 A16 16 0 1 0 50 66 A16 16 0 1 0 50 34 Z',
  pebble:
    'M50 14 Q54 14 57 18 L83 46 Q86 50 83 54 L57 82 Q54 86 50 86 Q46 86 43 82 L17 54 Q14 50 17 46 L43 18 Q46 14 50 14 Z',
  leaf: 'M27 77 Q22 31 74 23 Q78 69 27 77 Z',
  fish: 'M14 50 A25 17 0 1 1 64 50 A25 17 0 1 1 14 50 Z M57 50 L81 31 Q76 50 81 69 Z',
  fan: 'M50 84 L16 44 A36 36 0 0 1 84 44 Z',
  star: starPath(),
  sun: sunPath(),
  wave: wavePath(),
  branch: branchPath(),
};

/** SVG path data for each glyph (100 x 100 box). Frozen. */
export const GLYPH_PATHS: Readonly<Record<SeaGlyph, string>> = Object.freeze(PATHS);
