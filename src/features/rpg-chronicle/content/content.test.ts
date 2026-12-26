import { describe, expect, it } from 'vitest';
import { lintText } from '@/kits/rpg-content/testing';
import { lintTemplate } from '@/kits/rpg-ui';
import { CALLINGS } from '../logic/splices';
import { TOKENS } from '../logic/tell';
import { BANK } from './bank';
import { CARD_LINES, OPENERS } from './openers';
import { ENDPAPER, FAMILY_MARGIN, SPLICE_MARGIN } from './margins';
import { SHAPE_HINT, SILHOUETTE_TOASTS } from './rules';
import { inWords, outing, S } from './strings';

const one = (kind: string): number => BANK[kind]!.one.length;
const bank = Object.values(BANK).flatMap((k) => [...k.one, ...(k.many ?? [])]);
const spoken = [...Object.values(OPENERS).flat(), ...Object.values(CARD_LINES).flat()];
const notes = [...Object.values(SPLICE_MARGIN), ...Object.values(FAMILY_MARGIN), ...Object.values(ENDPAPER), ...SILHOUETTE_TOASTS];
const dabble = [...bank.map((v) => v.text), ...spoken.map((v) => v.text), ...notes];

describe('the words of the Yarn', () => {
  it('has the quantities of spec 6.1', () => {
    expect([one('run.untangle'), BANK['run.untangle']!.many!.length, one('run.scene')]).toEqual([10, 5, 8]);
    for (const k of ['run.knotty', 'run.snarl', 'run.camp', 'run.regroup', 'run.tieup']) expect(one(k), k).toBeGreaterThanOrEqual(6);
    for (const k of Object.keys(BANK)) expect(one(k), k).toBeGreaterThanOrEqual(5);
    expect([OPENERS.first.length, OPENERS.new.length, OPENERS.quiet.length]).toEqual([6, 12, 8]);
    expect([CARD_LINES.setback.length, CARD_LINES.fray.length]).toEqual([8, 8]);
    expect([Object.keys(SHAPE_HINT).length, SILHOUETTE_TOASTS.length]).toEqual([8, 6]);
    expect(Object.keys(SPLICE_MARGIN).sort()).toEqual([...CALLINGS].sort());
    expect(Object.keys(FAMILY_MARGIN).sort()).toEqual(Object.keys(SHAPE_HINT).sort());
    expect(Object.keys(ENDPAPER).filter((id) => id.startsWith('ch'))).toHaveLength(10);
  });

  it('says nothing twice', () => {
    expect(new Set(dabble).size).toBe(dabble.length);
    const ids = [...bank, ...spoken].map((v) => v.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('passes both lints of the Adventure', () => {
    const problems = [...dabble, ...Object.values(S)].flatMap((s) => lintTemplate(s).map((p) => `${s} -> ${p}`));
    const text = dabble.flatMap((s) => lintText(s.replace(/\{([^{}|]+)(\|[^{}]*)?\}/g, '{a}').replaceAll('{a}', 'Moss'), 'line').map((p) => `${s} -> ${p}`));
    const labels = Object.values(S).flatMap((s) => lintText(s.replace(/\{[^{}]*\}/g, 'x'), 'line').map((p) => `${s} -> ${p}`));
    expect([...problems, ...text, ...labels]).toEqual([]);
  });

  it('uses only tokens the teller knows, and stays short', () => {
    for (const { text } of bank) {
      for (const m of text.matchAll(/\{([a-z]+)/gi)) expect(TOKENS as readonly string[], text).toContain(m[1]);
    }
    const long = dabble.filter((s) => Array.from(s.replace(/\{[^{}]*\}/g, 'Moss')).length > 110);
    expect(long).toEqual([]);
  });

  it('never speaks of time gone by, of a gap or of who did not', () => {
    const banned = /\b(ago|since|last time|yesterday|today|tomorrow|week|weeks|month|months|away for|long time|while you|absence|finally|at last|waiting for you)\b/i;
    expect([...dabble, ...Object.values(S)].filter((s) => banned.test(s) && s !== S['section.since'])).toEqual([]);
  });

  it('counts in words', () => {
    expect([inWords(4), inWords(40), outing(2), outing(14)]).toEqual(['Four', '40', 'Second outing', 'Outing 14']);
  });
});
