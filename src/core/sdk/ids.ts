// Time-sortable unique ids. 9 chars of base-36 milliseconds followed by 9 chars of base-36 randomness:
// plain string comparison orders them by creation time (to the millisecond) on every device, and ids made
// on one device are strictly increasing even within the same millisecond or when the clock steps back.

const TIME_CHARS = 9; // 36^9 ms ≈ year 5188
const RAND_CHARS = 9; // 36^9 ≈ 1.0e14 ≈ 46 bits
const RAND_SPACE = 36 ** RAND_CHARS;
const TIME_SPACE = 36 ** TIME_CHARS;

export interface IdGenerator {
  (): string;
}

function defaultRandom(): number {
  const c = globalThis.crypto;
  if (c?.getRandomValues) {
    const buf = new Uint32Array(2);
    c.getRandomValues(buf);
    // 53 random bits → [0, 1)
    return ((buf[0]! >>> 5) * 67108864 + (buf[1]! >>> 6)) / 9007199254740992;
  }
  return Math.random();
}

/**
 * Creates an id generator. `clock` returns epoch milliseconds (use the server-synchronised clock so both
 * phones agree on order); `random` returns a number in [0, 1).
 */
export function createIdGenerator(clock: () => number, random: () => number = defaultRandom): IdGenerator {
  let lastTime = -1;
  let lastRand = 0;
  return function newId(): string {
    let time = Math.floor(clock());
    if (!Number.isFinite(time) || time < 0) time = 0;
    if (time > lastTime) {
      lastTime = time;
      // leave headroom so same-millisecond increments practically never overflow
      lastRand = Math.floor(random() * (RAND_SPACE / 2));
    } else {
      lastRand += 1;
      if (lastRand >= RAND_SPACE) {
        lastRand = 0;
        lastTime += 1;
      }
    }
    const t = (lastTime % TIME_SPACE).toString(36).padStart(TIME_CHARS, '0');
    const r = lastRand.toString(36).padStart(RAND_CHARS, '0');
    return t + r;
  };
}

/** The millisecond timestamp encoded in an id made by newId() (NaN if it is not such an id). */
export function idTime(id: string): number {
  if (id.length < TIME_CHARS) return NaN;
  const head = id.slice(0, TIME_CHARS);
  return /^[0-9a-z]+$/.test(head) ? parseInt(head, 36) : NaN;
}

/** Plain code-unit string comparison: the one ordering both phones use for document ids. */
export function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** A random string of `length` chars from [A-Za-z0-9] made with the platform CSPRNG. */
export function randomToken(length: number): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const out: string[] = [];
  const buf = new Uint8Array(length * 2);
  while (out.length < length) {
    globalThis.crypto.getRandomValues(buf);
    for (const byte of buf) {
      // rejection sampling keeps the distribution uniform (62 * 4 = 248)
      if (byte < 248 && out.length < length) out.push(alphabet[byte % 62]!);
    }
  }
  return out.join('');
}
