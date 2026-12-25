// Canvas Kit — the compact drawing format: delta + varint + base64url, plus the FNV-1a checksum.
//
//   byte    version = 1
//   byte    flags: bit 0 = aspect is 0.8, bit 1 = timed; other bits 0
//   varint  ms                               (timed only)
//   varint  stroke count
//   per stroke:
//     byte    color (bits 0–2) | width (bits 3–4) | erase (bit 5)
//     varint  point count n (>= 1)
//     varint  t − previous stroke's t        (timed only; the first stroke stores t)
//     varint  x0, varint y0
//     n − 1 times:  varint zigzag(dx), varint zigzag(dy), varint dt (timed only)
import { Q_MAX, RULES } from './constants';
import { normalizeDrawing } from './drawing';
import type { Drawing, Stroke } from './types';

export class DrawingDecodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DrawingDecodeError';
  }
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const REVERSE = new Int16Array(128).fill(-1);
for (let i = 0; i < ALPHABET.length; i++) REVERSE[ALPHABET.charCodeAt(i)] = i;

/** Bytes → base64url without padding. Hand-written: no btoa, no Buffer. */
export function toBase64Url(bytes: Uint8Array, length: number = bytes.length): string {
  const parts: string[] = [];
  let chunk = '';
  let i = 0;
  for (; i + 2 < length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    chunk += ALPHABET[n >> 18] + ALPHABET[(n >> 12) & 63] + ALPHABET[(n >> 6) & 63] + ALPHABET[n & 63];
    if (chunk.length >= 8192) {
      parts.push(chunk);
      chunk = '';
    }
  }
  if (length - i === 1) {
    const n = bytes[i] << 16;
    chunk += ALPHABET[n >> 18] + ALPHABET[(n >> 12) & 63];
  } else if (length - i === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
    chunk += ALPHABET[n >> 18] + ALPHABET[(n >> 12) & 63] + ALPHABET[(n >> 6) & 63];
  }
  parts.push(chunk);
  return parts.join('');
}

/** base64url without padding → bytes. Throws DrawingDecodeError on a foreign character or an impossible length. */
export function fromBase64Url(s: string): Uint8Array {
  const len = s.length;
  const rem = len % 4;
  if (rem === 1) throw new DrawingDecodeError('Truncated drawing data');
  const out = new Uint8Array(Math.floor(len / 4) * 3 + (rem === 0 ? 0 : rem - 1));
  const at = (i: number): number => {
    const code = s.charCodeAt(i);
    const v = code < 128 ? REVERSE[code] : -1;
    if (v < 0) throw new DrawingDecodeError('Not drawing data');
    return v;
  };
  let o = 0;
  let i = 0;
  for (; i + 3 < len; i += 4) {
    const n = (at(i) << 18) | (at(i + 1) << 12) | (at(i + 2) << 6) | at(i + 3);
    out[o++] = n >> 16;
    out[o++] = (n >> 8) & 255;
    out[o++] = n & 255;
  }
  if (rem === 2) {
    const n = (at(i) << 18) | (at(i + 1) << 12);
    out[o++] = n >> 16;
  } else if (rem === 3) {
    const n = (at(i) << 18) | (at(i + 1) << 12) | (at(i + 2) << 6);
    out[o++] = n >> 16;
    out[o++] = (n >> 8) & 255;
  }
  return out;
}

export function zigzag(n: number): number {
  return ((n << 1) ^ (n >> 31)) >>> 0;
}
export function unzigzag(n: number): number {
  return (n >>> 1) ^ -(n & 1);
}

/** Growable byte sink with unsigned LEB128 varints (safe up to 2^53 − 1: no 32-bit shifts on the value). */
export class ByteWriter {
  private buf = new Uint8Array(1024);
  length = 0;
  private room(extra: number): void {
    if (this.length + extra <= this.buf.length) return;
    const next = new Uint8Array(Math.max(this.buf.length * 2, this.length + extra));
    next.set(this.buf.subarray(0, this.length));
    this.buf = next;
  }
  byte(b: number): void {
    this.room(1);
    this.buf[this.length++] = b & 255;
  }
  varint(value: number): void {
    let v = value > 0 ? Math.floor(value) : 0;
    this.room(8);
    while (v >= 128) {
      this.buf[this.length++] = (v % 128) | 128;
      v = Math.floor(v / 128);
    }
    this.buf[this.length++] = v;
  }
  toString(): string {
    return toBase64Url(this.buf, this.length);
  }
}

export class ByteReader {
  private pos = 0;
  constructor(private readonly buf: Uint8Array) {}
  get done(): boolean {
    return this.pos >= this.buf.length;
  }
  byte(): number {
    if (this.pos >= this.buf.length) throw new DrawingDecodeError('Truncated drawing data');
    return this.buf[this.pos++];
  }
  varint(): number {
    let value = 0;
    let scale = 1;
    for (let i = 0; i < 8; i++) {
      const b = this.byte();
      value += (b & 127) * scale;
      if (b < 128) return value;
      scale *= 128;
    }
    throw new DrawingDecodeError('Number too large in drawing data');
  }
}

/** Encode a drawing (normalised first). With `{ timing: false }` every t and dt is left out. */
export function encodeDrawing(d: Drawing, opts?: { timing?: boolean }): string {
  const timed = opts?.timing !== false;
  const n = normalizeDrawing(d);
  const w = new ByteWriter();
  w.byte(1);
  w.byte((n.aspect === 0.8 ? 1 : 0) | (timed ? 2 : 0));
  if (timed) w.varint(n.ms);
  w.varint(n.strokes.length);
  let prevT = 0;
  for (const s of n.strokes) {
    const p = s.pts;
    const count = p.length / 3;
    w.byte((s.color & 7) | ((s.width & 3) << 3) | (s.erase ? 32 : 0));
    w.varint(count);
    if (timed) {
      w.varint(s.t - prevT);
      prevT = s.t;
    }
    w.varint(p[0]);
    w.varint(p[1]);
    for (let i = 3; i < p.length; i += 3) {
      w.varint(zigzag(p[i] - p[i - 3]));
      w.varint(zigzag(p[i + 1] - p[i - 2]));
      if (timed) w.varint(p[i + 2]);
    }
  }
  return w.toString();
}

/** Decode a string made by encodeDrawing. Throws DrawingDecodeError on anything else. */
export function decodeDrawing(s: string): Drawing {
  if (typeof s !== 'string') throw new DrawingDecodeError('Not drawing data');
  const r = new ByteReader(fromBase64Url(s));
  const version = r.byte();
  if (version !== 1) throw new DrawingDecodeError(`Unknown drawing version ${version}`);
  const flags = r.byte();
  if ((flags & ~3) !== 0) throw new DrawingDecodeError('Unknown drawing flags');
  const timed = (flags & 2) !== 0;
  const ms = timed ? r.varint() : 0;
  const strokeCount = r.varint();
  if (strokeCount > RULES.DECODE_MAX_STROKES) throw new DrawingDecodeError('Too many strokes');
  const strokes: Stroke[] = [];
  let points = 0;
  let t = 0;
  for (let k = 0; k < strokeCount; k++) {
    const style = r.byte();
    const count = r.varint();
    if (count < 1) throw new DrawingDecodeError('A stroke without points');
    points += count;
    if (points > RULES.DECODE_MAX_POINTS) throw new DrawingDecodeError('Too many points');
    if (timed) t += r.varint();
    let x = r.varint();
    let y = r.varint();
    if (x > Q_MAX || y > Q_MAX) throw new DrawingDecodeError('A point off the page');
    const pts = new Array<number>(count * 3);
    pts[0] = x;
    pts[1] = y;
    pts[2] = 0;
    for (let i = 1; i < count; i++) {
      x += unzigzag(r.varint());
      y += unzigzag(r.varint());
      if (x < 0 || y < 0 || x > Q_MAX || y > Q_MAX) throw new DrawingDecodeError('A point off the page');
      pts[i * 3] = x;
      pts[i * 3 + 1] = y;
      pts[i * 3 + 2] = timed ? r.varint() : 0;
    }
    const stroke: Stroke = { color: style & 7, width: Math.min(2, (style >> 3) & 3), t, pts };
    if (style & 32) stroke.erase = true;
    strokes.push(stroke);
  }
  if (!r.done) throw new DrawingDecodeError('Unexpected data after the drawing');
  // Canonical form again: a string from elsewhere may carry oversized dt, a short ms or a leading eraser.
  return normalizeDrawing({ v: 1, aspect: flags & 1 ? 0.8 : 1, strokes, ms });
}

export function tryDecodeDrawing(s: string): Drawing | null {
  try {
    return decodeDrawing(s);
  } catch (err) {
    if (err instanceof DrawingDecodeError) return null;
    throw err;
  }
}

/** FNV-1a 32-bit over the UTF-16 code units of a string (encoded drawings are ASCII), unsigned. */
export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
