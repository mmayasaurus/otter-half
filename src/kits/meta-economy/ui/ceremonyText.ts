// The words of a level-up (spec 4.7 and section 6). Pure.
import { pick } from '@/core/copy';
import { BANDS } from '../config';
import { bandFor } from '../curve';
import { LINE_POOL } from '../content/ceremony';
import { STRINGS, lineOf, t } from '../strings';

/** One line per ceremony. The first one ever is about what Bond is, however many levels came at once. */
export function ceremonyLine(from: number, to: number): string {
  const level = from <= 1 ? 2 : to;
  return lineOf(`ceremony.line.l${level}`) || lineOf(`ceremony.pool.${pick(LINE_POOL.map((_, i) => i + 1), `bond:${level}`)}`);
}

/** Said when a new band starts anywhere in (from, to]. */
export function bandLine(from: number, to: number): string {
  const band = [...BANDS].reverse().find((b) => b.from <= to);
  if (!band || band.from <= from || band.from === 1) return '';
  return lineOf(`ceremony.band.l${band.from}`).replace('{band}', band.name);
}

export function ceremonyTitle(from: number, to: number): string {
  return to - from > 1 ? t('ceremony.title.range', { from, to }) : t('ceremony.title', { n: to });
}

/** The feed's sentence for a level, and the same without its subject. */
export function bondFeed(level: number): { line: string; predicate: string } {
  const band = bandFor(level);
  const newBand = level > 1 && BANDS.some((b) => b.from === level);
  return newBand
    ? { line: t('feed.bond.band', { n: level, band }), predicate: t('wake.bond.band', { n: level, band }) }
    : { line: t('feed.bond', { n: level }), predicate: t('wake.bond', { n: level }) };
}

export const pillText = (level: number): string => STRINGS['pill.bond'].replace('{n}', String(level));
