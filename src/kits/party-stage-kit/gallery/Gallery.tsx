// Every component in every state, in the order a session meets them. Presentational only, except the last
// section, which uses one ephemeral channel and appears only inside a signed-in Raft.
import { useEffect, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { Button, IconButton, PartnerGate } from '@/core/ui';
import { useSession } from '@/core/sdk';
import { BecauseInput } from '../BecauseInput';
import { ChoiceRow } from '../ChoiceRow';
import { CountdownRing } from '../CountdownRing';
import { DepthBadge } from '../DepthBadge';
import { FilterChips } from '../FilterChips';
import { FollowUp } from '../FollowUp';
import { HostLine } from '../HostLine';
import { KeepsakeTile } from '../KeepsakeTile';
import { Meter } from '../Meter';
import { PartnerOtter } from '../PartnerOtter';
import { PassThePhone } from '../PassThePhone';
import { PredictRow } from '../PredictRow';
import { PromptCard } from '../PromptCard';
import { ReadAloudBook } from '../ReadAloudBook';
import { RevealStage } from '../RevealStage';
import { SealButton } from '../SealButton';
import { SealedBubble } from '../SealedBubble';
import { SessionShell } from '../SessionShell';
import { StampTray } from '../StampTray';
import { SummaryCard } from '../SummaryCard';
import { TalkingOverlay } from '../TalkingOverlay';
import { WaitingPanel } from '../WaitingPanel';
import { partySfx } from '../sfx';
import type { OtterMood, PartnerState, StampId, Verdict, Who } from '../types';
import { ALEX, BOOK, FOLLOW_UPS, HOST_LINES, KEEPSAKES, LONG_ME, LONG_PARTNER, LONG_TEXT, LONG_WORD, MORE_KINDS, PAIRS, PROMPTS, SAM, SUMMARIES } from './fixtures';
import { TwoPhoneDemo } from './TwoPhoneDemo';

const noop = () => undefined;

export const GALLERY_SECTIONS = ['frame', 'prompt', 'answering', 'reveal', 'after', 'waiting', 'endings', 'meters', 'sounds', 'long', 'phones'] as const;
export type GallerySection = (typeof GALLERY_SECTIONS)[number];

function Block(p: { id: GallerySection; title: string; children: ReactNode }): JSX.Element {
  return (
    <section data-gallery={p.id} className="flex flex-col gap-4">
      <h1 className="border-b-2 border-line pb-1.5 font-display text-[1.375rem] font-semibold text-ink">{p.title}</h1>
      {p.children}
    </section>
  );
}

function Label(p: { children: ReactNode }): JSX.Element {
  return <p className="-mb-2 text-[0.8125rem] font-bold text-ink-2">{p.children}</p>;
}

function Frame(p: { me: Who; partner: Who }): JSX.Element {
  const [state, setState] = useState<PartnerState | 'none'>('sealed');
  const [size, setSize] = useState<'5' | '18' | 'none'>('5');
  const steps = size === 'none' ? undefined : Number(size);
  return (
    <Block id="frame" title="Frame">
      <div className="h-[19rem] overflow-hidden rounded-card border-2 border-line">
        <SessionShell title="Rather Otter" step={size === '18' ? 6 : 2} steps={steps} me={p.me} partner={p.partner}
          partnerState={state === 'none' ? undefined : state} onExit={noop}
          menu={<IconButton label="Card menu" icon={MoreHorizontal} />} footer={<SealButton ready={false} sealed={false} onSeal={noop} />}>
          <p className="text-[0.9375rem] text-ink-2">Tap the second otter for its state in words.</p>
        </SessionShell>
      </div>
      <Label>Partner state</Label>
      <FilterChips single value={[state]} onChange={(v) => setState(v[0] ?? 'none')}
        options={(['away', 'here', 'thinking', 'sealed', 'none'] as const).map((id) => ({ id, label: id }))} />
      <Label>Steps</Label>
      <FilterChips single value={[size]} onChange={(v) => setSize(v[0] ?? 'none')}
        options={[{ id: '5', label: '5 dots' }, { id: '18', label: '18 steps' }, { id: 'none', label: 'no steps' }]} />
      <Label>Otters: initials, then the platform otter, then every mood</Label>
      <div className="flex flex-wrap items-center gap-4">
        <PartnerOtter who={ALEX} size={56} />
        <PartnerOtter who={{ ...SAM, name: '' }} size={56} />
        <PartnerOtter who={{ ...SAM, color: 'not-a-colour' }} size={56} />
        <PartnerOtter who={{ ...ALEX, otter: { fur: '#8a5a3c', belly: '#f0dcc0' } }} size={56} />
        {(['idle', 'curious', 'delighted', 'smug', 'sleepy'] as OtterMood[]).map((m) => <PartnerOtter key={m} who={SAM} mood={m} size={40} silent />)}
      </div>
    </Block>
  );
}

function Prompt(p: { partner: Who }): JSX.Element {
  const [decks, setDecks] = useState<string[]>(['sweet', 'silly']);
  const [mood, setMood] = useState<string[]>(['cosy']);
  return (
    <Block id="prompt" title="Prompt">
      <PromptCard eyebrow={PROMPTS[2]!.eyebrow} depth={2} text={PROMPTS[2]!.text}
        actions={<><Button variant="ghost" onClick={noop}>Skip</Button><Button variant="secondary" onClick={noop}>Next</Button></>} />
      <PromptCard eyebrow={PROMPTS[0]!.eyebrow} depth={1} text={PROMPTS[0]!.text} />
      <PromptCard eyebrow={PROMPTS[5]!.eyebrow} depth={3} text={PROMPTS[5]!.text} note={PROMPTS[5]!.note} />
      <PromptCard size="md" from={p.partner} eyebrow={PROMPTS[3]!.eyebrow} depth={2} text={PROMPTS[3]!.text} />
      <PromptCard size="md" depth={4} text={PROMPTS[4]!.text} />
      <PromptCard text="" eyebrow="Dealing" />
      <div className="flex flex-wrap gap-2">{([1, 2, 3, 4] as const).map((d) => <DepthBadge key={d} depth={d} />)}</div>
      <Label>Filter chips: any number, then one at most</Label>
      <FilterChips value={decks} onChange={setDecks}
        options={[{ id: 'sweet', label: 'Sweet' }, { id: 'silly', label: 'Silly' }, { id: 'food', label: 'Food and drink' }, { id: 'far', label: 'Far away' }]} />
      <FilterChips single value={mood} onChange={setMood} options={[{ id: 'cosy', label: 'Cosy' }, { id: 'wide', label: 'Wide awake' }]} />
    </Block>
  );
}

function Answering(p: { partner: Who }): JSX.Element {
  const [two, setTwo] = useState<string | undefined>('0');
  const [four, setFour] = useState<string | undefined>();
  const [stack, setStack] = useState<string | undefined>('a');
  const [other, setOther] = useState('');
  const [guess, setGuess] = useState<string | undefined>('1');
  const [because, setBecause] = useState('because crumbs are my sworn enemy, and they know where I live');
  const [sealed, setSealed] = useState(false);
  return (
    <Block id="answering" title="Answering">
      <ChoiceRow value={two} onPick={setTwo} options={PROMPTS[0]!.options!.map((label, i) => ({ id: String(i), label }))} />
      <ChoiceRow value={four} onPick={setFour} options={PROMPTS[1]!.options!.map((label) => ({ id: label, label }))} />
      <ChoiceRow value={stack} onPick={setStack} allowOther={{ value: other, onChange: setOther, placeholder: 'A lighthouse, say' }}
        options={[{ id: 'a', label: 'One line each', sub: 'You only see the line before yours' }, { id: 'b', label: 'Everything', sub: 'Read as you go' }, { id: 'c', label: 'Nothing at all' }]} />
      <Label>Disabled, with an answer</Label>
      <ChoiceRow disabled value="0" onPick={noop} options={PROMPTS[6]!.options!.map((label, i) => ({ id: String(i), label }))} />
      <PredictRow label={`What will ${p.partner.name} pick?`} value={guess} onPick={setGuess}
        options={PROMPTS[0]!.options!.map((label, i) => ({ id: String(i), label }))} />
      <BecauseInput value={because} onChange={setBecause} placeholder="because…" />
      <SealButton ready={!sealed} sealed={sealed} onSeal={() => setSealed(true)} onUnseal={() => setSealed(false)} />
      <SealButton ready={false} sealed={false} onSeal={noop} />
      <SealButton ready sealed onSeal={noop} onUnseal={noop} />
    </Block>
  );
}

type Motion = 'device' | 'full' | 'reduced';

function Reveal(p: { me: Who; partner: Who }): JSX.Element {
  const [verdict, setVerdict] = useState<Verdict>('twin');
  const [effect, setEffect] = useState<'pop' | 'flip'>('pop');
  const [layout, setLayout] = useState<'side' | 'stack'>('side');
  const [motion, setMotion] = useState<Motion>('device');
  const [take, setTake] = useState(0);
  const pair = PAIRS.find((x) => x.verdict === verdict) ?? PAIRS[0]!;
  const again = <T,>(set: (v: T) => void) => (v: T[]) => {
    if (v[0] === undefined) return;
    set(v[0]);
    setTake((n) => n + 1);
  };
  const answer = (text: string | null, why?: string) => (
    <div>
      <p className="text-[1.0625rem] font-bold leading-snug">{text ?? 'Skipped this one'}</p>
      {why ? <p className="mt-1 text-[0.875rem] leading-snug text-ink-2">{why}</p> : null}
    </div>
  );
  return (
    <Block id="reveal" title="Sealed and reveal">
      <div className="grid grid-cols-4 items-center justify-items-center gap-y-5">
        <SealedBubble state="empty" />
        <SealedBubble state="mine" />
        <SealedBubble state="theirs" who={p.partner} onOpen={noop} />
        <SealedBubble state="both" who={p.partner} onOpen={noop} />
        <SealedBubble state="theirs" size="sm" who={p.partner} onOpen={noop} />
        <SealedBubble state="mine" size="sm" />
        <SealedBubble state="theirs" who={p.partner} count={3} onOpen={noop} />
        <SealedBubble state="theirs" count={12} />
      </div>
      <div className="flex justify-around">
        <SealedBubble state="theirs" size="lg" who={p.partner} count={2} onOpen={noop} />
        <SealedBubble state="both" size="lg" who={p.partner} onOpen={noop} />
      </div>
      <Label>Verdict</Label>
      <FilterChips single value={[verdict]} onChange={again(setVerdict)} options={(['twin', 'split', 'discovery', 'none'] as const).map((id) => ({ id, label: id }))} />
      <Label>Effect, layout and motion</Label>
      <FilterChips single value={[effect]} onChange={again(setEffect)} options={[{ id: 'pop', label: 'pop' }, { id: 'flip', label: 'flip' }]} />
      <FilterChips single value={[layout]} onChange={again(setLayout)} options={[{ id: 'side', label: 'side' }, { id: 'stack', label: 'stack' }]} />
      <FilterChips single value={[motion]} onChange={again(setMotion)} options={[{ id: 'device', label: 'device' }, { id: 'full', label: 'full' }, { id: 'reduced', label: 'reduced' }]} />
      <Button variant="secondary" onClick={() => setTake((n) => n + 1)}>Replay</Button>
      <div data-testid="reveal-live">
        <RevealStage key={take} me={p.me} partner={p.partner} verdict={verdict} caption={pair.caption} effect={effect} layout={layout}
          reducedMotion={motion === 'device' ? undefined : motion === 'reduced'}
          left={answer(pair.me, pair.because?.[0])} right={answer(pair.partner, pair.because?.[1])} answers={{ me: pair.me, partner: pair.partner }} />
      </div>
      <Label>Already watched (instant), one per verdict</Label>
      {PAIRS.slice(0, 4).map((x, i) => (
        <RevealStage key={i} instant me={p.me} partner={p.partner} verdict={x.verdict} caption={x.caption} layout={i === 3 ? 'stack' : 'side'}
          left={answer(x.me, x.because?.[0])} right={answer(x.partner, x.because?.[1])} answers={{ me: x.me, partner: x.partner }} />
      ))}
    </Block>
  );
}

function After(): JSX.Element {
  const [stamp, setStamp] = useState<StampId | undefined>();
  return (
    <Block id="after" title="After the reveal">
      <FollowUp text={FOLLOW_UPS[0]!} onTellMeLater={noop} onTalking={noop} />
      <FollowUp text={FOLLOW_UPS[1]!} onTellMeLater={noop} laterDone />
      <Label>Stamps: open, given, disabled</Label>
      <StampTray given={stamp} onStamp={setStamp} />
      <StampTray given="sweetest" onStamp={noop} />
      <StampTray disabled onStamp={noop} />
      {HOST_LINES.slice(0, 3).map((t) => <HostLine key={t} text={t} />)}
    </Block>
  );
}

function Waiting(p: { partner: Who }): JSX.Element {
  const [open, setOpen] = useState<'pass' | 'talk' | null>(null);
  return (
    <Block id="waiting" title="Waiting, passing, talking">
      <WaitingPanel headline="Sealed. It pops when you're both in." actions={[
        { label: 'Bank another round', hint: 'Up to three ahead', onPress: noop }, { label: 'Write a bottle', onPress: noop },
        { label: 'Warm up with Barnacle', hint: 'Solo, two minutes', onPress: noop }]} />
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={() => setOpen('pass')}>Pass the phone</Button>
        <Button variant="secondary" onClick={() => setOpen('talk')}>Talk for a bit</Button>
      </div>
      {open === 'pass' ? <PassThePhone to={p.partner} hint="Their turn to pick. No peeking." onReady={() => setOpen(null)} /> : null}
      {open === 'talk' ? <TalkingOverlay onResume={() => setOpen(null)} /> : null}
    </Block>
  );
}

function Endings(): JSX.Element {
  const [book, setBook] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <Block id="endings" title="Endings and keepsakes">
      <SummaryCard {...SUMMARIES[0]!} people={[ALEX, SAM]} primary={{ label: 'Another round', onPress: noop }} secondary={{ label: 'Back to the Sandbar', onPress: noop }}>
        <HostLine text={HOST_LINES[5]!} />
      </SummaryCard>
      <SummaryCard title={SUMMARIES[1]!.title} lines={SUMMARIES[1]!.lines} primary={{ label: 'Pick a deck', onPress: noop }} />
      <Button variant="secondary" onClick={() => setBook(true)}>Read the book</Button>
      {book ? <ReadAloudBook title={BOOK.title} pages={BOOK.pages} saved={saved} onSave={() => setSaved(true)} onClose={() => setBook(false)} /> : null}
      <div className="grid grid-cols-2 gap-3">
        {KEEPSAKES.map((k) => <KeepsakeTile key={k.title} {...k} onOpen={noop} />)}
        <KeepsakeTile kind="doodle" title="With a preview" subtitle="Any node" onOpen={noop}
          preview={<svg viewBox="0 0 120 60" className="h-full w-full text-accent" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M10 44 C24 10 40 54 56 26 C66 10 78 46 110 18" /></svg>} />
      </div>
      <div className="grid grid-cols-3 gap-2">{MORE_KINDS.map((k) => <KeepsakeTile key={k.kind} {...k} onOpen={noop} />)}</div>
    </Block>
  );
}

function Meters(): JSX.Element {
  const [value, setValue] = useState(6);
  const [ms, setMs] = useState(12_000);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => setMs((v) => Math.max(0, v - 250)), 250);
    return () => clearInterval(id);
  }, [running]);
  const stars = (value >= 9 ? 3 : value >= 6 ? 2 : value >= 3 ? 1 : 0) as 0 | 1 | 2 | 3;
  return (
    <Block id="meters" title="Meters and timers">
      <Meter label="On the same wave" value={value} of={9} stars={stars} />
      <Meter label="Cards dealt" value={14} of={20} />
      <Meter label="Nothing yet" value={3} of={0} stars={0} />
      <div className="flex gap-3">
        <Button variant="secondary" onClick={() => setValue((v) => Math.max(0, v - 1))}>One less</Button>
        <Button variant="secondary" onClick={() => setValue((v) => Math.min(9, v + 1))}>One more</Button>
      </div>
      <div className="flex items-center justify-between">
        <CountdownRing ms={ms} total={12_000} />
        <CountdownRing ms={ms} total={12_000} calm />
        <CountdownRing ms={42_000} total={60_000} size={72} />
        <CountdownRing ms={4_000} total={12_000} size={72} />
      </div>
      <Button variant="secondary" onClick={() => { if (!running) setMs(12_000); setRunning((r) => !r); }}>{running ? 'Stop the clock' : 'Run twelve seconds'}</Button>
    </Block>
  );
}

function Sounds(): JSX.Element {
  return (
    <Block id="sounds" title="Sounds">
      <div className="grid grid-cols-3 gap-3">
        {(Object.keys(partySfx) as (keyof typeof partySfx)[]).map((k) => <Button key={k} variant="secondary" className="px-2" onClick={() => partySfx[k]()}>{k}</Button>)}
      </div>
    </Block>
  );
}

/** `only` limits the page to some sections (used by the demo page for screenshots). */
/** Nothing here may spill out of its button or the screen, at any text size. */
function Long(): JSX.Element {
  const [picked, setPicked] = useState('a');
  const [other, setOther] = useState(LONG_WORD);
  const [passing, setPassing] = useState(false);
  const options = [{ id: 'a', label: LONG_WORD }, { id: 'b', label: 'Short', sub: LONG_TEXT }];
  return (
    <Block id="long" title="Long words">
      <div className="h-[24rem] overflow-hidden rounded-card border-2 border-line">
        <SessionShell title="Rather Otter and the very long evening" step={2} steps={5} me={LONG_ME} partner={LONG_PARTNER} partnerState="here" onExit={noop}
          footer={<SealButton ready sealed={false} labels={{ seal: LONG_WORD }} onSeal={noop} />}>
          <HostLine text={LONG_TEXT} />
        </SessionShell>
      </div>
      <PromptCard eyebrow={LONG_WORD} depth={4} from={LONG_PARTNER} text={LONG_TEXT} note={LONG_TEXT} />
      <FilterChips label="Long filters" options={options} value={['a']} onChange={noop} />
      <ChoiceRow label="Long answers" options={options} value={picked} onPick={setPicked} />
      <ChoiceRow label="Long answers with your own" options={options} onPick={noop} allowOther={{ value: other, onChange: setOther }} />
      <PredictRow label={`What will ${LONG_PARTNER.name} pick?`} options={options} value="a" onPick={noop} />
      <RevealStage instant me={LONG_ME} partner={LONG_PARTNER} left={<p>{LONG_TEXT}</p>} right={<p>Short</p>} verdict="split" caption={LONG_TEXT} />
      <StampTray onStamp={noop} />
      <FollowUp text={LONG_TEXT} onTellMeLater={noop} onTalking={noop} />
      <WaitingPanel headline={LONG_TEXT} actions={[{ label: LONG_WORD, hint: LONG_TEXT, onPress: noop }, { label: 'Short', onPress: noop }]} />
      <SummaryCard title={LONG_TEXT} lines={[LONG_TEXT]} people={[LONG_ME, LONG_PARTNER]} splits={[{ label: LONG_WORD, a: LONG_TEXT, b: 'Short' }]}
        primary={{ label: LONG_WORD, onPress: noop }} secondary={{ label: LONG_WORD, onPress: noop }} />
      <div className="grid grid-cols-2 gap-3"><KeepsakeTile kind="book" title={LONG_TEXT} subtitle={LONG_WORD} onOpen={noop} /></div>
      <Meter label={LONG_TEXT} value={1234} of={9999} stars={2} />
      <Button block variant="secondary" onClick={() => setPassing(true)}>Pass to a long name</Button>
      {passing ? <PassThePhone to={LONG_PARTNER} hint={LONG_TEXT} onReady={() => setPassing(false)} /> : null}
    </Block>
  );
}

export default function Gallery(p: { only?: GallerySection[] }): JSX.Element {
  const { me, partner } = useSession();
  const show = (id: GallerySection) => !p.only || p.only.includes(id);
  const left: Who = me ?? ALEX;
  const right: Who = partner ?? SAM;
  return (
    <div data-stage="StageGallery" className="mx-auto flex w-full max-w-[430px] flex-col gap-10 px-4 py-6 text-ink">
      {show('frame') ? <Frame me={left} partner={right} /> : null}
      {show('prompt') ? <Prompt partner={right} /> : null}
      {show('answering') ? <Answering partner={right} /> : null}
      {show('reveal') ? <Reveal me={left} partner={right} /> : null}
      {show('after') ? <After /> : null}
      {show('waiting') ? <Waiting partner={right} /> : null}
      {show('endings') ? <Endings /> : null}
      {show('meters') ? <Meters /> : null}
      {show('sounds') ? <Sounds /> : null}
      {show('long') ? <Long /> : null}
      {show('phones') ? (
        <Block id="phones" title="Two-phone demo">
          {!me ? <p className="text-[0.9375rem] text-ink-2">Open this page from a signed-in Raft to try it with both phones.</p>
            : partner ? <TwoPhoneDemo partner={partner} />
              : <PartnerGate><span /></PartnerGate>}
        </Block>
      ) : null}
    </div>
  );
}
