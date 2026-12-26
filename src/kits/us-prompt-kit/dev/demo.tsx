// The kit's own page. Open it plain for a gallery of everything (no sign-in needed), or with ?bench=main for the
// two-phone bench. ?theme=dark presets the theme, ?part=Answers shows one part and ?text=200 doubles the text. Development only.
import { StrictMode, useMemo, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Member } from '@/core/sdk';
import { Button, Card, Chip, Screen, UiRoot, otterLookFrom } from '@/core/ui';
import type { AnswerForm, AnswerValue, DealtCard, DialDepth, Prompt, TopicTag } from '..';
import { AnswerInput, AnswerPairView, AnswerView, DealNotice, DepthBadge, PromptCard, isComplete } from '..';
import { TOPIC_DEFAULT } from '../topics';
import { CompactDial, DepthDialView } from '../ui/DepthDial';
import { DivePactView } from '../ui/DivePact';
import { ComposerForm } from '../ui/PromptComposer';
import { TopicSwitchesView } from '../ui/TopicSwitches';
import { PeopleProvider, usePeople } from '../ui/people';
import { Bench } from './bench';

const query = new URLSearchParams(location.search);
const theme = query.get('theme');
if (theme) document.documentElement.dataset.theme = theme;
const only = query.get('part');
if (query.get('text') === '200') document.documentElement.style.fontSize = '200%';

const ME: Member = { id: 'demo-me', name: 'Pebble', color: '#1e9e94', otter: otterLookFrom('pebble'), joinedAt: 1 };
const THEM: Member = { id: 'demo-them', name: 'Marlow', color: '#e8674f', otter: otterLookFrom('marlow'), joinedAt: 2 };

const base = { topics: [], pack: 'demo', apartOk: true, sameRoomOk: true, askMore: ['Why that one?', 'What nearly won?'] };
const P: Record<Exclude<AnswerForm, 'photo'>, Prompt> = {
  text: { ...base, id: 'demo-1', depth: 2, form: 'text', secs: 75, text: 'What did {partner} do lately that made an ordinary day easier?' },
  finish: { ...base, id: 'demo-2', depth: 1, form: 'finish', secs: 30, text: 'The smell that instantly puts me in a good mood is…' },
  'pick-one': { ...base, id: 'demo-3', depth: 1, form: 'pick-one', secs: 15, guessable: true, text: 'What kind of company would suit you best this evening?', options: ['Chatty', 'Quietly side by side', 'Silly', 'Solo, with the odd check-in and a cup of something warm'] },
  'pick-many': { ...base, id: 'demo-4', depth: 1, form: 'pick-many', secs: 20, text: 'Pick up to three things that make a morning a good one.', options: ['No alarm', 'A hot drink in silence', 'Sunlight', 'Music', 'A proper breakfast'] },
  'this-or-that': { ...base, id: 'demo-5', depth: 1, form: 'this-or-that', secs: 10, guessable: true, text: 'Tonight, in spirit?', options: ['Blanket burrito', 'Kitchen dance floor'] },
  slider: { ...base, id: 'demo-6', depth: 1, form: 'slider', secs: 10, guessable: true, text: 'Right now my social battery is…', slider: { left: 'running on fumes', right: 'fully charged' } },
  emoji: { ...base, id: 'demo-7', depth: 1, form: 'emoji', secs: 15, text: 'Your day so far, in up to three emoji.' },
};
const DEEP: Prompt = { ...base, id: 'demo-8', depth: 3, form: 'text', secs: 120, text: "When you're having a hard week, what helps most from me?", why: 'Saying it on a calm day can make it easier to offer on a rough one.' };
const DIVE: Prompt = { ...base, id: 'demo-9', depth: 4, form: 'text', secs: 180, text: 'What are you a little afraid to want?', why: 'Naming it out loud sometimes makes it lighter to carry.' };

const dealt = (prompt: Prompt, more: Partial<DealtCard> = {}): DealtCard =>
  ({ index: 0, prompt, source: 'pack', at: 0, held: false, veiled: false, swapsLeft: 3, ...more });

function Part({ title, children }: { title: string; children: ReactNode }): ReactElement | null {
  if (only && only !== title) return null;
  return <section className="flex flex-col gap-4"><h2 className="font-display text-2xl text-ink">{title}</h2>{children}</section>;
}
const Note = ({ children }: { children: ReactNode }): ReactElement => <p className="text-sm font-semibold text-ink-2">{children}</p>;

function Cards(): ReactElement {
  const [n, setN] = useState(0);
  const deck = [P.text, DEEP, P['pick-one'], DIVE];
  const [open, setOpen] = useState(false);
  return (
    <>
      <PromptCard prompt={dealt(deck[n % deck.length]!)} onSwap={() => setN(n + 1)} onRetire={() => setN(n + 1)} extraActions={[{ label: 'Save for in person', onSelect: () => {} }]} />
      <Note>With its reason open</Note>
      <PromptCard prompt={DEEP} showWhy />
      <Note>Written by the partner, and an echo</Note>
      <PromptCard prompt={dealt({ ...P.text, id: 'cu.1', pack: 'custom', text: 'If we had a free Saturday and no plans, where would you take me?' }, { source: 'custom', askedBy: THEM.id, askedFor: ME.id })} onSwap={() => {}} onRetire={() => {}} />
      <PromptCard prompt={dealt(P.finish, { source: 'echo', echoOf: { day: '2026-03-14' } })} size="compact" />
      <Note>Veiled on this phone</Note>
      <PromptCard prompt={dealt(P.text, { veiled: !open })} onUnveil={() => setOpen(true)} />
      <PromptCard prompt={dealt(P.finish, { veiled: true, veiledFor: 'retired' })} />
      <Note>Table size</Note>
      <PromptCard prompt={P.text} size="table" />
    </>
  );
}

function Answers(): ReactElement {
  const [values, set] = useState<Partial<Record<string, AnswerValue | undefined>>>({ 'pick-many': { form: 'pick-many', picks: [0, 2] }, emoji: { form: 'emoji', emoji: ['🥰', '🌊'] } });
  const forms: [string, Prompt, { echo?: boolean; mode?: 'guess' }][] = [
    ...(Object.keys(P) as (keyof typeof P)[]).map((k): [string, Prompt, object] => [k, P[k], {}]),
    ['echo', P.text, { echo: true }], ['guess', P['pick-one'], { mode: 'guess' }],
  ];
  return (
    <>
      {forms.map(([key, prompt, more]) => (
        <Card key={key}>
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><Note>{key}</Note><Chip size="sm" selected={isComplete(prompt, values[key])}>{isComplete(prompt, values[key]) ? 'complete' : 'not yet'}</Chip></div>
            {key !== 'finish' && <p className="font-display text-xl text-ink">{prompt.text.replace('{partner}', THEM.name)}</p>}
            <AnswerInput prompt={prompt} value={values[key]} onChange={(v) => set((s) => ({ ...s, [key]: v }))} {...more} />
          </div>
        </Card>
      ))}
    </>
  );
}

function Views(): ReactElement {
  const pairs: [Prompt, AnswerValue, AnswerValue][] = [
    [P['pick-one'], { form: 'pick-one', pick: 1, note: 'It has been a loud week.' }, { form: 'pick-one', pick: 1 }],
    [P['this-or-that'], { form: 'this-or-that', pick: 0 }, { form: 'this-or-that', pick: 1, note: 'Shoes off, obviously.' }],
    [P.slider, { form: 'slider', at: 30 }, { form: 'slider', at: 82 }],
    [P.slider, { form: 'slider', at: 61 }, { form: 'slider', at: 66 }],
    [P['pick-many'], { form: 'pick-many', picks: [0, 2] }, { form: 'pick-many', picks: [2, 3, 4] }],
    [P.text, { form: 'text', text: 'You refilled the water jug without saying a word about it. I noticed.' }, { form: 'text', text: 'You laughed at my terrible joke in the queue.\nBoth times.' }],
  ];
  const singles: [Prompt, AnswerValue][] = [
    [P.finish, { form: 'finish', text: 'rain on warm pavement' }], [P.emoji, { form: 'emoji', emoji: ['😴', '☀️', '🔥'] }],
    [P.slider, { form: 'slider', at: 12 }], [P['pick-one'], { form: 'pick-one', pick: 2 }], [P.text, { form: 'echo', still: 'mostly', note: 'Less often, but yes.' }],
  ];
  return (
    <>
      {pairs.map(([p, a, b], i) => <Card key={i}><div className="flex flex-col gap-3"><Note>{p.text.replace('{partner}', THEM.name)}</Note><AnswerPairView prompt={p} mine={a} theirs={b} /></div></Card>)}
      {singles.map(([p, v], i) => <Card key={i}><AnswerView prompt={p} value={v} by={THEM.id} /></Card>)}
      <Card><div className="flex flex-col gap-2">{singles.map(([p, v], i) => <AnswerView key={i} compact prompt={p} value={v} by={i % 2 ? ME.id : THEM.id} />)}</div></Card>
    </>
  );
}

function Consent(): ReactElement {
  const { me } = usePeople();
  const [mine, setMine] = useState<DialDepth>(3);
  const theirs: DialDepth = 2;
  const together = Math.min(mine, theirs) as DialDepth;
  const [on, setOn] = useState<Partial<Record<TopicTag, boolean>>>({ money: true });
  const [muted, setMuted] = useState<TopicTag[]>(['future']);
  const [pact, setPact] = useState({ mine: false, agreed: false });
  const sample = useMemo(() => ({
    isOn: (t: TopicTag) => (on[t] ?? TOPIC_DEFAULT[t]) && TOPIC_DEFAULT[t], mine: (t: TopicTag) => on[t] ?? TOPIC_DEFAULT[t],
    setMine: (t: TopicTag, v: boolean) => setOn((s) => ({ ...s, [t]: v })), isMuted: (t: TopicTag) => muted.includes(t),
    muteQuietly: (t: TopicTag, v: boolean) => setMuted((s) => (v ? [...s, t] : s.filter((x) => x !== t))),
  }), [on, muted]);
  const pactApi = {
    ...pact, setMine: (v: boolean) => setPact({ mine: v, agreed: v }), confirmBoth: () => setPact({ mine: true, agreed: true }), clear: () => setPact({ mine: false, agreed: false }),
  };
  const dial = <DepthDialView mine={mine} together={together} me={me} splashUntil="2026-12-31" onPick={setMine} />;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">{([1, 2, 3, 4] as const).map((d) => <DepthBadge key={d} depth={d} />)}{([1, 4] as const).map((d) => <DepthBadge key={d} depth={d} size="sm" />)}<CompactDial effective={together}>{dial}</CompactDial></div>
      <Card>{dial}</Card>
      <Card><TopicSwitchesView topics={sample} /></Card>
      <Card><div className="flex flex-col gap-4"><DivePactView pact={pactApi} mode="two-phones" minutes={15} normal={2} /><DivePactView pact={pactApi} mode="one-phone" minutes={25} normal={2} /><DivePactView pact={pactApi} mode="one-phone" minutes={10} normal={2} /></div></Card>
    </>
  );
}

function Gallery(): ReactElement {
  return (
    <PeopleProvider value={{ me: ME, partner: THEM }}>
      <Screen title="Prompt Kit" back={false}>
        <div className="flex flex-col gap-9 pb-10">
          <Part title="Cards"><Cards /></Part>
          <Part title="Answers"><Answers /></Part>
          <Part title="Side by side"><Views /></Part>
          <Part title="Consent"><Consent /></Part>
          <Part title="Writing"><Card><ComposerForm onSave={async () => {}} /></Card></Part>
          <Part title="No card">
            <Card><DealNotice deal={{ status: 'empty' }} onTopics={() => {}} onWrite={() => {}} /></Card>
            <Card><DealNotice deal={{ status: 'loading', offline: true }} /></Card>
            <DealNotice deal={{ status: 'loading' }} />
          </Part>
          {!only && <Button variant="secondary" onClick={() => { document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; }}>Switch theme</Button>}
        </div>
      </Screen>
    </PeopleProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>{query.get('bench') ? <Bench /> : <Gallery />}<UiRoot /></StrictMode>,
);
