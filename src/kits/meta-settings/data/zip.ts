// A store-only ZIP writer (spec 4.7, step 5): no compression, CRC-32, UTF-8 names. Pure apart from Blob.
// Finished entries are kept as Blobs, which browsers may page out, so photos are never all in memory at once.

const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

/** CRC-32 (IEEE 802.3), as an unsigned number. */
export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** MS-DOS date and time words (two-second steps, years from 1980), read from the date's local clock. */
export function dosTime(d: Date): { date: number; time: number } {
  const year = Math.min(2107, Math.max(1980, d.getFullYear()));
  return {
    date: ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
  };
}

interface Entry {
  name: Uint8Array<ArrayBuffer>;
  flags: number;
  crc: number;
  size: number;
  offset: number;
}

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
/** General purpose bit 11: the name is UTF-8. */
const UTF8 = 0x0800;
const VERSION = 20;
/** The plain "archive" file attribute. */
const ATTR = 0x20;

/** What one classic (non-ZIP64) archive may hold; the export stops well before the format's own ceiling. */
export const ZIP_MAX_ENTRIES = 65_535;
export const ZIP_MAX_BYTES = 0xffffffff;

export class ZipWriter {
  private readonly parts: Blob[] = [];
  private readonly entries: Entry[] = [];
  private readonly stamp: { date: number; time: number };
  private offset = 0;

  constructor(at: Date) {
    this.stamp = dosTime(at);
  }

  /** Bytes written so far. */
  get size(): number {
    return this.offset;
  }

  add(name: string, bytes: Uint8Array<ArrayBuffer>): void {
    if (this.entries.length >= ZIP_MAX_ENTRIES) throw new RangeError('too many files for one archive');
    const encoded = new TextEncoder().encode(name);
    const flags = encoded.length === name.length ? 0 : UTF8;
    if (this.offset + 30 + encoded.length + bytes.length > ZIP_MAX_BYTES) throw new RangeError('archive too large');
    const entry: Entry = { name: encoded, flags, crc: crc32(bytes), size: bytes.length, offset: this.offset };
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, LOCAL, true);
    head.setUint16(4, VERSION, true);
    this.common(head, 6, entry);
    this.parts.push(new Blob([head.buffer, encoded, bytes]));
    this.entries.push(entry);
    this.offset += 30 + encoded.length + bytes.length;
  }

  finish(): Blob {
    const tail: BlobPart[] = [];
    let size = 0;
    for (const e of this.entries) {
      const row = new DataView(new ArrayBuffer(46));
      row.setUint32(0, CENTRAL, true);
      row.setUint16(4, VERSION, true);
      row.setUint16(6, VERSION, true);
      this.common(row, 8, e);
      row.setUint32(38, ATTR, true);
      row.setUint32(42, e.offset, true);
      tail.push(row.buffer, e.name);
      size += 46 + e.name.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, END, true);
    end.setUint16(8, this.entries.length, true);
    end.setUint16(10, this.entries.length, true);
    end.setUint32(12, size, true);
    end.setUint32(16, this.offset, true);
    return new Blob([...this.parts, ...tail, end.buffer], { type: 'application/zip' });
  }

  /** The 22 bytes both headers share: flags, method (0 = stored), time, date, crc, sizes, name and extra length. */
  private common(view: DataView, at: number, e: Entry): void {
    view.setUint16(at, e.flags, true);
    view.setUint16(at + 2, 0, true);
    view.setUint16(at + 4, this.stamp.time, true);
    view.setUint16(at + 6, this.stamp.date, true);
    view.setUint32(at + 8, e.crc, true);
    view.setUint32(at + 12, e.size, true);
    view.setUint32(at + 16, e.size, true);
    view.setUint16(at + 20, e.name.length, true);
  }
}
