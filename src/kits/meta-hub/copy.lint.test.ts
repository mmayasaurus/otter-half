import { expect, it } from 'vitest';
import { lintCopy, lintStrings } from '@/core/copy';
import { CHIP_LABELS, MODEL_LABELS, PILLARS, SHELVES } from './shelves';
import { STRINGS } from './strings';

it('speaks in the Otter Voice', () => {
  expect(lintStrings(STRINGS)).toEqual([]);
});

it('labels pass too', () => {
  const labels: Record<string, string> = {};
  for (const s of Object.values(SHELVES)) Object.assign(labels, { [`shelf.${s.id}`]: s.label, [`shelf.${s.id}.b`]: s.blurb });
  for (const p of Object.values(PILLARS)) Object.assign(labels, { [`pillar.${p.id}`]: p.title, [`pillar.${p.id}.b`]: p.blurb });
  for (const [k, m] of Object.entries(MODEL_LABELS)) Object.assign(labels, { [`model.${k}`]: m.label, [`model.${k}.b`]: m.phrase });
  for (const [k, c] of Object.entries(CHIP_LABELS)) labels[`chips.${k}`] = c;
  expect(lintCopy(labels)).toEqual([]);
});

it('invites offer, and never summon', () => {
  const lines: Record<string, string> = {};
  for (const [k, v] of Object.entries(STRINGS)) if (k.startsWith('invite.line') || k.startsWith('invite.long')) {
    v.split('\n').forEach((part, i) => (lines[`${k}.${i}`] = part));
  }
  expect(Object.keys(lines)).toHaveLength(26);
  expect(lintCopy(lines, { nudge: true })).toEqual([]);
});
