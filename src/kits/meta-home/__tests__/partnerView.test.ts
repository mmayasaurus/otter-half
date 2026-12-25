import { describe, expect, it } from 'vitest';
import { partnerView } from '../logic';
import type { PartnerViewInput } from '../types';

const NOW = 1_800_000_000_000;
const base: PartnerViewInput = {
  hasPartner: true, iAmTucked: false, ashore: { ashore: false }, float: null, nowMs: NOW, reacting: null, sky: null, glowReady: false,
};
const nap = (until: number | null) => ({ nap: { on: true as const, until }, veil: false });

describe('partnerView', () => {
  it('1 no partner', () => {
    expect(partnerView({ ...base, hasPartner: false, iAmTucked: true, glowReady: true })).toMatchObject({ state: 1, drawn: 'outline', caption: 'room', glow: false });
  });
  it('2 I am tucked in', () => {
    expect(partnerView({ ...base, iAmTucked: true, ashore: { ashore: true } })).toMatchObject({ state: 2, pose: 'hold-right', face: 'sleepy', caption: null });
  });
  it('3 ashore, with and without a date, beats napping', () => {
    expect(partnerView({ ...base, ashore: { ashore: true, until: '2026-12-28' }, float: nap(null), glowReady: true }))
      .toMatchObject({ state: 3, caption: 'ashoreUntil', captionUntil: '2026-12-28', glow: false });
    expect(partnerView({ ...base, ashore: { ashore: true } })).toMatchObject({ state: 3, caption: 'ashore' });
  });
  it('4 napping suppresses the glow', () => {
    expect(partnerView({ ...base, float: nap(null), glowReady: true })).toMatchObject({ state: 4, pose: 'nap-blanket', glow: false });
    expect(partnerView({ ...base, float: nap(NOW + 1) }).state).toBe(4);
  });
  it('an expired nap is over', () => {
    expect(partnerView({ ...base, float: nap(NOW), glowReady: true })).toMatchObject({ state: 7, glow: true });
  });
  it('5 reacting beats the sky', () => {
    expect(partnerView({ ...base, reacting: 'coo', sky: { label: 'sunny' }, glowReady: true })).toMatchObject({ state: 5, pose: 'hug', face: 'happy', glow: true });
  });
  it('6 a shared sky', () => {
    expect(partnerView({ ...base, sky: { label: 'sunny' } })).toMatchObject({ state: 6, caption: 'sky', captionText: 'sunny' });
  });
  it('7 otherwise', () => {
    expect(partnerView(base)).toMatchObject({ state: 7, pose: 'float', caption: null, glow: false });
  });
  it('a veiled partner never glows', () => {
    const float = { nap: null, veil: true };
    for (const reacting of [null, 'chirp'] as const) expect(partnerView({ ...base, float, reacting, glowReady: true }).glow).toBe(false);
    expect(partnerView({ ...base, float, sky: { label: 'x' }, glowReady: true }).glow).toBe(false);
  });
});
