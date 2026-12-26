// The one place of the kit that talks to the SDK: a real SealedPairPanel between two phones (collection 'rpg-ui.demo').
import { useState, type JSX } from 'react';
import { usePref } from '@/core/prefs';
import { db, useCollection, useConnection, useMe, usePartner, useSession } from '@/core/sdk';
import { Button, EmptyState, SegmentedControl, Spinner } from '@/core/ui';
import { SealedPairPanel } from '../SealedPairPanel';
import { sealStateOf } from '../seal';
import type { RevealStyle, SealWhat } from '../types';

const COLL = 'rpg-ui.demo';
interface DemoDoc { v: 1; what: SealWhat; pick: string; locked: boolean; round: number }
/** Two different lists, so that a pick can only be on the other phone if it leaked there. */
const PICKS = [
  ['Soup with opinions', 'A very long loaf', 'Pickled something', 'Three small pies'],
  ['Kettle biscuits', 'A bowl of clams', 'Seaweed crisps', 'One perfect pear'],
];
const STYLES: RevealStyle[] = ['shell', 'kettle', 'envelope'];
const words = (s: string): { value: RevealStyle; label: string } => ({ value: s as RevealStyle, label: `${s[0].toUpperCase()}${s.slice(1)}` });

function Table(): JSX.Element {
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const { docs, loading } = useCollection<DemoDoc>(COLL);
  const [style, setStyle] = useState<RevealStyle>('shell');
  const [seen, setSeen] = usePref('rpg-ui.demoSeen', '');
  if (loading) return <Spinner />;

  const round = Math.max(1, ...docs.map((d) => d.data.round));
  const current = (id?: string): DemoDoc | undefined => docs.find((d) => d.id === id && d.data.round === round)?.data;
  const mine = current(me.id);
  const theirs = current(partner?.id);
  const locked = Boolean(mine?.locked);
  const theirsLocked = Boolean(theirs?.locked);
  const state = sealStateOf({ mine: { locked }, theirsLocked, bothLocked: locked && theirsLocked });
  const save = (over: Partial<DemoDoc>): void => {
    void db.set<DemoDoc>(COLL, me.id, { v: 1, what: 'pick', pick: mine?.pick ?? '', locked, round, ...over });
  };
  const options = PICKS[partner && me.id > partner.id ? 1 : 0];
  const key = `${[me.id, partner?.id ?? ''].sort()[0]}:${round}`;
  return (
    <div className="flex flex-col gap-4" data-testid="pair-demo" data-round={round}>
      <p className="text-center font-display text-lg">Round {round}. What are you bringing to the pot-luck?</p>
      <SegmentedControl label="Reveal style" options={STYLES.map(words)} value={style} onChange={setStyle} />
      <SealedPairPanel
        state={state} what="pick" partnerName={partner?.name ?? ''} revealStyle={style} revealKey={key} revealed={seen === key} onRevealed={() => setSeen(key)}
        offline={!online} canSeal={Boolean(mine?.pick)} sealHint="Pick something first" onSeal={() => save({ locked: true })} onUnseal={() => save({ locked: false })}
        mine={state === 'draft' || state === 'theirs-sealed' ? (
          <div role="radiogroup" aria-label="My pick" className="grid grid-cols-2 gap-2">
            {options.map((o) => (
              <button key={o} type="button" role="radio" aria-checked={mine?.pick === o} className="rpgu-signal rpgu-press" onClick={() => save({ pick: o })}>{o}</button>
            ))}
          </div>
        ) : <p className="font-display text-lg">{mine?.pick}</p>}
        theirs={<p className="font-display text-lg">{theirs?.pick}</p>}
        footer={state === 'both' && <Button block onClick={() => save({ pick: '', locked: false, round: round + 1 })}>Next round</Button>}
      />
    </div>
  );
}

export function PairDemo(): JSX.Element {
  const { status } = useSession();
  if (status === 'loading') return <Spinner />;
  return status === 'ready' ? <Table /> : <EmptyState title="No Raft on this phone" body="Sign in to the app first; this page then syncs for real." />;
}
