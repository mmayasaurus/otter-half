// Ghost input codec (spec 4.7): (step delta, code) pairs as unsigned LEB128 varints, base64url without padding.
// Pure. No platform imports.
import type { GhostBlob, GhostCursor, InputEvent, InputLog, Seed } from '../types';

export const GHOST_MAX_BYTES = 8192;
const UINT32 = 4294967296;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const REVERSE = new Int16Array(128).fill(-1);
for (let i = 0; i < 64; i++) REVERSE[ALPHABET.charCodeAt(i)] = i;

function pushVarint(out: number[], value: number): void {
  let v = value;
  while (v >= 128) {
    out.push((v % 128) | 0x80);
    v = Math.floor(v / 128);
  }
  out.push(v);
}

function assertField(name: string, value: number): void {
  if (!Number.isInteger(value) || value < 0 || value >= UINT32) {
    throw new RangeError(`ghost ${name} must be an integer from 0 to 2^32 - 1, got ${value}`);
  }
}

export function bytesToBase64Url(bytes: ArrayLike<number>): string {
  let out = '';
  const n = bytes.length;
  for (let i = 0; i < n; i += 3) {
    const b0 = bytes[i]!;
    const b1 = i + 1 < n ? bytes[i + 1]! : 0;
    const b2 = i + 2 < n ? bytes[i + 2]! : 0;
    out += ALPHABET[b0 >> 2]! + ALPHABET[((b0 & 3) << 4) | (b1 >> 4)]!;
    if (i + 1 < n) out += ALPHABET[((b1 & 15) << 2) | (b2 >> 6)]!;
    if (i + 2 < n) out += ALPHABET[b2 & 63]!;
  }
  return out;
}

export function base64UrlToBytes(text: string): Uint8Array {
  const n = text.length;
  if (n % 4 === 1) throw new RangeError('ghost inputs: impossible base64url length');
  const bytes = new Uint8Array(Math.floor((n * 3) / 4));
  let acc = 0;
  let bits = 0;
  let at = 0;
  for (let i = 0; i < n; i++) {
    const code = text.charCodeAt(i);
    const v = code < 128 ? REVERSE[code]! : -1;
    if (v < 0) throw new RangeError(`ghost inputs: character ${i} is outside base64url`);
    acc = (acc << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes[at++] = (acc >> bits) & 0xff;
      acc &= (1 << bits) - 1;
    }
  }
  return bytes;
}

/** Decoded size in bytes of a base64url string without padding. */
export function decodedSize(packed: string): number {
  return Math.floor((packed.length * 3) / 4);
}

function encodeBytes(events: ReadonlyArray<InputEvent>): number[] {
  const out: number[] = [];
  let previous = 0;
  for (let i = 0; i < events.length; i++) {
    const { step, code } = events[i]!;
    assertField('step', step);
    assertField('code', code);
    if (step < previous) throw new RangeError(`ghost steps must not decrease (event ${i}: ${step} after ${previous})`);
    pushVarint(out, step - previous);
    pushVarint(out, code);
    previous = step;
  }
  return out;
}

/** Throws RangeError on a decreasing step and on negative or non-integer values. */
export function encodeInputs(events: ReadonlyArray<InputEvent>): string {
  return bytesToBase64Url(encodeBytes(events));
}

/** `decodeInputs('')` is `[]`; a truncated trailing varint throws RangeError. */
export function decodeInputs(packed: string): InputEvent[] {
  const bytes = base64UrlToBytes(packed);
  const events: InputEvent[] = [];
  let at = 0;
  const read = (): number => {
    let value = 0;
    let scale = 1;
    for (;;) {
      if (at >= bytes.length) throw new RangeError('ghost inputs: truncated varint');
      const byte = bytes[at++]!;
      value += (byte & 0x7f) * scale;
      if (byte < 128) break;
      scale *= 128;
      if (scale > UINT32 * 8) throw new RangeError('ghost inputs: varint too long');
    }
    if (value >= UINT32) throw new RangeError('ghost inputs: value out of range');
    return value;
  };
  let step = 0;
  while (at < bytes.length) {
    step += read();
    const code = read();
    events.push({ step, code });
  }
  return events;
}

/** Recording helper for fixed-step games. */
export function createInputLog(): InputLog {
  const bytes: number[] = [];
  let previous = 0;
  return {
    push(step: number, code: number): void {
      assertField('step', step);
      assertField('code', code);
      if (step < previous) throw new RangeError(`ghost steps must not decrease (${step} after ${previous})`);
      // Past the cap nothing more is kept: the log can no longer become a ghost.
      if (bytes.length <= GHOST_MAX_BYTES) {
        pushVarint(bytes, step - previous);
        pushVarint(bytes, code);
      }
      previous = step;
    },
    toGhost(meta: { seed: Seed; rulesVersion: number; score: number }): GhostBlob | undefined {
      if (bytes.length > GHOST_MAX_BYTES) return undefined;
      return { v: 1, seed: meta.seed, rulesVersion: meta.rulesVersion, score: meta.score, inputs: bytesToBase64Url(bytes) };
    },
  };
}

/** Playback helper: call take(step) once per simulation step, in order. */
export function ghostCursor(blob: GhostBlob): GhostCursor {
  let events: InputEvent[];
  try {
    events = decodeInputs(blob.inputs);
  } catch {
    events = [];
  }
  let at = 0;
  return {
    take(step: number): number[] {
      const due: number[] = [];
      while (at < events.length && events[at]!.step <= step) due.push(events[at++]!.code);
      return due;
    },
    done: () => at >= events.length,
    lastStep: events.length ? events[events.length - 1]!.step : 0,
  };
}

/** A ghost is storable when it is version 1 and its decoded inputs fit the cap. */
export function ghostFits(blob: GhostBlob | undefined): blob is GhostBlob {
  return !!blob && blob.v === 1 && typeof blob.inputs === 'string' && decodedSize(blob.inputs) <= GHOST_MAX_BYTES;
}
