// Small pure helpers for the Worker: ids, codes, hashing, validation, image sniffing.

import { isPlainObject } from '../../src/core/sdk/protocol';
import type { Json } from '../../src/core/sdk/types';

const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
/** Codes are typed by hand: no 0/O, 1/I/L, and no U/V pair confusion. 30 symbols. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export const CODE_LENGTH = 8;

function randomFrom(alphabet: string, length: number): string {
  const out: string[] = [];
  const limit = 256 - (256 % alphabet.length); // rejection sampling: uniform over the alphabet
  const buf = new Uint8Array(length * 2);
  while (out.length < length) {
    crypto.getRandomValues(buf);
    for (const byte of buf) {
      if (byte < limit && out.length < length) out.push(alphabet[byte % alphabet.length]!);
    }
  }
  return out.join('');
}

/** A random lowercase id (36^length possibilities). */
export function randomId(length: number): string {
  return randomFrom(ID_ALPHABET, length);
}

/** A random pairing code, e.g. 'K7QM2XWD' (30^8 ≈ 6.6e11 possibilities). */
export function randomCode(): string {
  return randomFrom(CODE_ALPHABET, CODE_LENGTH);
}

/** 'K7QM2XWD' → 'K7QM-2XWD' */
export function formatCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** Normalises what a person typed: upper-case, separators removed. Returns null if it cannot be a code. */
export function normalizeCode(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 40) return null;
  const code = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== CODE_LENGTH) return null;
  for (const ch of code) if (!CODE_ALPHABET.includes(ch)) return null;
  return code;
}

/**
 * Whose attempts are counted together. One household gets a whole /64 of IPv6 addresses, so those count as one;
 * otherwise changing the last digits would be a fresh start.
 */
export function rateSubject(ip: string | undefined): string {
  if (!ip) return 'unknown';
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head = '', tail] = ip.toLowerCase().split('::');
  const groups = head ? head.split(':') : [];
  if (tail !== undefined) {
    const rest = tail ? tail.split(':') : [];
    while (groups.length + rest.length < 8) groups.push('0');
    groups.push(...rest);
  }
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

/** A new device token: 32 random bytes, base64url, with a recognisable prefix. */
export function newDeviceToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return 'ohd_' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function isDeviceToken(value: unknown): value is string {
  return typeof value === 'string' && /^ohd_[A-Za-z0-9_-]{43}$/.test(value);
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  let out = '';
  for (const b of new Uint8Array(digest)) out += b.toString(16).padStart(2, '0');
  return out;
}

// ---------------------------------------------------------------------------------------------------------
// Member and space validation
// ---------------------------------------------------------------------------------------------------------

export interface MemberInput {
  name: string;
  color: string;
  otter: { [key: string]: Json };
}

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  // strip control characters, collapse whitespace
  const text = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return text.length >= 1 && text.length <= max ? text : null;
}

export function cleanName(value: unknown): string | null {
  return cleanText(value, 40);
}

export function cleanSpaceName(value: unknown): string | null {
  return cleanText(value, 60);
}

export function cleanColor(value: unknown): string | null {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : null;
}

export function cleanOtter(value: unknown): { [key: string]: Json } | null {
  if (!isPlainObject(value as Json)) return null;
  const otter = value as { [key: string]: Json };
  if (cleanColor(otter.fur) === null || cleanColor(otter.belly) === null) return null;
  let text: string;
  try {
    text = JSON.stringify(otter);
  } catch {
    return null;
  }
  return text.length <= 2048 ? (JSON.parse(text) as { [key: string]: Json }) : null;
}

/** Validates a full member profile (create / join). Returns null when anything is missing or malformed. */
export function cleanMember(value: unknown): MemberInput | null {
  if (!isPlainObject(value as Json)) return null;
  const v = value as Record<string, unknown>;
  const name = cleanName(v.name);
  const color = cleanColor(v.color);
  const otter = cleanOtter(v.otter);
  return name && color && otter ? { name, color, otter } : null;
}

// ---------------------------------------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------------------------------------

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  for (let i = 0; i < signature.length; i++) if (bytes[offset + i] !== signature[i]) return false;
  return true;
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
  let out = '';
  for (let i = start; i < end && i < bytes.length; i++) out += String.fromCharCode(bytes[i]!);
  return out;
}

/**
 * The image type according to the file's magic bytes, or null when it is not a raster image we serve
 * (JPEG, PNG, WebP, GIF, AVIF). The declared Content-Type is never trusted, and SVG is never accepted.
 */
export function sniffImage(bytes: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif' | 'image/avif' | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') return 'image/webp';
  if (ascii(bytes, 0, 6) === 'GIF87a' || ascii(bytes, 0, 6) === 'GIF89a') return 'image/gif';
  if (ascii(bytes, 4, 8) === 'ftyp') {
    const brand = ascii(bytes, 8, 12);
    if (brand === 'avif' || brand === 'avis') return 'image/avif';
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------
// CORS
// ---------------------------------------------------------------------------------------------------------

/** True when a browser page at `origin` may call the API. */
export function isAllowedOrigin(origin: string, allowed: string, dev: boolean): boolean {
  const list = allowed.split(',').map((s) => s.trim()).filter(Boolean);
  if (list.includes(origin)) return true;
  // Netlify deploy previews and branch deploys of this site
  if (/^https:\/\/[a-z0-9][a-z0-9-]{0,80}--otter-half\.netlify\.app$/.test(origin)) return true;
  if (dev && /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(origin)) return true;
  return false;
}
