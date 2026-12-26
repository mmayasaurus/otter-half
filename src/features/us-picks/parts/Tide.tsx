// The tide stage: one go, written down. The same component plays the show, whoever set it going.
import { useState, type ReactElement } from 'react';
import { useConnection, db } from '@/core/sdk';
import { day } from '@/core/services';
import { Button, Stack, confirmDialog } from '@/core/ui';
import { BEFORE_TIDE, lineFor } from '../copy';
import { getPick, later, spin } from '../data';
import { usePicks, useWorld } from '../hooks';
import { sameAsk } from '../logic/tide';
import { PICKS, type Pick } from '../types';
import { useAct, usePeople } from '../useAct';
import { Clams } from './Clams';
import { Coin, Wheel } from './Instruments';

export function TideStage({ pick, onShown }: { pick: Pick; /** the show is over */ onShown(): void }): ReactElement {
  const people = usePeople();
  const { today } = useWorld();
  const { online } = useConnection();
  const { picks } = usePicks();
  const { busy, run } = useAct(pick.id);
  const [shuffle, setShuffle] = useState(false);
  const [ready, setReady] = useState(false);
  const [redoOf, setRedoOf] = useState<string>();
  const tool = pick.tide?.tool ?? 'wheel';
  const done = pick.status === 'decided';

  const begin = async (): Promise<void> => {
    const before = sameAsk(pick, picks, today, (ts) => day.key(ts));
    if (before?.result) {
      const go = await confirmDialog({ title: 'Ask anyway?', body: `The tide already answered this today: ${before.options[before.result.winner]?.title}.`, confirmLabel: 'Ask anyway', cancelLabel: 'Fair enough', icon: '🌊' });
      if (!go) return;
      setRedoOf(before.id);
    }
    if (tool === 'clams') setShuffle(true);
    else if (getPick(pick.id)?.status === 'open') spin(people, pick, before?.id);
  };
  const tap = async (slot: number): Promise<void> => {
    if ((await run({ type: 'clam', slot, ...(redoOf ? { redoOf } : {}) })) === 'won' && redoOf) later(db.merge(PICKS, redoOf, { redoneBy: pick.id }));
  };
  const verb = tool === 'coin' ? 'Flip it' : tool === 'wheel' ? 'Spin it' : 'Shuffle';
  const outOfReach = tool === 'clams' && !online && !done;
  const rounds = pick.tide?.rounds ?? (pick.result ? [pick.result.winner] : []);

  return (
    <Stack gap={5}>
      {tool === 'coin' ? <Coin pick={pick} rounds={rounds} play={done} onDone={onShown} />
        : tool === 'wheel' ? <Wheel pick={pick} rounds={rounds} play={done} onDone={onShown} />
          : <Clams pick={pick} shuffle={shuffle} busy={busy} onTap={(slot) => void tap(slot)} onReady={() => setReady(true)} onDone={onShown} />}
      {!done && (
        <div className="grid gap-2 text-center">
          {tool === 'clams' && ready ? <p className="font-display text-2xl font-semibold" role="status">Tap a clam</p>
            : <Button block size="lg" disabled={shuffle || outOfReach} onClick={() => void begin()}>{verb}</Button>}
          <p className="text-ink-2">{outOfReach ? 'The clams need a connection. Coin and wheel work anywhere.' : lineFor(BEFORE_TIDE, pick.id)}</p>
          {pick.tide?.best3 && <p className="text-sm text-ink-2">Best of three.</p>}
        </div>
      )}
      {done && <p className="text-center font-display text-2xl" aria-hidden="true">…</p>}
    </Stack>
  );
}
