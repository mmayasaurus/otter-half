// A small unexported screen that runs every part of the kit against a scratch collection, for e2e.play.mjs and the
// demo page's "Live" tab. It needs a signed-in Raft.
import { useState, type JSX } from 'react';
import { now } from '@/core/sdk';
import { Button, Section, TextField, toast } from '@/core/ui';
import type { UsRef } from '@/kits/us-common-kit';
import {
  EnvelopeCard, OpenEnvelopeSheet, ResponseTray, SaveForLaterButton, SealedPairView, SwipeStack, TalkLaterSheet, TeaserField,
  sealEnvelope, sealErrorMessage, useBlindMatch, useEnvelopes, useSealedPair, type Envelope, type RevealRule,
} from './index';

const COLL = 'us-seal-kit.playground';
type Body = { text: string };
const OPTIONS = ['tidepools', 'pancakes', 'stargazing'];
const TOPIC: UsRef = { module: 'us-decks', kind: 'card', id: 'play-1', title: 'A question worth an evening', emoji: '🃏' };

export function Playground(): JSX.Element {
  return (
    <>
      <Pair />
      <Envelopes />
      <Match />
      <Talk />
    </>
  );
}

function Pair(): JSX.Element {
  const pairId = new URLSearchParams(window.location.search).get('pair') ?? 'day-1';
  const pair = useSealedPair<Body>(COLL, pairId, { lapseHours: 72 });
  const { state } = pair;
  const [text, setText] = useState<string>();
  const [teaser, setTeaser] = useState('');
  const [editing, setEditing] = useState(false);
  const value = text ?? state.draft?.text ?? '';
  const composing = editing || !state.mine;
  const run = async (work: Promise<void>): Promise<void> => {
    try {
      await work;
      setEditing(false);
      setText(undefined);
    } catch (e) {
      toast(sealErrorMessage(e), { tone: 'warn' });
    }
  };
  return (
    <Section title="Pair">
      <div className="flex flex-col gap-3" data-testid="pair">
        <SealedPairView state={state} actions={pair} renderBody={(b) => <p>{b.text}</p>} onRevealed={() => toast('Revealed')}
          onEdit={() => { setText(state.mine?.body?.text ?? ''); setEditing(true); }} />
        {composing && (
          <>
            <TextField label="Your answer" value={value} onChange={(v) => { setText(v); if (!editing) pair.saveDraft({ text: v }); }} />
            <TeaserField value={teaser} onChange={setTeaser} />
            <Button disabled={!value.trim()} onClick={() => void run(editing ? pair.editBeforeReveal({ text: value }) : pair.seal({ text: value }, teaser ? { teaser } : undefined))}>
              {editing ? 'Save the change' : 'Seal it'}
            </Button>
          </>
        )}
      </div>
    </Section>
  );
}

function Envelopes(): JSX.Element {
  const inbox = useEnvelopes<Body>(COLL, { box: 'inbox' });
  const sent = useEnvelopes<Body>(COLL, { box: 'sent' });
  const opened = useEnvelopes<Body>(COLL, { box: 'opened' });
  const [current, setCurrent] = useState<Envelope<Body>>();
  const [open, setOpen] = useState(false);
  const send = (label: string, rule: RevealRule, announce?: boolean): void => {
    sealEnvelope(COLL, { label, rule, body: { text: `Inside: ${label}` }, announce }).catch((e: unknown) => toast(sealErrorMessage(e)));
  };
  const show = (e: Envelope<Body>): void => {
    setCurrent(e);
    setOpen(true);
  };
  const box = (name: string, list: Envelope<Body>[]): JSX.Element => (
    <div data-testid={name} className="flex flex-col gap-2">
      <h3 className="text-sm font-bold text-ink-2">{name}</h3>
      {list.map((e) => <EnvelopeCard key={e.id} envelope={e} look={e.rule.type === 'at' ? 'capsule' : e.rule.type === 'author' ? 'letter' : 'bottle'} size="row" onOpen={() => show(e)} onPress={() => show(e)} />)}
    </div>
  );
  return (
    <Section title="Envelopes">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => send('Soon', { type: 'at', when: now() + 6000 })}>Seal for 6 s</Button>
          <Button size="sm" onClick={() => send('A rough day', { type: 'reader-choice', label: 'the day went sideways' })}>Seal for a mood</Button>
          <Button size="sm" onClick={() => send('After pancakes', { type: 'after', ref: TOPIC })}>Seal for after</Button>
        </div>
        {box('Inbox', inbox)}
        {box('Sent', sent)}
        {box('Opened', opened)}
        <OpenEnvelopeSheet collection={COLL} envelope={current} look={current?.rule.type === 'at' ? 'capsule' : 'bottle'} open={open} onClose={() => setOpen(false)}
          renderBody={(b) => <p>{b.text}</p>} onOpened={({ told }) => toast(told ? 'Opened, told' : 'Opened quietly')} />
      </div>
    </Section>
  );
}

function Match(): JSX.Element {
  const match = useBlindMatch(COLL, 'deck-1', OPTIONS, { shareDone: true });
  return (
    <Section title="Blind match">
      <SwipeStack cards={match.queue} keyOf={(id) => id} describe={(id) => id} onVote={(id, v) => match.vote(id, v)} onUndo={(id) => match.unvote(id)}
        renderCard={(id) => <div className="flex h-full items-center justify-center font-display text-3xl">{id}</div>} />
      <p data-testid="matches">Matches: {match.matches.join(', ') || 'none yet'}</p>
      <p data-testid="both-done">{match.bothDone ? 'Both finished' : 'Not both finished'}</p>
    </Section>
  );
}

function Talk(): JSX.Element {
  const [open, setOpen] = useState(false);
  return (
    <Section title="Replies and talk later">
      <div className="flex flex-col gap-3">
        <div data-testid="tray"><ResponseTray target={TOPIC} askMore={['Which evening?']} /></div>
        <SaveForLaterButton target={TOPIC} text={TOPIC.title} where="in-person" />
        <Button variant="ghost" onClick={() => setOpen(true)}>Open the list</Button>
        <TalkLaterSheet open={open} onClose={() => setOpen(false)} />
      </div>
    </Section>
  );
}
