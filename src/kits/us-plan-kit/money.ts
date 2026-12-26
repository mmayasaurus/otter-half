// Money maths for a shared tab. Every amount is an integer in the currency's minor unit (cents, pence, yen);
// nothing here ever produces a fraction. Pure, apart from `Intl` with an explicit locale.
import type { LedgerEntryLike, MemberId, SplitMode } from './types';

function checkAmount(n: unknown, what: string): asserts n is number {
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0) throw new RangeError(`bad ${what}`);
}

/**
 * Who carries how much of one expense. `payer + other === amount`, both >= 0, the payer absorbs odd units.
 * `usualPayerPct` is the payer's share for mode 'usual' (integer 0–100, default 50).
 */
export function splitShares(
  amount: number,
  mode: SplitMode,
  opts: { usualPayerPct?: number; otherExact?: number } = {},
): { payer: number; other: number } {
  checkAmount(amount, 'amount');
  let other: number;
  switch (mode) {
    case 'even':
      other = Math.floor(amount / 2);
      break;
    case 'usual': {
      const pct = opts.usualPayerPct ?? 50;
      if (!Number.isInteger(pct) || pct < 0 || pct > 100) throw new RangeError('bad percentage');
      other = Number((BigInt(amount) * BigInt(100 - pct)) / 100n);
      break;
    }
    case 'all-payer':
    case 'treat':
      other = 0;
      break;
    case 'all-other':
      other = amount;
      break;
    case 'exact': {
      const exact = opts.otherExact;
      if (typeof exact !== 'number' || !Number.isSafeInteger(exact) || exact < 0 || exact > amount) {
        throw new RangeError('bad exact share');
      }
      other = exact;
      break;
    }
    default:
      throw new RangeError('bad split mode');
  }
  return { payer: amount - other, other };
}

/**
 * The running balance from `me`'s point of view. Entries are in ledger order with removed ones already
 * filtered out. > 0: the partner owes me. < 0: I owe the partner. An 'even-out' line resets it to 0.
 */
export function balanceOf(entries: readonly LedgerEntryLike[], me: MemberId): number {
  let balance = 0;
  for (const e of entries) {
    if (e.kind === 'even-out') {
      balance = 0;
      continue;
    }
    if (e.kind !== 'expense' && e.kind !== 'payment') continue;
    // A share that is not a whole, safe number of minor units cannot be trusted; it counts as nothing.
    if (!Number.isSafeInteger(e.otherShare)) continue;
    balance += e.paidBy === me ? e.otherShare : -e.otherShare;
  }
  return balance === 0 ? 0 : balance;
}

const digitsCache = new Map<string, number>();

/** Minor-unit digits of a currency: USD 2, JPY 0, KWD 3. An unknown code gives 2. */
export function minorDigits(currency: string): number {
  const code = String(currency).toUpperCase();
  const hit = digitsCache.get(code);
  if (hit !== undefined) return hit;
  let digits = 2;
  try {
    const resolved = new Intl.NumberFormat('en', { style: 'currency', currency: code }).resolvedOptions();
    if (typeof resolved.maximumFractionDigits === 'number') digits = resolved.maximumFractionDigits;
  } catch {
    digits = 2;
  }
  digitsCache.set(code, digits);
  return digits;
}

/** 1250, 'USD' → '$12.50'. `sign: 'always'` shows + and −, `'never'` formats the absolute value. */
export function formatMoney(
  minor: number,
  currency: string,
  opts: { sign?: 'auto' | 'always' | 'never'; locale?: string } = {},
): string {
  if (typeof minor !== 'number' || !Number.isFinite(minor)) throw new RangeError('bad amount');
  const sign = opts.sign ?? 'auto';
  const digits = minorDigits(currency);
  const shown = sign === 'never' ? Math.abs(minor) : minor;
  const major = (shown === 0 ? 0 : shown) / 10 ** digits; // the only division in the module: display only
  try {
    return new Intl.NumberFormat(opts.locale, {
      style: 'currency',
      currency: String(currency).toUpperCase(),
      signDisplay: sign === 'always' ? 'exceptZero' : 'auto',
    }).format(major);
  } catch {
    const prefix = major < 0 ? '-' : sign === 'always' && major > 0 ? '+' : '';
    return `${prefix}${Math.abs(major).toFixed(digits)} ${String(currency)}`;
  }
}

/** 1–3 digits, then groups of three; "1,00,000" (lakh) counts too. A leading 0 is never a group: 0.125 is a decimal. */
function isGrouped(groups: readonly string[]): boolean {
  return groups.every((g, i) => (i === 0 ? /^[1-9]\d{0,2}$/ : i === groups.length - 1 ? /^\d{3}$/ : /^\d{2,3}$/).test(g));
}

/**
 * What someone typed, as minor units: '12.50' → 1250, '1.234,56' → 123456. Negative, or readable in two ways that
 * differ a hundredfold → null: better to ask again than to log the wrong amount.
 */
export function parseMoney(input: string, currency: string): number | null {
  if (typeof input !== 'string') return null;
  let s = input.replace(/\p{Cf}/gu, '').trim(); // direction marks come along when a formatted amount is pasted
  if (s === '' || /^[-−–]/.test(s)) return null;
  // Letters or symbols inside the number ("1e3", "12€50") or a "5k" are not ours to guess.
  if (/\d[^\d]*[\p{L}\p{Sc}][^\d]*\d/u.test(s) || /\d\s*[km](?!\p{L})/iu.test(s)) return null;
  s = s.replace(/\p{L}+\.?/gu, '').replace(/\p{Sc}/gu, '').trim(); // "kr. 50": the full stop belongs to the word
  // Spaces and apostrophes only ever group thousands: "1 234,50", "1'000".
  if (/\d[\s'’](?!\d{3}(?!\d))/u.test(s)) return null;
  s = s.replace(/[\s'’]/gu, '');
  if (!/^[0-9.,]+$/.test(s) || !/[0-9]/.test(s)) return null;
  const digits = minorDigits(currency);
  const dots = s.split('.').length - 1;
  const commas = s.split(',').length - 1;
  let whole = s;
  let frac = '';
  const splitAt = (i: number): void => {
    whole = s.slice(0, i).replace(/[.,]/g, '');
    frac = s.slice(i + 1);
  };
  if (dots > 0 && commas > 0) {
    const i = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
    if (!isGrouped(s.slice(0, i).split(s[i] === '.' ? ',' : '.'))) return null;
    splitAt(i);
  } else if (dots + commas === 1) {
    const i = dots === 1 ? s.indexOf('.') : s.indexOf(',');
    const after = s.length - i - 1;
    if (digits !== 3 && after === 3 && isGrouped(s.split(/[.,]/))) whole = s.slice(0, i) + s.slice(i + 1);
    else splitAt(i);
  } else if (dots + commas > 1) {
    // The same separator several times can only be grouping.
    const groups = s.split(/[.,]/);
    if (!isGrouped(groups)) return null;
    whole = groups.join('');
  }
  if (/[.,]/.test(frac) || frac.length > digits) return null;
  if (whole === '' && frac === '') return null;
  const text = (whole === '' ? '0' : whole) + frac.padEnd(digits, '0');
  const value = Number(text);
  return Number.isSafeInteger(value) ? value : null;
}
