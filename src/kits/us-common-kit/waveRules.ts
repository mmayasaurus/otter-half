// Waves — pure rules (spec 4.9): three slots per person per local day, same-subject cool-down, quiet hours.
import { refKey, waveId } from './ids';
import { isQuietAt, quietEnd } from './zones';
import type { IncomingWave, LocalDay, MemberId, PlaceInfo, UsRef, WavePreset, WaveResult } from './types';
import { WAVE_PRESETS } from './content/waves';

export const WAVE_CAP = 3;
export const WAVE_SAME_SUBJECT_MS = 60 * 60_000;
export const WAVE_KEEP_DAYS = 7;

export interface WaveDoc {
  from: MemberId;
  to: MemberId;
  preset: WavePreset;
  about?: UsRef;
  aboutKey?: string;
  day: LocalDay;
  at: number;
  heldUntil?: number;
}
export interface WaveRow { id: string; data: WaveDoc }

/** The slot number encoded at the end of a wave id ('w.<tag>.<day>.<slot>'), or 0. */
export function slotOf(id: string): number {
  const n = Number(id.slice(id.lastIndexOf('.') + 1));
  return n >= 1 && n <= WAVE_CAP ? n : 0;
}

/** My wave documents for one local day, found by id prefix (so the cap is the same on every device). */
export function myWavesOn(rows: WaveRow[], tag: string, day: LocalDay): WaveRow[] {
  const prefix = `w.${tag}.${day}.`;
  return rows.filter((r) => r.id.startsWith(prefix) && slotOf(r.id) > 0);
}

/** The lowest free slot, or null when all three are used. */
export function pickWaveSlot(myWavesToday: Array<{ id: string }>): 1 | 2 | 3 | null {
  const used = new Set(myWavesToday.map((w) => slotOf(w.id)));
  for (const slot of [1, 2, 3] as const) if (!used.has(slot)) return slot;
  return null;
}

export function wavesLeft(myWavesToday: Array<{ id: string }>): number {
  return Math.max(0, WAVE_CAP - new Set(myWavesToday.map((w) => slotOf(w.id)).filter(Boolean)).size);
}

export interface WavePlan {
  result: WaveResult;
  id?: string;
  doc?: WaveDoc;
}

/** Decide what sendWave does. Writes nothing itself. */
export function planWave(input: {
  preset: WavePreset; about?: UsRef; me: MemberId; partner: MemberId | null; tag: string;
  today: LocalDay; at: number; rows: WaveRow[]; partnerPlace: PlaceInfo | undefined;
}): WavePlan {
  const { about, me, partner, tag, today, at, rows } = input;
  const preset: WavePreset = input.preset in WAVE_PRESETS ? input.preset : 'wave';
  if (!partner) return { result: 'no-partner' };
  const todays = myWavesOn(rows, tag, today);
  const slot = pickWaveSlot(todays);
  if (slot == null) return { result: 'cap-reached' };
  const aboutKey = about ? refKey(about) : undefined;
  if (aboutKey && rows.some((r) => r.data.from === me && r.data.aboutKey === aboutKey && at - r.data.at < WAVE_SAME_SUBJECT_MS && at >= r.data.at)) {
    return { result: 'too-soon' };
  }
  const doc: WaveDoc = { from: me, to: partner, preset, day: today, at };
  if (about && aboutKey) {
    doc.about = { module: about.module, kind: about.kind, id: about.id, title: about.title, ...(about.emoji ? { emoji: about.emoji } : {}) };
    doc.aboutKey = aboutKey;
  }
  const quiet = isQuietAt(at, input.partnerPlace);
  if (quiet) doc.heldUntil = quietEnd(at, input.partnerPlace);
  return { result: quiet ? 'held-for-quiet-hours' : 'sent', id: waveId(tag, today, slot), doc };
}

/** The partner's waves that have landed for me and that I have not seen, oldest first. */
export function incomingWaves(rows: WaveRow[], me: MemberId, seenAt: number, nowMs: number): IncomingWave[] {
  return rows
    .filter((r) => r.data && r.data.to === me && r.data.from !== me && r.data.at > seenAt && (r.data.heldUntil ?? 0) <= nowMs)
    .sort((a, b) => a.data.at - b.data.at)
    .map((r) => ({
      id: r.id, preset: r.data.preset, at: r.data.at, quiet: r.data.heldUntil != null,
      ...(r.data.about ? { about: r.data.about } : {}),
    }));
}

/** The soonest moment a still-held wave for me will surface, or null. */
export function nextHeldRelease(rows: WaveRow[], me: MemberId, seenAt: number, nowMs: number): number | null {
  let soonest: number | null = null;
  for (const r of rows) {
    const h = r.data?.heldUntil;
    if (r.data?.to === me && r.data.at > seenAt && h != null && h > nowMs && (soonest == null || h < soonest)) soonest = h;
  }
  return soonest;
}

/** Ids of my waves that are older than a week (housekeeping). */
export function staleWaveIds(rows: WaveRow[], me: MemberId, nowMs: number): string[] {
  return rows.filter((r) => r.data?.from === me && nowMs - r.data.at > WAVE_KEEP_DAYS * 86_400_000).map((r) => r.id);
}
