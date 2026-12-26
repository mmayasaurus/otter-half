// From a phrase and a handful of emoji to something that can be sent (spec 4.2, 4.6). Pure.
import { normalizeGuess } from '@/kits/party-play-kit';
import { BUDGET, MAX_SPARES, MIN_EMOJI, PHRASE_MAX, PHRASE_WORDS_MAX } from '../config';
import { shapeOf } from './guess';
import type { DraftDoc, GlyphConfig, Offer } from './types';
import { coverSecret } from './veil';

export const cleanPhrase = (t: string): string =>
  t.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} '’-]/gu, ' ').replace(/ +/g, ' ').trim();

/** What keeps a phrase of one's own from being used, in words; empty when it is fine. */
export function phraseProblems(typed: string): string[] {
  const t = cleanPhrase(typed);
  const out: string[] = [];
  if ((t.match(/[\p{L}\p{N}]/gu) ?? []).length < 2 || normalizeGuess(t) === '') out.push('Two letters at least.');
  if (t.split(' ').filter(Boolean).length > PHRASE_WORDS_MAX) out.push('Five words at most.');
  if (Array.from(t).length > PHRASE_MAX) out.push(`Shorter, please: ${PHRASE_MAX} characters.`);
  return out;
}

export type GlyphProblem = 'no-phrase' | 'too-few' | 'too-many' | 'spares' | 'unknown' | 'barred';
export function glyphProblems(d: Pick<DraftDoc, 'pick' | 'glyph' | 'spares'>, onKeyboard: (e: string) => boolean): GlyphProblem[] {
  if (!d.pick) return ['no-phrase'];
  const all = [...d.glyph, ...d.spares];
  const out: GlyphProblem[] = [];
  if (d.glyph.length < MIN_EMOJI) out.push('too-few');
  if (d.glyph.length > BUDGET[d.pick.tier]) out.push('too-many');
  if (d.spares.length > MAX_SPARES) out.push('spares');
  if (!all.every(onKeyboard)) out.push('unknown');
  if (all.some((e) => d.pick!.ban?.includes(e))) out.push('barred');
  return out;
}

export function toConfig(d: Pick<DraftDoc, 'rid' | 'glyph' | 'spares' | 'set' | 'slot'> & { pick: Offer }): GlyphConfig {
  const p = d.pick;
  return {
    rid: d.rid, value: p.tier, cat: p.cat, src: p.src, glyph: d.glyph, shape: shapeOf(p.text),
    veil: coverSecret({
      a: p.text, spares: d.spares,
      ...(p.alts?.length ? { alts: p.alts } : {}), ...(p.id ? { card: p.id } : {}), ...(p.by ? { by: p.by } : {}),
    }, d.rid),
    ...(d.set !== undefined ? { set: d.set, slot: d.slot ?? 1 } : {}),
  };
}

/** Moves one emoji a step to the left (-1) or the right (1). */
export function shifted(list: readonly string[], at: number, by: -1 | 1): string[] {
  const to = at + by;
  if (at < 0 || at >= list.length || to < 0 || to >= list.length) return [...list];
  const out = [...list];
  [out[at], out[to]] = [out[to]!, out[at]!];
  return out;
}
