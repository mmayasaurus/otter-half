// Step 2: one tiny thing, done here and now. It is logged for me alone.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Card, ProgressRing, Stack, toast } from '@/core/ui';
import { logCare, useCareToday, useTides } from '@/kits/pet-cove-kit';
import { Otter } from '@/kits/pet-otter-kit';
import { BreathPacer } from '../Breathe';
import { TINY_THINGS, tinyThing } from '../content';
import type { TinyThing } from '../content';
import { useCove } from '../state';
import { S } from '../strings';
import type { TinyId } from '../types';

export function Tiny(): ReactNode {
  const nav = useNav();
  const { me, step, holdCare } = useCove();
  const today = useCareToday();
  const tides = useTides();
  const [running, setRunning] = useState<TinyId | null>(null);
  const [busy, setBusy] = useState(false);
  const already = !busy && running === null && (today.length > 0 || tides.mine > 0);

  const done = async (thing: TinyThing): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await logCare({ kind: thing.kind, source: 'pet-cove', tiny: true, share: 'me' });
      step({ type: 'tiny', tiny: thing.id });
      holdCare(result);
      nav.go('/first/off', { replace: true });
    } catch (error) {
      console.warn('[pet-cove] the tiny thing was not saved', error);
      toast(S.kitError);
      setBusy(false);
      setRunning(null);
    }
  };

  if (already) {
    return (
      <Stack gap={5} className="items-center px-5 py-8 text-center">
        <Otter memberId={me.id} pose="cheer" size={150} label="" />
        <h2 className="m-0 text-2xl leading-snug">{S.tinyAlready}</h2>
        <Button block size="lg" onClick={() => { step({ type: 'tiny' }); nav.go('/first/off', { replace: true }); }}>{S.tinyOn}</Button>
      </Stack>
    );
  }
  if (running) {
    const thing = tinyThing(running);
    return (
      <Stack gap={5} className="items-center px-5 py-6 text-center" data-tiny={thing.id}>
        <h2 className="m-0 text-2xl">{thing.title}</h2>
        {thing.run === 'pacer'
          ? <BreathPacer autoStart onEnd={(counts) => { if (counts) void done(thing); else { toast(S.brEarly); setRunning(null); } }} />
          : (
            <>
              <p className="m-0 max-w-[32ch] text-ink">{thing.instruction}</p>
              {thing.run === 'ring' ? <Timed seconds={thing.seconds} onDone={() => void done(thing)} /> : <span className="text-7xl" aria-hidden="true">{thing.icon}</span>}
              {thing.note && <p className="m-0 text-sm text-ink-2">{thing.note}</p>}
              {thing.run === 'tap' && <Button block size="lg" loading={busy} onClick={() => void done(thing)}>{thing.id === 'sip' ? S.tinyDoneTap : S.tinyGotIt}</Button>}
              <Button variant="ghost" disabled={busy} onClick={() => setRunning(null)}>{S.tinyBack}</Button>
            </>
          )}
      </Stack>
    );
  }
  return (
    <Stack gap={4} className="px-4 pt-2 pb-10">
      <div className="flex items-center gap-3">
        <Otter memberId={me.id} size={104} label="" className="shrink-0" />
        <h2 className="m-0 min-w-0 text-xl leading-snug">{S.tinyLead}</h2>
      </div>
      {TINY_THINGS.map((t) => (
        <Card key={t.id} data-tiny-card={t.id} onClick={() => { haptics.tap(); setRunning(t.id); }} className="flex w-full items-center gap-4 text-left">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-cove-soft text-2xl" aria-hidden="true">{t.icon}</span>
          <span className="min-w-0">
            <span className="block font-display text-lg leading-tight text-ink">{t.title}</span>
            <span className="mt-1 block text-sm leading-snug text-ink-2">{t.instruction}</span>
          </span>
        </Card>
      ))}
    </Stack>
  );
}

/** A ring that fills by itself; nothing to press. */
function Timed({ seconds, onDone }: { seconds: number; onDone(): void }): ReactNode {
  const [left, setLeft] = useState(seconds);
  const finish = useRef(onDone);
  useEffect(() => { finish.current = onDone; }, [onDone]);
  useEffect(() => {
    if (left <= 0) {
      sfx.play('success');
      finish.current();
      return;
    }
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return <ProgressRing value={seconds - left} max={seconds} size={132} label={S.tinyLead}><span className="nums font-display text-3xl text-ink">{left}</span></ProgressRing>;
}
