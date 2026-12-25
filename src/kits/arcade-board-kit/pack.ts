// Packed boards: small integers bit-packed into a base64url string, so a whole shared board fits in one
// tiny synced document or channel message. Wire format PACK_FORMAT = 1 (never changes in place):
//   - each cell is written as `bitsPerCell` bits, most significant bit first, cells in index order;
//   - bit p lives in byte p >> 3 at mask 0x80 >> (p & 7); the stream is zero-padded to whole bytes;
//   - bytes are base64url (RFC 4648 section 5) without '=' padding.
// The codec is written by hand (no btoa, no binary strings) so it behaves identically everywhere.

export type BitsPerCell = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** The bit layout described above. A different layout would get a new number and new functions. */
export const PACK_FORMAT = 1;

export class PackError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PackError';
  }
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
let decodeTable: Int8Array | null = null;

function decoder(): Int8Array {
  if (!decodeTable) {
    decodeTable = new Int8Array(128).fill(-1);
    for (let i = 0; i < 64; i++) decodeTable[ALPHABET.charCodeAt(i)] = i;
  }
  return decodeTable;
}

function checkBits(bitsPerCell: number): void {
  if (!Number.isInteger(bitsPerCell) || bitsPerCell < 1 || bitsPerCell > 8) {
    throw new PackError(`bitsPerCell must be an integer from 1 to 8 (got ${String(bitsPerCell)})`);
  }
}

function checkCount(count: number): void {
  if (!Number.isInteger(count) || count < 0) {
    throw new PackError(`count must be a non-negative integer (got ${String(count)})`);
  }
}

/** Exact string length for `count` cells: ceil(ceil(count * bits / 8) * 4 / 3). */
export function packedLength(count: number, bitsPerCell: BitsPerCell): number {
  checkBits(bitsPerCell);
  checkCount(count);
  const bytes = Math.ceil((count * bitsPerCell) / 8);
  return Math.ceil((bytes * 4) / 3);
}

/**
 * Bit-pack small integers into a base64url string (no padding). Throws PackError when a value is not an
 * integer in 0 .. 2^bitsPerCell - 1.
 */
export function packCells(cells: ArrayLike<number>, bitsPerCell: BitsPerCell): string {
  checkBits(bitsPerCell);
  const count = cells.length;
  const limit = 1 << bitsPerCell;
  const bytes = new Uint8Array(Math.ceil((count * bitsPerCell) / 8));
  let p = 0;
  for (let i = 0; i < count; i++) {
    const v = cells[i] as number;
    if (!Number.isInteger(v) || v < 0 || v >= limit) {
      throw new PackError(`cell ${i} holds ${String(v)}; ${bitsPerCell}-bit cells take integers 0..${limit - 1}`);
    }
    for (let b = bitsPerCell - 1; b >= 0; b--) {
      if ((v >> b) & 1) bytes[p >> 3] = bytes[p >> 3]! | (0x80 >> (p & 7));
      p++;
    }
  }
  let out = '';
  const n = bytes.length;
  for (let i = 0; i < n; i += 3) {
    const b0 = bytes[i]!;
    const b1 = i + 1 < n ? bytes[i + 1]! : 0;
    const b2 = i + 2 < n ? bytes[i + 2]! : 0;
    out += ALPHABET[b0 >> 2]!;
    out += ALPHABET[((b0 & 3) << 4) | (b1 >> 4)]!;
    if (i + 1 < n) out += ALPHABET[((b1 & 15) << 2) | (b2 >> 6)]!;
    if (i + 2 < n) out += ALPHABET[b2 & 63]!;
  }
  return out;
}

/**
 * Inverse of packCells. Throws PackError on a character outside the alphabet or when
 * packed.length !== packedLength(count, bitsPerCell). Non-zero padding bits are ignored.
 */
export function unpackCells(packed: string, bitsPerCell: BitsPerCell, count: number): Uint8Array {
  checkBits(bitsPerCell);
  checkCount(count);
  if (typeof packed !== 'string') throw new PackError('packed board must be a string');
  const expected = packedLength(count, bitsPerCell);
  if (packed.length !== expected) {
    throw new PackError(`packed board has ${packed.length} characters; ${count} cells at ${bitsPerCell} bits need ${expected}`);
  }
  const table = decoder();
  const byteCount = Math.ceil((count * bitsPerCell) / 8);
  const bytes = new Uint8Array(byteCount);
  let acc = 0;
  let accBits = 0;
  let w = 0;
  for (let i = 0; i < packed.length; i++) {
    const code = packed.charCodeAt(i);
    const v = code < 128 ? table[code]! : -1;
    if (v < 0) throw new PackError(`character ${i} of the packed board is not base64url`);
    acc = ((acc << 6) | v) & 0xffff;
    accBits += 6;
    if (accBits >= 8) {
      accBits -= 8;
      if (w < byteCount) bytes[w++] = (acc >> accBits) & 0xff;
    }
  }
  const out = new Uint8Array(count);
  let p = 0;
  for (let i = 0; i < count; i++) {
    let v = 0;
    for (let b = 0; b < bitsPerCell; b++) {
      v = (v << 1) | ((bytes[p >> 3]! >> (7 - (p & 7))) & 1);
      p++;
    }
    out[i] = v;
  }
  return out;
}

/** Same as unpackCells but returns null instead of throwing (previews, documents from older builds). */
export function tryUnpackCells(packed: string, bitsPerCell: BitsPerCell, count: number): Uint8Array | null {
  try {
    return unpackCells(packed, bitsPerCell, count);
  } catch (err) {
    if (err instanceof PackError) return null;
    throw err;
  }
}
