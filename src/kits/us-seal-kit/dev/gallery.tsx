import { useState, type JSX } from 'react';
import { MEMBER_COLORS, Button, SegmentedControl, toast } from '@/core/ui';
import {
  Clam, EnvelopeCard, SealedPairView, SwipeStack, TeaserField, type ClamState, type Envelope, type EnvelopeLook, type PairState,
} from '..';
import { EnvelopeSheetView } from '../OpenEnvelopeSheet';
import { LookArt } from '../looks';
import { TalkLaterList } from '../TalkLater';
import type { TalkLaterItem } from '../types';
import { CARDS, ENVELOPES, LETTER, STATES, bothIn, type Answer } from './mock';

const Text = (b: Answer): JSX.Element => <p>{b.text}</p>;
const Name = ({ children }: { children: string }): JSX.Element => <h2 className="-mb-3 text-sm font-bold text-ink-2">{children}</h2>;
const seenNow = (s: PairState<Answer>): PairState<Answer> => ({ ...s, status: s.status === 'both' ? 'revealed' : s.status, seenAt: 1 });

/** A pair you can play through: the partner's side is a button. */
export function PairPage(): JSX.Element {
  const [state, setState] = useState<PairState<Answer>>({ ready: true, status: 'empty' });
  const [teaser, setTeaser] = useState('');
  const [quiet, setQuiet] = useState('Warm');
  const both = bothIn();
  const hasMine = !!state.mine;
  const hasTheirs = !!state.theirs;
  const seal = (): void => setState(hasTheirs ? { ...both, mine: { ...both.mine!, teaser } } : { ...STATES[1]!.state, mine: { ...STATES[1]!.state.mine!, teaser } });
  const partner = (): void => setState(hasMine ? both : STATES[2]!.state);
  return (
    <>
      <SealedPairView state={state} quiet={quiet === 'Quiet'} renderBody={Text} onEdit={() => toast('Edit')} onWave={() => toast('Wave')}
        onRevealed={() => toast('onRevealed')} actions={{
          markSeen: () => setState(seenNow), unsend: async () => setState(hasTheirs ? STATES[2]!.state : STATES[0]!.state),
          sendMineNow: async () => setState((s) => ({ ...s, mine: { ...s.mine!, openToPartner: 'released', locked: true } })),
          removeMine: async () => setState((s) => ({ ...s, mine: { ...s.mine!, removed: true, body: undefined } })),
        }} />
      <TeaserField value={teaser} onChange={setTeaser} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={hasMine} onClick={seal}>Seal mine</Button>
        <Button size="sm" variant="secondary" disabled={hasTheirs} onClick={partner}>Partner seals</Button>
        <Button size="sm" variant="ghost" onClick={() => setState(STATES[0]!.state)}>Reset</Button>
      </div>
      <SegmentedControl label="Tone" options={['Warm', 'Quiet']} value={quiet} onChange={setQuiet} />
    </>
  );
}

const still = { markSeen() {}, unsend: async () => {}, sendMineNow: async () => {}, removeMine: async () => {} };
export function StatesPage(): JSX.Element {
  return (
    <>
      {STATES.map(({ name, state }) => (
        <div key={name} className="contents">
          <Name>{name}</Name>
          <SealedPairView state={state} renderBody={Text} actions={still} onEdit={() => {}} onWave={() => {}} />
        </div>
      ))}
    </>
  );
}

export function ClamsPage(): JSX.Element {
  const states: ClamState[] = ['dim', 'sealed', 'ajar', 'open'];
  return (
    <>
      {MEMBER_COLORS.slice(0, 5).map((c) => (
        <div key={c.id} className="grid grid-cols-4 gap-2">{states.map((s) => <Clam key={s} color={c.color} state={s} size={78} label={`${c.name}, ${s}`} />)}</div>
      ))}
      <div className="flex items-center gap-3">
        {states.map((s) => <Clam key={s} color={MEMBER_COLORS[1]!.color} state={s} size={28} label={s} />)}
        <span className="text-sm text-ink-2">28 px, for rows</span>
      </div>
      <Clam color={MEMBER_COLORS[0]!.color} state="sealed" teaser="finally" size={150} label="Juniper's clam, sealed" />
    </>
  );
}

export function EnvelopesPage(): JSX.Element {
  return (
    <>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.5rem),1fr))] gap-3">
        {ENVELOPES.map((x) => <EnvelopeCard key={x.envelope.id} {...x} onOpen={() => toast('Open')} onPress={() => toast('Details')} />)}
      </div>
      <Name>Rows</Name>
      <div className="flex flex-col gap-2">
        {ENVELOPES.slice(0, 4).map((x) => <EnvelopeCard key={x.envelope.id} {...x} size="row" onOpen={() => toast('Open')} />)}
      </div>
      <Name>Art, open</Name>
      <div className="flex flex-wrap justify-between">
        {(['bottle', 'letter', 'capsule'] as const).map((l) => <LookArt key={l} look={l} stage="open" days={4} size={110} />)}
      </div>
    </>
  );
}

export function SheetPage(): JSX.Element {
  const [look, setLook] = useState<EnvelopeLook>('bottle');
  const [open, setOpen] = useState(false);
  const [envelope, setEnvelope] = useState<Envelope<Answer>>(ENVELOPES[0]!.envelope);
  const show = (e: Envelope<Answer>): void => {
    setEnvelope(e);
    setOpen(true);
  };
  return (
    <>
      <SegmentedControl label="Look" options={[{ value: 'bottle', label: 'Bottle' }, { value: 'letter', label: 'Letter' }, { value: 'capsule', label: 'Capsule' }]} value={look} onChange={setLook} />
      <Button onClick={() => show(ENVELOPES[0]!.envelope)}>Ready to open</Button>
      <Button variant="secondary" onClick={() => show(ENVELOPES[3]!.envelope)}>Waits for a date</Button>
      <Button variant="secondary" onClick={() => show(ENVELOPES[4]!.envelope)}>Already opened</Button>
      <EnvelopeSheetView envelope={envelope} look={look} open={open} onClose={() => setOpen(false)} renderBody={Text} onOpened={(r) => toast(r.told ? 'Told' : 'Not told')}
        actions={{
          open: async (_id, told) => { setEnvelope((e) => ({ ...e, state: 'opened', openedAt: Date.now(), body: LETTER, tellSender: told })); return { told }; },
          tellNow: async () => setEnvelope((e) => ({ ...e, tellSender: true })),
          done: async () => setEnvelope((e) => ({ ...e, state: 'openable' })),
        }} />
    </>
  );
}

export function SwipePage(): JSX.Element {
  const [log, setLog] = useState<string[]>([]);
  return (
    <>
      <SwipeStack cards={CARDS} keyOf={(c) => c.id} describe={(c) => c.name} allowLater onUndo={() => setLog((l) => l.slice(0, -1))}
        onVote={(c, v) => setLog((l) => [...l, `${c.name}: ${v}`])} onEmpty={() => toast('onEmpty')} renderCard={(c) => (
          <div className="flex h-full flex-col items-center justify-center gap-3 bg-play-soft p-6 text-center">
            <span className="text-7xl" aria-hidden="true">{c.emoji}</span>
            <h3 className="font-display text-2xl">{c.name}</h3>
            <p className="text-ink-2">{c.note}</p>
          </div>
        )} />
      <p className="text-sm text-ink-2" data-testid="log">{log.join(' · ')}</p>
    </>
  );
}

const T0 = Date.now();
const talk = (id: string, text: string, by: string, over: Partial<TalkLaterItem> = {}): TalkLaterItem =>
  ({ id, text, by, where: 'in-person', at: T0, target: { module: 'us-decks', kind: 'card', id, title: 'Deep Water, card 12', emoji: '🃏' }, ...over });
export function TalkPage(): JSX.Element {
  const [items, setItems] = useState([
    talk('t1', 'What would you like more of this spring?', 'juniper'),
    talk('t2', 'Where do we keep the spare key, and is it wise?', 'wren'),
    talk('t3', 'Which part of home feels most like home?', 'juniper', { doneAt: T0 }),
  ]);
  const [empty, setEmpty] = useState('List');
  return (
    <>
      <SegmentedControl label="Show" options={['List', 'Empty']} value={empty} onChange={setEmpty} />
      <TalkLaterList items={empty === 'Empty' ? [] : items} actions={{
        markTalked: async (id, done) => setItems((l) => l.map((i) => (i.id === id ? { ...i, doneAt: done === false ? undefined : T0 } : i))),
        moveTalkLater: async (id) => setItems((l) => l.filter((i) => i.id !== id)),
        removeTalkLater: async (id) => setItems((l) => l.filter((i) => i.id !== id)),
      }} />
    </>
  );
}
