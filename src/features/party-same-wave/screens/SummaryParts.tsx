// What the two summaries share: the meter that counts up, and the way on (spec 3.9, 3.10).
import { useEffect, useState } from 'react';
import { celebrate, semitones, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { leaveTo } from '@/kits/party-play-kit';
import type { FinishResult, PartySession } from '@/kits/party-play-kit';
import { Meter } from '@/kits/party-stage-kit';
import '../components/wave.css';
import type { Stars } from '../logic/types';

const FIRST_MS = 350;
const STEP_MS = 320;

/** Fills one gain at a time, with a pop for each, and lets the stars come last. Only when the summary is new. */
export function CountingMeter(p: { gains: readonly number[]; of: number; label: string; stars?: Stars; fresh: boolean; celebrate: boolean }) {
  const reduced = useReducedMotion();
  const steps = p.gains.filter((g) => g > 0);
  const [n, setN] = useState(() => (p.fresh && !reduced ? 0 : steps.length));
  const [stars, setStars] = useState<Stars>(() => (p.fresh && !reduced ? 0 : p.stars ?? 0));
  const full = n >= steps.length;
  useEffect(() => {
    if (full) return undefined;
    const id = setTimeout(() => { setN(n + 1); sfx.play('pop', { pitch: semitones(n * 2), volume: 0.7 }); }, n === 0 ? FIRST_MS : STEP_MS);
    return () => clearTimeout(id);
  }, [n, full]);
  const goal = p.stars ?? 0;
  useEffect(() => {
    if (!full || stars >= goal) return undefined;
    const id = setTimeout(() => { setStars((stars + 1) as Stars); sfx.play('pearl', { pitch: semitones(stars * 3), volume: 0.7 }); }, STEP_MS);
    return () => clearTimeout(id);
  }, [full, stars, goal]);
  const party = p.celebrate && p.fresh && full && stars >= goal;
  useEffect(() => { if (party) celebrate('stars', { haptic: true }); }, [party]);
  return <Meter value={steps.slice(0, n).reduce((a, b) => a + b, 0)} of={p.of} label={p.label} {...(p.stars === undefined ? {} : { stars })} />;
}

/** Every line landed: a wave runs across the card, once. */
export function Sweep({ on }: { on: boolean }) {
  const reduced = useReducedMotion();
  return on && !reduced ? <span aria-hidden="true" className="sw-sweep" /> : null;
}

/** The one main button at the end: back to Moonpath, another one, or home when the bank is full. */
export function useWayOn(session: PartySession, result: FinishResult | undefined, again: { label: string; onPress: () => void } | null): { label: string; onPress: () => void } {
  const nav = useNav();
  const back = result?.returnTo ?? session.launch?.returnTo;
  if (back) return { label: 'Back to Moonpath', onPress: () => leaveTo(back) };
  return again ?? { label: 'Done', onPress: () => nav.go('/', { replace: true }) };
}

export const rewardsOf = (r: FinishResult | undefined): { shells: number; pearls: number } | undefined =>
  (r && (r.shells > 0 || r.pearls > 0) ? { shells: r.shells, pearls: r.pearls } : undefined);
