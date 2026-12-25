// Waves store (spec 4.9). The rules are in waveRules.ts; the button and the landing card in ui/Waves.tsx.
import { useCallback, useMemo } from 'react';
import { db, now, useCollection, type Doc, type Json } from '@/core/sdk';
import { day, notify, useMySetting, useToday } from '@/core/services';
import { link } from '@/core/nav';
import { usePref } from '@/core/prefs';
import { people, usePeople } from './ctx';
import { COLL, background, cached } from './platform';
import { currentProfile } from './profile';
import { refLink } from './refLink';
import { useRerenderAt } from './time';
import { incomingWaves, myWavesOn, nextHeldRelease, planWave, wavesLeft, type WaveDoc, type WaveRow } from './waveRules';
import { WAVE_PRESETS } from './content/waves';
import type { IncomingWave, UsRef, WavePreset, WaveResult } from './types';

const rowsOf = (docs: readonly Doc<WaveDoc>[]): WaveRow[] => docs.filter((d) => d.data).map((d) => ({ id: d.id, data: d.data }));

let sending: Promise<unknown> = Promise.resolve();

/** Wave at the partner. Three a day across every module; the answer says what became of it. */
export function sendWave(preset: WavePreset, about?: UsRef): Promise<WaveResult> {
  const p = people();
  if (!p?.partner) return Promise.resolve('no-partner');
  const { me, partner, tag } = p;
  // One at a time, so two quick taps cannot pick the same slot.
  const result = sending.then(async (): Promise<WaveResult> => {
    await cached(COLL.waves);
    const plan = planWave({
      preset, about, me: me.id, partner: partner.id, tag, today: day.today(), at: now(),
      rows: rowsOf(db.list<WaveDoc>(COLL.waves)), partnerPlace: currentProfile().places[partner.id],
    });
    if (!plan.id || !plan.doc) return plan.result;
    await db.set(COLL.waves, plan.id, plan.doc as unknown as Json);
    background('announcing a wave', notify.partner({
      feature: about?.module ?? 'us-ripples', kind: 'nudge', title: WAVE_PRESETS[plan.doc.preset].line(me.name),
      link: about ? refLink(about) : link('us-ripples'), key: `us-wave:${plan.id}`,
    }));
    return plan.result;
  });
  sending = result.catch(() => undefined);
  return result;
}

/** 0 to 3, mine only. */
export function useWavesLeftToday(): number {
  const { tag } = usePeople();
  const today = useToday();
  const { docs } = useCollection<WaveDoc>(COLL.waves);
  return useMemo(() => wavesLeft(myWavesOn(rowsOf(docs), tag, today)), [docs, tag, today]);
}

/** Waves that have landed for me and that I have not seen. A sender never learns whether they were. */
export function useIncomingWaves(): { waves: IncomingWave[]; markSeen(): void; markSeenUpTo(at: number): void } {
  const { me, tag } = usePeople();
  const { docs } = useCollection<WaveDoc>(COLL.waves);
  const [synced, setSynced] = useMySetting<number>('us-common-kit.waveSeenAt', 0);
  // The device copy answers at once on a cold start, before my synced settings have been read.
  const [onDevice, setOnDevice] = usePref<number>(`us-common-kit.waveSeenAt.${tag}`, 0);
  const seenAt = Math.max(synced, onDevice);
  const rows = useMemo(() => rowsOf(docs), [docs]);
  const release = nextHeldRelease(rows, me.id, seenAt, now());
  useRerenderAt(release);
  // `release` changes when a held wave surfaces, which is exactly when the list has to be rebuilt.
  const waves = useMemo(() => incomingWaves(rows, me.id, seenAt, now()), [rows, me.id, seenAt, release]);

  const markSeenUpTo = useCallback((at: number) => {
    if (at <= seenAt) return;
    setOnDevice(at);
    background('marking waves as seen', setSynced(at));
  }, [seenAt, setOnDevice, setSynced]);
  const newest = waves.at(-1)?.at ?? 0;
  const markSeen = useCallback(() => markSeenUpTo(newest), [markSeenUpTo, newest]);
  return useMemo(() => ({ waves, markSeen, markSeenUpTo }), [waves, markSeen, markSeenUpTo]);
}
