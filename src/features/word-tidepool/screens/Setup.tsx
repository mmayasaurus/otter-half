import { useState, type ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useMySetting } from '@/core/services';
import { OfflineError, useCollection, useConnection, useMe, usePartner, usePresence } from '@/core/sdk';
import { Button, PartnerGate, Screen, SegmentedControl, toast } from '@/core/ui';
import type { Dictionary } from '@/kits/word-kit';
import { useCalmMode } from '@/kits/word-play-kit';
import { Gate } from '../components/Gate';
import { BOARDS, COLL, OPEN_SETS, SETTING } from '../config';
import { STYLE_BLURB, STYLE_LABEL } from '../data/copy';
import { createPool, createSet } from '../hooks/boards';
import { useArrive } from '../hooks/useArrive';
import { useSets } from '../hooks/useSets';
import type { BoardKind, PoolDoc, Setup as Choice } from '../logic/types';
import { openSets } from '../logic/views';

const DEFAULTS: Choice = { board: 'pool', style: 'clash', way: 'ghost', length: 1 };

/** Whatever was stored, a complete and valid choice comes out. */
function sane(v: Partial<Choice>): Choice {
  return {
    board: v.board === 'lagoon' ? 'lagoon' : 'pool',
    style: v.style === 'echo' || v.style === 'coop' ? v.style : 'clash',
    way: v.way === 'live' ? 'live' : 'ghost',
    length: v.length === 3 ? 3 : 1,
  };
}

function Field({ children, text }: { children: ReactNode; text: string }) {
  return <div>{children}<p className="mt-2 text-center text-ink-2 text-balance">{text}</p></div>;
}

export function Setup() {
  return (
    <Screen title="New pool">
      <PartnerGate title="Pools take two" body="Practice works on your own. The rest starts once your partner is on the Raft.">
        <Gate>{(dict) => <Form dict={dict} />}</Gate>
      </PartnerGate>
    </Screen>
  );
}

function Form({ dict }: { dict: Dictionary }) {
  const nav = useNav();
  const arrive = useArrive();
  const me = useMe();
  const partner = usePartner();
  const presence = usePresence();
  const { online } = useConnection();
  const [calm] = useCalmMode();
  const [last, saveLast] = useMySetting<Partial<Choice>>(SETTING.lastSetup, DEFAULTS);
  const wanted = nav.query.get('style');
  const [edits, setEdits] = useState<Partial<Choice>>(wanted === 'clash' || wanted === 'echo' || wanted === 'coop' ? { style: wanted } : {});
  const choice = { ...sane(last), ...edits };
  const change = (patch: Partial<Choice>): void => setEdits((e) => ({ ...e, ...patch }));
  const { sets, loading } = useSets();
  const pools = useCollection<PoolDoc>(COLL.pools);
  const openPool = pools.docs.find((d) => d.data?.status === 'open');
  const [busy, setBusy] = useState(false);
  const coop = choice.style === 'coop';
  const name = partner?.name ?? 'Your partner';

  const reason = !online
    ? 'Shared pools need a connection to start. Practice works offline.'
    : coop && openPool
      ? "There's already a pool to clear."
      : !coop && openSets(sets) >= OPEN_SETS
        ? 'Three pools are already waiting. Finish one first.'
        : null;

  const fillPool = async (): Promise<void> => {
    setBusy(true);
    void saveLast(choice);
    try {
      if (choice.style === 'coop') arrive(`/coop/${await createPool(choice.board, dict, me, partner)}`, { replace: true });
      else {
        const id = await createSet({ ...choice, style: choice.style }, dict, me);
        arrive(choice.way === 'live' ? `/live/${id}` : `/set/${id}/b/1`, { replace: true });
      }
    } catch (err) {
      setBusy(false);
      if (!(err instanceof OfflineError)) console.warn('word-tidepool: could not fill the pool', err);
      toast(err instanceof OfflineError ? 'The connection dropped. Try again in a moment.' : 'The pool would not fill. Try again.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Field text={BOARDS[choice.board].blurb}>
        <SegmentedControl<BoardKind> label="Board" value={choice.board} onChange={(board) => change({ board })} options={[{ value: 'pool', label: 'Pool' }, { value: 'lagoon', label: 'Lagoon' }]} />
      </Field>
      <Field text={STYLE_BLURB[choice.style]}>
        <SegmentedControl<Choice['style']>
          label="Style" size="sm" value={choice.style} onChange={(style) => change({ style })}
          options={[{ value: 'clash', label: STYLE_LABEL.clash }, { value: 'echo', label: STYLE_LABEL.echo }, { value: 'coop', label: STYLE_LABEL.coop }]}
        />
      </Field>
      {!coop && (
        <>
          <Field text={choice.way === 'ghost' ? `Play now; ${name} races your trail later.` : `Both here now, one countdown.${presence.online ? '' : ` ${name} isn't around right now.`}`}>
            <SegmentedControl<Choice['way']> label="Way to play" value={choice.way} onChange={(way) => change({ way })} options={[{ value: 'ghost', label: 'Ghost' }, { value: 'live', label: 'Live' }]} />
          </Field>
          <Field text={choice.length === 1 ? 'One pool, one result.' : 'Three pools. Most wins takes the set.'}>
            <SegmentedControl<'1' | '3'> label="Length" value={choice.length === 3 ? '3' : '1'} onChange={(v) => change({ length: v === '3' ? 3 : 1 })} options={[{ value: '1', label: 'Single pool' }, { value: '3', label: 'Best of three' }]} />
          </Field>
          {calm && <p className="rounded-card bg-surface-2 p-3 text-center text-sm">Races always have a clock. For calm water, try Clear the Pool or practice.</p>}
        </>
      )}
      <div>
        <Button block size="lg" loading={busy} disabled={reason !== null || loading || pools.loading} onClick={() => void fillPool()}>Fill the pool</Button>
        {reason && (
          <div className="mt-3 flex flex-col items-center gap-2 text-center text-ink-2" role="status">
            <p>{reason}</p>
            {coop && openPool && online && <Button variant="secondary" onClick={() => nav.go(`/coop/${openPool.id}`, { replace: true })}>Go to it</Button>}
            {!online && <Button variant="secondary" onClick={() => nav.go('/practice')}>Practise</Button>}
          </div>
        )}
      </div>
    </div>
  );
}
