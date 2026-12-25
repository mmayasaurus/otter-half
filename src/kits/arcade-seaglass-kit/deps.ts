// The only file of the pure engine that knows about arcade-board-kit. The engine, bot, codec and level files
// need just two types and the packed-board codec from it; everything else the board kit offers is used by ui/.
//
// While the board kit's public entry is still being written this file carries a local implementation of the
// packed-board wire format (board kit spec 4.2, PACK_FORMAT 1). The format is pinned by test vectors on both
// sides, so the two are interchangeable; see README "Deviations".
export interface GridSize { cols: number; rows: number; }
export type SeaTokenId = 'amber' | 'teal' | 'coral' | 'violet' | 'moss' | 'pearl' | 'cobalt' | 'rose' | 'slate' | 'sun';
export type BitsPerCell = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const REVERSE = new Int8Array(128).fill(-1);
for (let i = 0; i < 64; i++) REVERSE[ALPHABET.charCodeAt(i)] = i;

export class SgPackError extends Error {
  constructor(message: string) { super(message); this.name = 'SgPackError'; }
}

function packedLength(count: number, bits: number): number {
  return Math.ceil((Math.ceil((count * bits) / 8) * 4) / 3);
}

/** Bit-pack small integers, most significant bit first, into base64url without padding. */
export function packCells(cells: ArrayLike<number>, bitsPerCell: BitsPerCell): string {
  const count = cells.length;
  const bytes = new Uint8Array(Math.ceil((count * bitsPerCell) / 8));
  const limit = 1 << bitsPerCell;
  let p = 0;
  for (let i = 0; i < count; i++) {
    const v = cells[i];
    if (!Number.isInteger(v) || v < 0 || v >= limit) throw new SgPackError(`cell ${i} holds ${v}, outside 0..${limit - 1}`);
    for (let bit = bitsPerCell - 1; bit >= 0; bit--, p++) {
      if ((v >> bit) & 1) bytes[p >> 3] |= 0x80 >> (p & 7);
    }
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += ALPHABET[b0 >> 2] + ALPHABET[((b0 & 3) << 4) | (b1 >> 4)];
    if (i + 1 < bytes.length) out += ALPHABET[((b1 & 15) << 2) | (b2 >> 6)];
    if (i + 2 < bytes.length) out += ALPHABET[b2 & 63];
  }
  return out;
}

/** Inverse of packCells. Throws on a bad length or a character outside the alphabet. */
export function unpackCells(packed: string, bitsPerCell: BitsPerCell, count: number): Uint8Array {
  if (packed.length !== packedLength(count, bitsPerCell)) {
    throw new SgPackError(`expected ${packedLength(count, bitsPerCell)} characters, got ${packed.length}`);
  }
  const bytes = new Uint8Array(Math.ceil((count * bitsPerCell) / 8));
  let acc = 0;
  let accBits = 0;
  let at = 0;
  for (let i = 0; i < packed.length; i++) {
    const code = packed.charCodeAt(i);
    const v = code < 128 ? REVERSE[code] : -1;
    if (v < 0) throw new SgPackError(`character ${i} is outside the base64url alphabet`);
    acc = (acc << 6) | v;
    accBits += 6;
    if (accBits >= 8) {
      accBits -= 8;
      if (at < bytes.length) bytes[at++] = (acc >> accBits) & 0xff;
      acc &= (1 << accBits) - 1;
    }
  }
  const out = new Uint8Array(count);
  let p = 0;
  for (let i = 0; i < count; i++) {
    let v = 0;
    for (let bit = 0; bit < bitsPerCell; bit++, p++) {
      v = (v << 1) | ((bytes[p >> 3] >> (7 - (p & 7))) & 1);
    }
    out[i] = v;
  }
  return out;
}
