// Position keys: short strings that sort with plain code-unit comparison, so a row can be moved by writing
// one field on one document. Pure. Never use localeCompare on keys.
//
// key = head + fraction. The head's first character sets its length ('a' → 2 … 'z' → 27, 'Z' → 2 … 'A' → 27),
// the rest of the head and the fraction are base-62 digits, and the fraction never ends in '0'.

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const BASE = DIGITS.length;
const ZERO = DIGITS[0];
const TOP = DIGITS[BASE - 1];
const SMALLEST_HEAD = 'A' + ZERO.repeat(26);
const KEY_CHARS = /^[0-9A-Za-z]+$/;

function digit(ch: string): number {
  return DIGITS.indexOf(ch);
}

function headLength(first: string): number {
  if (first >= 'a' && first <= 'z') return first.charCodeAt(0) - 97 + 2;
  if (first >= 'A' && first <= 'Z') return 90 - first.charCodeAt(0) + 2;
  return 0;
}

function isValidKey(key: unknown): key is string {
  if (typeof key !== 'string' || key.length < 2 || !KEY_CHARS.test(key)) return false;
  const len = headLength(key[0]);
  if (len === 0 || key.length < len) return false;
  if (key === SMALLEST_HEAD) return false;
  return key.length === len || key[key.length - 1] !== ZERO;
}

function check(key: string): void {
  if (!isValidKey(key)) throw new RangeError('bad key');
}

function headOf(key: string): string {
  return key.slice(0, headLength(key[0]));
}

/** The shortest digit string strictly between fractions `a` and `b` (`b` null = no upper bound). */
function midpoint(a: string, b: string | null): string {
  if (b !== null) {
    let n = 0;
    while ((a[n] ?? ZERO) === b[n]) n++;
    if (n > 0) return b.slice(0, n) + midpoint(a.slice(n), b.slice(n));
  }
  const da = a ? digit(a[0]) : 0;
  const db = b !== null ? digit(b[0]) : BASE;
  if (db - da > 1) return DIGITS[Math.round(0.5 * (da + db))];
  if (b !== null && b.length > 1) return b.slice(0, 1);
  return DIGITS[da] + midpoint(a.slice(1), null);
}

function nextHead(head: string): string | null {
  const first = head[0];
  const digits = head.slice(1).split('');
  let carry = true;
  for (let i = digits.length - 1; carry && i >= 0; i--) {
    const d = digit(digits[i]) + 1;
    if (d === BASE) digits[i] = ZERO;
    else {
      digits[i] = DIGITS[d];
      carry = false;
    }
  }
  if (!carry) return first + digits.join('');
  if (first === 'Z') return 'a' + ZERO;
  if (first === 'z') return null;
  const up = String.fromCharCode(first.charCodeAt(0) + 1);
  if (up > 'a') digits.push(ZERO);
  else digits.pop();
  return up + digits.join('');
}

function prevHead(head: string): string | null {
  const first = head[0];
  const digits = head.slice(1).split('');
  let borrow = true;
  for (let i = digits.length - 1; borrow && i >= 0; i--) {
    const d = digit(digits[i]) - 1;
    if (d === -1) digits[i] = TOP;
    else {
      digits[i] = DIGITS[d];
      borrow = false;
    }
  }
  if (!borrow) return first + digits.join('');
  if (first === 'a') return 'Z' + TOP;
  if (first === 'A') return null;
  const down = String.fromCharCode(first.charCodeAt(0) - 1);
  if (down < 'Z') digits.push(TOP);
  else digits.pop();
  return down + digits.join('');
}

/** A key strictly between `a` and `b`; null = open end. Throws RangeError for a malformed key or a >= b. */
export function keyBetween(a: string | null, b: string | null): string {
  if (a !== null) check(a);
  if (b !== null) check(b);
  if (a !== null && b !== null && a >= b) throw new RangeError('keys out of order');
  if (a === null) {
    if (b === null) return 'a' + ZERO;
    const hb = headOf(b);
    if (hb.length < b.length) return hb === SMALLEST_HEAD ? hb + midpoint('', b.slice(hb.length)) : hb;
    const prev = prevHead(hb);
    if (prev === null) throw new RangeError('no key below');
    return prev === SMALLEST_HEAD ? prev + midpoint('', null) : prev;
  }
  const ha = headOf(a);
  const fa = a.slice(ha.length);
  if (b === null) {
    const next = nextHead(ha);
    return next === null ? ha + midpoint(fa, null) : next;
  }
  const hb = headOf(b);
  if (ha === hb) return ha + midpoint(fa, b.slice(hb.length));
  const next = nextHead(ha);
  if (next !== null && next < b) return next;
  return ha + midpoint(fa, null);
}

/** `n` ascending keys strictly between `a` and `b`. Closed ranges split at the midpoint so keys stay short. */
export function keysBetween(a: string | null, b: string | null, n: number): string[] {
  if (!Number.isInteger(n) || n < 0) throw new RangeError('bad count');
  if (a !== null) check(a);
  if (b !== null) check(b);
  if (a !== null && b !== null && a >= b) throw new RangeError('keys out of order');
  if (n === 0) return [];
  if (n === 1) return [keyBetween(a, b)];
  if (b === null) {
    const out: string[] = [];
    let last = a;
    for (let i = 0; i < n; i++) {
      last = keyBetween(last, null);
      out.push(last);
    }
    return out;
  }
  if (a === null) {
    const out: string[] = [];
    let first: string = b;
    for (let i = 0; i < n; i++) {
      first = keyBetween(null, first);
      out.push(first);
    }
    return out.reverse();
  }
  const mid = Math.floor(n / 2);
  const c = keyBetween(a, b);
  return [...keysBetween(a, c, mid), c, ...keysBetween(c, b, n - mid - 1)];
}

function cmp(x: string, y: string): number {
  return x < y ? -1 : x > y ? 1 : 0;
}

/** By `pos` (code units), then by `id`. A missing or malformed `pos` sorts after every valid one, by id. */
export function comparePos(x: { id: string; pos?: string }, y: { id: string; pos?: string }): number {
  const xv = isValidKey(x.pos);
  const yv = isValidKey(y.pos);
  if (xv && yv) return cmp(x.pos as string, y.pos as string) || cmp(x.id, y.id);
  if (xv !== yv) return xv ? -1 : 1;
  return cmp(x.id, y.id);
}

/** A new array in display order. */
export function sortByPos<T extends { id: string; pos?: string }>(rows: readonly T[]): T[] {
  return [...rows].sort(comparePos);
}

/**
 * Keys for `count` rows inserted before `sorted[index]`, where `sorted` is the display order without the rows
 * being inserted or moved. `fixes` is non-empty only when the drop point sits inside a group of equal keys.
 */
export function keyAt(
  sorted: readonly { id: string; pos: string }[],
  index: number,
  count = 1,
): { keys: string[]; fixes: { id: string; pos: string }[] } {
  if (!Number.isInteger(index) || index < 0 || index > sorted.length) throw new RangeError('bad index');
  if (!Number.isInteger(count) || count < 0) throw new RangeError('bad count');
  for (let i = 0; i < sorted.length; i++) {
    check(sorted[i].pos);
    if (i > 0 && sorted[i - 1].pos > sorted[i].pos) throw new RangeError('rows not sorted');
  }
  const lower = index > 0 ? sorted[index - 1].pos : null;
  const upper = index < sorted.length ? sorted[index].pos : null;
  if (lower === null || upper === null || lower !== upper) return { keys: keysBetween(lower, upper, count), fixes: [] };
  let j = index;
  while (j < sorted.length && sorted[j].pos === lower) j++;
  const ceiling = j < sorted.length ? sorted[j].pos : null;
  const fresh = keysBetween(lower, ceiling, count + (j - index));
  const fixes: { id: string; pos: string }[] = [];
  for (let i = index; i < j; i++) fixes.push({ id: sorted[i].id, pos: fresh[count + (i - index)] });
  return { keys: fresh.slice(0, count), fixes };
}
