// Shared input checks. Everything invalid throws a DuoError before anything is written.
import { DuoError } from './types';
import { jsonBytes } from './hash';

const NAME = /^[A-Za-z0-9._-]+$/;

/** Module ids, puzzle keys, round ids and document ids: 1..max characters of [A-Za-z0-9._-]. */
export function checkId(value: string, what: string, max = 60): string {
  if (typeof value !== 'string' || value.length < 1 || value.length > max || !NAME.test(value)) {
    throw new DuoError('invalid', `${what} must be 1 to ${max} characters of A-Z a-z 0-9 . _ - (got "${String(value)}")`);
  }
  return value;
}

export function checkKind(value: string, max: number): string {
  if (typeof value !== 'string' || value.length < 1 || value.length > max) {
    throw new DuoError('invalid', `kind must be 1 to ${max} characters`);
  }
  return value;
}

export function checkBytes(value: unknown, what: string, max: number): void {
  const size = jsonBytes(value);
  if (size === 0) throw new DuoError('invalid', `${what} must be plain JSON`);
  if (size > max) throw new DuoError('too-large', `${what} is ${size} bytes; the limit is ${max}`);
}

/** Trim, collapse whitespace and remove line breaks. */
export function oneLine(text: string): string {
  return String(text ?? '').replace(/\s+/g, ' ').trim();
}

/** Optional one-line text: undefined when empty, DuoError('invalid') when longer than max. */
export function checkText(text: string | undefined, what: string, max: number): string | undefined {
  if (text === undefined || text === null) return undefined;
  const clean = oneLine(text);
  if (clean.length > max) throw new DuoError('invalid', `${what} is longer than ${max} characters`);
  return clean || undefined;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Development-only note about data the kit had to ignore. */
export function warnDev(message: string, ...rest: unknown[]): void {
  if (import.meta.env?.DEV) console.warn(`[word-duo-kit] ${message}`, ...rest);
}
