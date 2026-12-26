// /make: one route whose view follows my private draft: pick, compose, packed, on its way (spec 3.2).
import { useCallback, useEffect, useRef, useState } from 'react';
import { haptics, prefersReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { Button, Card, PartnerGate, confirmDialog, toast } from '@/core/ui';
import { WaitingPanel, partySfx } from '@/kits/party-stage-kit';
import { SENT_LINE } from '../hooks/useBackground';
import { useDesk } from '../hooks/useDesk';
import { Desk } from '../ui/Desk';
import { GlyphView } from '../ui/GlyphView';
import { Shell } from '../ui/Page';
import type { Frame } from '../ui/Page';

const frame: Frame = ({ fills: _fills, ...parts }) => <Shell title="Make a glyph" {...parts} />;
const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

export function MakeScreen() {
  const nav = useNav();
  const { online } = useConnection();
  const [sent, setSent] = useState<{ id: string; glyph: string[] } | null>(null);
  const [stage, setStage] = useState<'idle' | 'sending'>('idle');
  const [held, setHeld] = useState<'full' | 'unpaired' | null>(null);
  const desk = useDesk('desk', { enabled: stage === 'idle' && !sent });
  const { draft } = desk;

  const latest = useRef(desk);
  useEffect(() => { latest.current = desk; });
  const send = useCallback(async () => {
    const { send: go, glyph } = latest.current;
    setStage('sending');
    haptics.medium();
    partySfx.seal();
    const [r] = await Promise.all([go(), wait(prefersReducedMotion() ? 0 : 380)]);
    if (r.status === 'sent') setSent({ id: r.id, glyph });
    if (r.status === 'full' || r.status === 'unpaired') setHeld(r.status);
    if (r.status === 'error') toast('That did not go out. Give it another go.', { tone: 'warn' });
    setStage('idle');
  }, []);

  const bottles = { label: 'Write a phrase for later', onPress: () => nav.go('/bottles') };
  if (sent) {
    return frame({
      children: (
        <div className="flex flex-col gap-5 pt-2" data-testid="on-its-way">
          <Card><GlyphView glyph={sent.glyph} /></Card>
          <p className="sr-only" role="status">{SENT_LINE}</p>
          <WaitingPanel headline="On its way" actions={[
            { label: 'Make another', onPress: () => { setHeld(null); setSent(null); } },
            { label: 'Watch it', onPress: () => nav.go(`/m/${sent.id}`, { replace: true }) },
            bottles,
          ]} />
        </div>
      ),
    });
  }
  if (draft?.pick && draft.ready && stage === 'idle') {
    return frame({
      children: (
        <div className="flex flex-col gap-5 pt-2" data-testid="packed">
          <Card><GlyphView glyph={desk.glyph} /></Card>
          <p className="text-center font-display text-xl text-ink">
            {online ? 'Packed and ready. It goes out as soon as there is a free place.' : 'Packed and ready. It goes out when you are back online.'}
          </p>
          <Button variant="secondary" block onClick={desk.unpack}>Unpack and edit</Button>
          <WaitingPanel headline="Meanwhile" actions={[bottles, { label: 'Browse the shelf', onPress: () => nav.go('/shelf') }]} />
        </div>
      ),
    });
  }
  if (held && draft?.pick) {
    return frame({
      children: (
        <div className="flex flex-col gap-5 pt-2" data-testid={`held-${held}`}>
          <Card><GlyphView glyph={desk.glyph} /></Card>
          {held === 'full' ? (
            <WaitingPanel headline="Five are floating. This one waits on your desk." actions={[{ label: 'Browse the shelf', onPress: () => nav.go('/shelf') }, bottles]} />
          ) : <PartnerGate title="A glyph needs a reader" body="Yours stays right here on the desk until a second otter joins." />}
          <Button variant="ghost" block onClick={() => setHeld(null)}>Back to the glyph</Button>
        </div>
      ),
    });
  }
  const discard = async (): Promise<void> => {
    if (await confirmDialog({ title: 'Put this one down?', body: 'The phrase goes back into the sea.', confirmLabel: 'Put it down', danger: true })) {
      nav.go('/', { replace: true });
      await latest.current.discard();
    }
  };
  return <Desk desk={desk} frame={frame} sending={stage === 'sending'} onSend={() => void send()} onDiscard={() => void discard()} />;
}
