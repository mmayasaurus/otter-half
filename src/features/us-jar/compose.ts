// Writing a thank-you (spec 4.1): the draft, its two shapes, starters and what is kept on this phone.
import { rng } from '@/core/gamekit';
import { CARE_CURRENTS, type CareCurrent, type MemberId, type ThanksInput, type UsRef } from '@/kits/us-common-kit';
import { STARTERS, type Starter } from './content/starters';
import { PART_KEYS, type PartKey } from './pieces';

export type Mode = 'quick' | 'parts';
export interface Words {
  mode: Mode;
  text: string;
  parts: Record<PartKey, string>;
}
export interface Draft extends Words {
  current?: CareCurrent;
  hold: boolean;
}

export const TEXT_MAX = 500;
export const PART_MAX = 280;
export const DRAFT_KEY = 'us-jar.draft.v1';
export const DRAFT_TTL_MS = 14 * 86_400_000;

export const emptyDraft = (mode: Mode = 'quick', hold = false): Draft =>
  ({ mode, text: '', parts: { did: '', says: '', meant: '' }, hold });

/** Trimmed, with long runs of blank lines closed up. */
export const tidy = (s: string, max: number): string => s.replace(/\r\n?/g, '\n').trim().replace(/\n{3,}/g, '\n\n').slice(0, max).trim();

/** A few words anywhere in the mode I am in. */
export function isComplete(d: Words): boolean {
  return d.mode === 'quick' ? d.text.trim() !== '' : PART_KEYS.some((k) => d.parts[k].trim() !== '');
}
export const hasWords = (d: Words): boolean => d.text.trim() !== '' || PART_KEYS.some((k) => d.parts[k].trim() !== '');

/** Change between the two shapes. `cut` says the words are longer than the new shape holds: ask before using it. */
export function convertDraft<T extends Words>(d: T, to: Mode): { draft: T; cut: boolean } {
  if (d.mode === to) return { draft: d, cut: false };
  if (to === 'parts') {
    const text = d.text.trim();
    return { draft: { ...d, mode: to, text: '', parts: { did: text.slice(0, PART_MAX), says: '', meant: '' } }, cut: text.length > PART_MAX };
  }
  const text = PART_KEYS.map((k) => d.parts[k].trim()).filter(Boolean).join('\n');
  return { draft: { ...d, mode: to, text: text.slice(0, TEXT_MAX), parts: { did: '', says: '', meant: '' } }, cut: text.length > TEXT_MAX };
}

/** What the kit is given: the quick text or the filled parts, never both. */
export function toThanksInput(d: Draft, to: MemberId, about?: UsRef): ThanksInput {
  const out: ThanksInput = { to, kind: 'note', holdForJarDay: d.hold };
  if (d.mode === 'quick') out.text = tidy(d.text, TEXT_MAX);
  else {
    const parts: NonNullable<ThanksInput['parts']> = {};
    for (const k of PART_KEYS) {
      const line = tidy(d.parts[k], PART_MAX);
      if (line) parts[k] = line;
    }
    out.parts = parts;
  }
  if (d.current) out.current = d.current;
  if (about) out.about = about;
  return out;
}

/** Three sparks from the bank: the same three all day for one member, the next three with every page. */
export function startersFor(today: string, me: MemberId, page = 0): Starter[] {
  const bank = rng(`${today}:${me}`).shuffle(STARTERS);
  return [0, 1, 2].map((i) => bank[(page * 3 + i) % bank.length]);
}

/** Show a counter only once the end is near. */
export const nearLimit = (length: number, max: number): boolean => length >= max * 0.9;

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');

/** The draft left on this phone, or null when there is none, it is damaged or older than two weeks. */
export function readDraft(store: Store, nowMs: number): Draft | null {
  try {
    const raw = JSON.parse(store.getItem(DRAFT_KEY) ?? 'null') as (Partial<Draft> & { savedAt?: number }) | null;
    if (!raw || typeof raw !== 'object' || typeof raw.savedAt !== 'number' || nowMs - raw.savedAt > DRAFT_TTL_MS) return null;
    const draft: Draft = {
      mode: raw.mode === 'parts' ? 'parts' : 'quick',
      text: str(raw.text, TEXT_MAX),
      parts: { did: str(raw.parts?.did, PART_MAX), says: str(raw.parts?.says, PART_MAX), meant: str(raw.parts?.meant, PART_MAX) },
      hold: raw.hold === true,
    };
    if (raw.current && Object.hasOwn(CARE_CURRENTS, raw.current)) draft.current = raw.current;
    return hasWords(draft) ? draft : null;
  } catch {
    return null; // Storage is refused in some private windows: there is simply no draft.
  }
}

/** Keep the draft on this phone, or forget it once it has no words. */
export function writeDraft(store: Store, draft: Draft, nowMs: number): void {
  try {
    if (hasWords(draft)) store.setItem(DRAFT_KEY, JSON.stringify({ ...draft, savedAt: nowMs }));
    else store.removeItem(DRAFT_KEY);
  } catch (error) {
    console.warn('us-jar: could not keep the draft on this phone', error);
  }
}
export function clearDraft(store: Store): void {
  try {
    store.removeItem(DRAFT_KEY);
  } catch (error) {
    console.warn('us-jar: could not clear the draft on this phone', error);
  }
}
