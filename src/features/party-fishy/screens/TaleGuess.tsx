// Find the fib and stake something on it. Once locked in there is no way back (spec 3.10, 4.8).
import { useState } from 'react';
import type { JSX } from 'react';
import { haptics, sfx } from '@/core/fx';
import { Button, Card, SegmentedControl, confirmDialog, toast } from '@/core/ui';
import { ChoiceRow } from '@/kits/party-stage-kit';
import type { Stake, Tale, Three } from '../logic/types';
import type { SecretDesk } from '../hooks/useTaleSecret';
import { useDropIn } from '../parts/motion';
import { StakeWater } from '../parts/tales';

export function TaleGuess(p: { tale: Tale; id: string; online: boolean; teller: string; lockIn: SecretDesk['lockIn']; onPass: () => Promise<boolean> }): JSX.Element {
  const { tale } = p;
  const [pick, setPick] = useState<'0' | '1' | '2'>();
  const [stake, setStake] = useState<'1' | '2' | '3'>('1');
  const [busy, setBusy] = useState<'lock' | 'pass' | null>(null);
  const drop = useDropIn<HTMLDivElement>(p.id);

  const lock = async (): Promise<void> => {
    if (pick === undefined || busy) return;
    setBusy('lock');
    haptics.medium();
    sfx.play('place');
    const r = await p.lockIn(Number(pick) as Three, Number(stake) as Stake);
    if (r === 'locked') return; // the screen moves on by itself: the locked guess is a document now
    setBusy(null);
    toast(r === 'offline' ? 'Guessing needs a connection.' : 'That did not lock. Try once more.', { tone: 'warn' });
  };
  const pass = async (): Promise<void> => {
    if (busy) return;
    if (!await confirmDialog({ title: 'Pass this tale?', body: 'It drifts by. No fins move, and the fib keeps its secret.', confirmLabel: 'Pass this tale', cancelLabel: 'Keep looking' })) return;
    setBusy('pass');
    if (await p.onPass()) { sfx.play('splash', { volume: 0.5 }); toast('Skip. Plenty more in the sea.'); }
    setBusy(null);
  };
  return (
    <div className="flex w-full flex-col gap-4 text-left">
      <Card padded="lg" className="text-center">
        <p className="text-[0.75rem] font-extrabold uppercase tracking-[0.09em] text-ink-3">{p.teller} on</p>
        <h2 className="mt-1 font-display text-[1.375rem] font-semibold leading-tight">{tale.cat.text}</h2>
        <p className="mt-1 text-[0.9375rem] text-ink-2">Two of these are true. Which one is the fib?</p>
      </Card>
      <div ref={drop}>
        <ChoiceRow<'0' | '1' | '2'> layout="stack" label="Which one is the fib?" value={pick} disabled={busy === 'lock'}
          options={tale.s.map((s, i) => ({ id: String(i) as '0' | '1' | '2', label: `${i + 1}. ${s}` }))} onPick={(id) => { setPick(id); sfx.play('tick'); }} />
      </div>
      <div>
        <p className="mb-2 text-sm font-bold text-ink-2">Your stake</p>
        <SegmentedControl label="Your stake" options={[{ value: '1', label: '1 fin' }, { value: '2', label: '2 fins' }, { value: '3', label: '3 fins' }] as const} value={stake}
          onChange={(v) => { if (busy) return; setStake(v); sfx.play('splash', { volume: 0.35, pitch: 1 + Number(v) * 0.1 }); }} />
        <div className="mt-2"><StakeWater fins={Number(stake)} /></div>
      </div>
      <div>
        {!p.online ? <p role="status" className="mb-2 text-center text-[0.9375rem] font-semibold">Guessing needs a connection.</p> : null}
        <Button size="lg" block disabled={pick === undefined || !p.online} loading={busy === 'lock'} onClick={() => void lock()}>Lock it in</Button>
        <Button variant="ghost" block className="mt-1" disabled={!p.online || busy !== null} loading={busy === 'pass'} onClick={() => void pass()}>Pass this tale</Button>
      </div>
    </div>
  );
}
