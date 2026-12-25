// Colour helpers for item art. Pure.

function parse(hex: string): [number, number, number] {
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = Number.parseInt(h, 16);
  if (h.length !== 6 || Number.isNaN(n)) return [128, 128, 128];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Linear mix of two hex colours: t = 0 gives `a`, t = 1 gives `b`. Returns '#RRGGBB'. */
export function mix(hexA: string, hexB: string, t: number): string {
  const k = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
  const a = parse(hexA);
  const b = parse(hexB);
  const out = a.map((v, i) => Math.round(v + ((b[i] ?? v) - v) * k));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

export function isHex(value: unknown): value is string {
  return typeof value === 'string' && /^#?[0-9a-fA-F]{6}$/.test(value.trim());
}

export function normHex(value: string): string {
  const v = value.trim();
  return (v.startsWith('#') ? v : `#${v}`).toUpperCase();
}
