// Every part of the Play Surface on one page, live on two phones when signed in, with sample people when not.
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { CircleHelp } from 'lucide-react';
import { useInbox } from '@/core/services';
import { db, now, useCollection, useMySpace } from './live';
import { Button, Card, IconButton, MEMBER_COLORS, otterLookFrom, SegmentedControl, Tabs } from '@/core/ui';
import { scoreGuess, TRACE_SCORE, useDictionary } from '@/kits/word-kit';
import type { LexiconEntry, Mark } from '@/kits/word-kit';
import {
  FoundWordList, HowToSheet, LetterKeyboard, LetterRack, LetterTile, MarkLegend, mergeKeyMarks, OwnerBadge, pathLetters,
  ResultGlyphs, RoundTimer, TraceGrid, useHowTo, useRack, useVouchCount, useWordEntry, useWordPrefs, useWordToast, VouchInbox,
  VouchPrompt, WordPrefsSection, WordRow, WordToastHost,
} from '../index';
import type { FoundItem, KeyboardLayout, ToastKind, TraceHighlight } from '../index';
import { DemoMembersContext, useKitPeople } from '../owner';
import type { KitPerson } from '../owner';
import { VouchInboxView } from '../VouchInbox';
import { HIDDEN, POOL, SEARCH } from './samples';

const MODULE = 'word-play-kit';
const EVENTS = 'word-play-kit.demo';
interface DemoEvent {
  kind: 'word' | 'trace';
  word?: string;
  path?: number[];
  board?: 'pool' | 'search';
  by: string;
  at: number;
}

const VIEWS = ['letters', 'board', 'rack', 'pool', 'line', 'round', 'vouch'] as const;
type View = (typeof VIEWS)[number];

const SAM: KitPerson = { id: 'demo-sam', name: 'Sam', color: MEMBER_COLORS[0].color, joinedAt: 1, otter: otterLookFrom('sam') };
const ROBIN: KitPerson = { id: 'demo-robin', name: 'Robin', color: MEMBER_COLORS[4].color, joinedAt: 2, otter: otterLookFrom('robin') };

export default function Gallery() {
  const { signedIn } = useMySpace();
  const page = <Page signedIn={signedIn} />;
  if (signedIn) return page;
  return <DemoMembersContext value={{ me: SAM, partner: ROBIN }}>{page}</DemoMembersContext>;
}

function Page({ signedIn }: { signedIn: boolean }) {
  const [view, setView] = useState<View>(() => {
    const asked = new URLSearchParams(location.search).get('view') as View | null;
    return asked && VIEWS.includes(asked) ? asked : 'letters';
  });
  const people = useKitPeople();
  const waiting = useVouchCount();
  const inbox = useInbox().items.filter((item) => item.key?.startsWith('word-kit:vouch:')).length;
  return (
    <main className="mx-auto flex min-h-dvh max-w-[430px] flex-col bg-bg text-ink" data-ready={people.me ? 'true' : undefined} data-signed-in={signedIn}>
      <header className="flex items-center gap-2 px-4 pt-3 pb-1">
        <h1 className="flex-1 font-display text-xl font-semibold">Play Surface</h1>
        <span className="text-sm text-ink-2" data-testid="who">{people.me?.name}{waiting > 0 ? ` · ${waiting} waiting` : ''}</span>
        <span className="text-sm text-ink-2" data-testid="inbox">{inbox > 0 ? `✉ ${inbox}` : ''}</span>
      </header>
      <div className="px-4">
        <Tabs label="Parts" tabs={VIEWS.map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }))} value={view} onChange={setView} />
      </div>
      <div className="flex flex-1 flex-col pt-4">
        {view === 'letters' && <Letters />}
        {view === 'board' && <Board />}
        {view === 'rack' && <RackView />}
        {view === 'pool' && <Pool />}
        {view === 'line' && <Search />}
        {view === 'round' && <Round />}
        {view === 'vouch' && <Vouch signedIn={signedIn} />}
      </div>
    </main>
  );
}

function useEvents() {
  const { me } = useKitPeople();
  const { docs } = useCollection<DemoEvent>(EVENTS);
  const events = useMemo(() => docs.map((d) => d.data).sort((a, b) => a.at - b.at), [docs]);
  const [local, setLocal] = useState<DemoEvent[]>([]);
  const add = (event: Omit<DemoEvent, 'by' | 'at'>) => {
    const full = { ...event, by: me?.id ?? '', at: now() };
    // Signed out there is nowhere to save, so the page keeps its own list.
    db.add(EVENTS, full).catch(() => setLocal((all) => [...all, full]));
  };
  return { events: [...events, ...local], add };
}

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="px-4 pb-6">
    <h2 className="mb-2 text-sm font-bold text-ink-2">{title}</h2>
    {children}
  </section>
);

const MARKS: Mark[] = ['anchored', 'gone', 'adrift', 'gone', 'anchored'];

function Letters() {
  const { me, partner } = useKitPeople();
  const [marks, setMarks] = useState<Mark[]>();
  const [shake, setShake] = useState(0);
  return (
    <>
      <Block title="Marks">
        <WordRow length={5} letters={[...'crane']} marks={MARKS} />
        <div className="mt-3"><MarkLegend variant="compact" /></div>
      </Block>
      <Block title="Tide-wash, wobble, cursor">
        <WordRow length={5} letters={[...'spray']} marks={marks} />
        <div className="mt-2"><WordRow length={5} letters={['t', 'i']} active shake={shake} /></div>
        <div className="mt-3 flex justify-center gap-2">
          <Button size="sm" onClick={() => setMarks(marks ? undefined : MARKS)}>{marks ? 'Take back' : 'Wash in'}</Button>
          <Button size="sm" variant="secondary" onClick={() => setShake((n) => n + 1)}>Wobble</Button>
        </div>
      </Block>
      <Block title="States, owners, values, sizes">
        <div className="flex flex-wrap items-center gap-2.5">
          <LetterTile letter="a" onPress={() => undefined} />
          <LetterTile letter="b" state="picked" />
          <LetterTile letter="c" state="locked" />
          <LetterTile letter="d" state="ghost" />
          <LetterTile letter="" state="ghost" />
          <LetterTile letter="qu" value={8} />
          <LetterTile letter="e" owner={me?.id} size="lg" value={1} />
          <LetterTile letter="f" owner={partner?.id} size="lg" value={4} />
          <LetterTile letter="g" mark="anchored" owner={partner?.id} size="lg" value={2} />
          <LetterTile letter="s" size="sm" />
          <LetterTile letter="w" size="sm" mark="adrift" />
        </div>
      </Block>
      <Block title="Long rows shrink">
        <WordRow length={8} letters={[...'driftwoo']} locked={[0, 3]} />
        <div className="mt-2"><WordRow length={15} letters={[...'counterbalanced']} size="md" /></div>
      </Block>
      <Block title="Solves, legend, badges">
        <div className="mb-5 flex justify-around">
          <ResultGlyphs rows={[['gone', 'adrift', 'gone', 'gone', 'gone'], MARKS, ['anchored', 'anchored', 'anchored', 'anchored', 'anchored']]} owner={me?.id} caption={me?.name} />
          <ResultGlyphs rows={[MARKS, MARKS, MARKS, MARKS]} maxRows={2} size={12} owner={partner?.id} caption={partner?.name} />
        </div>
        <Card><MarkLegend /></Card>
        <div className="mt-3 flex items-center gap-2">
          {(['xs', 'sm', 'md'] as const).map((s) => <OwnerBadge key={s} owner={me?.id ?? ''} size={s} />)}
          {(['xs', 'sm', 'md'] as const).map((s) => <OwnerBadge key={s} owner={partner?.id ?? ''} size={s} />)}
          <OwnerBadge owner="stranger" />
        </div>
      </Block>
    </>
  );
}

const SECRET = 'shore';

function Board() {
  const { events, add } = useEvents();
  const { dict } = useDictionary('core');
  const { keyboard } = useWordPrefs();
  const [layout, setLayout] = useState<KeyboardLayout>();
  const [guesses, setGuesses] = useState(['crane']);
  const entry = useWordEntry(dict, { minLength: 3, maxLength: 8 }, {
    moduleId: MODULE,
    praise: true,
    onAccept: (r) => {
      add({ kind: 'word', word: r.word });
      if (r.word.length === 5) setGuesses((g) => [...g, r.word].slice(-3));
    },
  });
  const marks = useMemo(() => guesses.map((g) => scoreGuess(g, SECRET)), [guesses]);
  const keyMarks = useMemo(() => mergeKeyMarks(guesses, marks), [guesses, marks]);
  const items: FoundItem[] = events.filter((e) => e.kind === 'word').map((e) => ({ word: e.word ?? '', by: e.by }));
  return (
    <div className="flex flex-1 flex-col justify-between gap-3">
      <div className="flex flex-col gap-2 px-4">
        {guesses.map((g, i) => <WordRow key={g + i} length={5} letters={[...g]} marks={marks[i]} reveal="mount" size="md" />)}
        <WordRow length={Math.max(5, entry.value.length)} letters={[...entry.value]} active shake={entry.shakeKey} size="md" />
        <div className="mt-2" data-testid="found"><FoundWordList items={items} layout="chips" sort="recent" max={12} freshWord={items[items.length - 1]?.word} /></div>
        <SegmentedControl label="Layout" size="sm" options={[{ value: 'qwerty', label: 'QWERTY' }, { value: 'abc', label: 'A to Z' }]} value={layout ?? keyboard} onChange={setLayout} />
      </div>
      <div>
        <WordToastHost />
        <LetterKeyboard onKey={entry.type} onBackspace={entry.backspace} onEnter={entry.submit} onClear={entry.clear} keyMarks={keyMarks} layout={layout} dimmed={['x']} disabledKeys={['z']} enterDisabled={entry.value.length < 3} />
      </div>
    </div>
  );
}

function RackView() {
  const [letters, setLetters] = useState('driftwod');
  const { dict } = useDictionary('core');
  const list = useMemo(() => [...letters], [letters]);
  const rack = useRack(list);
  const [found, setFound] = useState<string[]>([]);
  const { me } = useKitPeople();
  const entry = useWordEntry(dict, { minLength: 3, multiset: letters, seen: new Set(found) }, { moduleId: MODULE, praise: true });
  return (
    <div className="flex flex-1 flex-col justify-between gap-4 px-4 pb-6">
      <div>
        <SegmentedControl label="Rack" size="sm" options={[{ value: 'otters', label: '6' }, { value: 'kelpies', label: '7' }, { value: 'driftwod', label: '8' }]} value={letters} onChange={setLetters} />
        <div className="mt-4"><FoundWordList items={found.map((word) => ({ word, by: me?.id ?? '', score: word.length }))} layout="chips" sort="recent" freshWord={found[found.length - 1]} onWordPress={() => undefined} /></div>
      </div>
      <WordToastHost />
      <LetterRack
        letters={rack.order} picked={rack.picked} onPick={rack.pick} onUnpick={rack.unpick} onShuffle={rack.shuffle} onClear={rack.clear}
        shake={entry.shakeKey} values={rack.order.map((ch) => ('kwf'.includes(ch) ? 4 : 1))}
        onSubmit={() => {
          const r = entry.submitWord(rack.word);
          if (r.ok) {
            setFound((f) => [...f, r.word]);
            rack.clear();
          }
        }}
      />
    </div>
  );
}

function useHighlights(events: DemoEvent[], board: 'pool' | 'search'): TraceHighlight[] {
  return events.filter((e) => e.kind === 'trace' && e.board === board).map((e) => ({ path: e.path ?? [], owner: e.by, id: String(e.at) }));
}

function Pool() {
  const { events, add } = useEvents();
  const { me, partner } = useKitPeople();
  const { dict } = useDictionary('core');
  const samples = new URLSearchParams(location.search).has('samples');
  const mine = events.filter((e) => e.kind === 'trace' && e.board === 'pool');
  const words = mine.map((e) => pathLetters(POOL, e.path ?? []));
  const entry = useWordEntry(dict, { minLength: 3, seen: new Set(words) }, { moduleId: MODULE, praise: true });
  const [concealed, setConcealed] = useState(false);
  const [live, setLive] = useState<number[]>([]);
  const highlights = [
    ...useHighlights(events, 'pool'),
    ...(samples
      ? ([
          { path: [0, 1, 2, 3], owner: me?.id ?? '' },
          { path: [14, 18, 22, 16], owner: partner?.id ?? '' },
          { path: [10, 15, 20], owner: partner?.id ?? '', tone: 'live' },
          { path: [4, 9, 13], owner: '', tone: 'hint' },
        ] satisfies TraceHighlight[])
      : []),
  ];
  return (
    <div className="flex flex-col gap-3 px-4 pb-6">
      <TraceGrid
        size={5} cells={POOL} mode="adjacent" highlights={highlights} dimmed={[24]} concealed={concealed} onPathChange={setLive}
        pathTone={live.length > 2 && dict?.has(pathLetters(POOL, live)) ? 'good' : 'neutral'}
        onCommit={(path) => {
          const r = entry.submitWord(pathLetters(POOL, path));
          if (r.ok) {
            add({ kind: 'trace', board: 'pool', path });
            return 'ok';
          }
          return r.reason === 'repeat' ? 'repeat' : 'bad';
        }}
      />
      <WordToastHost placement="top" />
      <FoundWordList items={mine.map((e, i) => ({ word: words[i], by: e.by, score: TRACE_SCORE(words[i].length) }))} layout="chips" sort="recent" />
      <Button variant="secondary" size="sm" onClick={() => setConcealed((v) => !v)}>{concealed ? 'Show letters' : 'Hide letters'}</Button>
    </div>
  );
}

function Search() {
  const { events, add } = useEvents();
  const { me, partner } = useKitPeople();
  const toast = useWordToast();
  const samples = new URLSearchParams(location.search).has('samples');
  const highlights = [
    ...useHighlights(events, 'search'),
    ...(samples
      ? ([
          { path: [0, 11, 22, 33, 44], owner: me?.id ?? '' },
          { path: [87, 86, 85, 84, 83, 82], owner: partner?.id ?? '' },
          { path: [65, 66, 67, 68, 69], owner: partner?.id ?? '', tone: 'live' },
          { path: [48, 37], owner: '', tone: 'hint' },
        ] satisfies TraceHighlight[])
      : []),
  ];
  const found = new Set(highlights.map((h) => pathLetters(SEARCH, h.path)));
  return (
    <div className="flex flex-col gap-3 px-2 pb-6">
      <TraceGrid
        size={10} cells={SEARCH} mode="line" highlights={highlights}
        onCommit={(path) => {
          const forward = pathLetters(SEARCH, path);
          const word = [forward, [...forward].reverse().join('')].find((w) => HIDDEN.includes(w));
          if (!word) {
            toast.say('rule', 'Not one of the hidden words.');
            return 'bad';
          }
          if (found.has(word)) {
            toast.say('repeat', undefined, { word });
            return 'repeat';
          }
          add({ kind: 'trace', board: 'search', path });
          toast.say('nice', undefined, { word });
          return 'ok';
        }}
      />
      <WordToastHost placement="top" />
      <p className="px-2 text-center text-ink-2">{HIDDEN.map((w) => <span key={w} className={found.has(w) ? 'mr-3 inline-block text-ink-3 line-through' : 'mr-3 inline-block'}>{w}</span>)}</p>
    </div>
  );
}

function Round() {
  const { me, partner } = useKitPeople();
  const [endsAt, setEndsAt] = useState(() => now() + 60_000);
  const [soon] = useState(() => now() + 8_000);
  // The next full five minutes, so two phones count down to the same moment.
  const [shared] = useState(() => Math.ceil((now() + 60_000) / 300_000) * 300_000);
  const [paused, setPaused] = useState(false);
  const [expired, setExpired] = useState(0);
  const howTo = useHowTo('word-play-kit-demo');
  const a = me?.id ?? '';
  const b = partner?.id ?? '';
  const items: FoundItem[] = [
    { word: 'kelp', by: a, score: 1 }, { word: 'driftwood', by: a, score: 11 }, { word: 'tide', by: b, score: 1, shared: true },
    { word: 'spume', by: b, score: 2, deep: true }, { word: 'raft', by: b, score: 1 },
  ];
  return (
    <>
      <Block title="Timers">
        <div className="flex flex-col items-start gap-3">
          <RoundTimer endsAt={endsAt} totalMs={60_000} paused={paused} onExpire={() => setExpired((n) => n + 1)} />
          <div className="flex flex-wrap items-center gap-3">
            <RoundTimer endsAt={endsAt} paused={paused} size="sm" onExpire={() => undefined} />
            <RoundTimer endsAt={soon} size="sm" onExpire={() => undefined} />
            <RoundTimer endsAt={shared} size="sm" label="Shared clock" onExpire={() => undefined} />
            <Button size="sm" variant="secondary" onClick={() => setPaused((p) => !p)}>{paused ? 'Go on' : 'Pause'}</Button>
            <Button size="sm" variant="secondary" onClick={() => setEndsAt(now() + 60_000)}>Again</Button>
          </div>
          <RoundTimer endsAt={endsAt} calm onExpire={() => undefined} onFinish={() => setExpired((n) => n + 100)} />
          <p className="text-sm text-ink-2">Ended {expired} times</p>
        </div>
      </Block>
      <Block title="Found words, chips"><FoundWordList items={items} layout="chips" sort="length" max={4} /></Block>
      <Block title="Found words, columns"><FoundWordList items={items} layout="columns" sort="alpha" /></Block>
      <Block title="Empty"><FoundWordList items={[]} layout="chips" /></Block>
      <Block title="How to play">
        <IconButton label="How to play" icon={CircleHelp} variant="soft" onClick={howTo.show} />
        <HowToSheet
          title="How the tide pool works" open={howTo.open} onClose={howTo.hide} legend
          steps={[
            { art: <div className="w-56"><WordRow length={4} letters={[...'tide']} size="md" /></div>, text: 'Swipe from stone to stone to spell a word of three letters or more.' },
            { text: 'Each stone counts once per word. Diagonals are fine.' },
            { text: 'Longer words are worth more. Catch what you can before the tide is out.' },
          ]}
        />
      </Block>
      <Block title="Settings"><Card><WordPrefsSection /></Card></Block>
    </>
  );
}

const KINDS: ToastKind[] = ['unknown', 'repeat', 'short', 'rule', 'deep-find', 'nice'];

function Vouch({ signedIn }: { signedIn: boolean }) {
  const toast = useWordToast();
  const { partner } = useKitPeople();
  const [samples, setSamples] = useState<LexiconEntry[]>(() =>
    ['snorfle', 'splooshington', 'yoinked'].map((word, i) => ({ word, status: 'asked', askedBy: partner?.id ?? '', askedIn: MODULE, askedAt: now() - (3 - i) * 3_600_000, asks: 1 })),
  );
  const decide = async (word: string) => setSamples((all) => all.filter((e) => e.word !== word));
  useEffect(() => {
    const kind = new URLSearchParams(location.search).get('toast') as ToastKind | null;
    if (kind && KINDS.includes(kind)) toast.say(kind, undefined, { word: 'snorfle', moduleId: MODULE });
  }, [toast]);
  return (
    <div className="relative flex-1">
      <Block title="Inbox, banner">{signedIn ? <VouchInbox /> : <VouchInboxView pendingForMe={samples} decide={decide} />}</Block>
      <Block title="Inbox, list">{signedIn ? <VouchInbox variant="list" showEmpty /> : <VouchInboxView variant="list" showEmpty pendingForMe={samples} decide={decide} />}</Block>
      <Block title="Prompt"><VouchPrompt word="snorfle" moduleId={MODULE} compact /></Block>
      <Block title="Toasts">
        <div className="flex flex-wrap gap-2 pb-12">
          {KINDS.map((kind) => <Button key={kind} size="sm" variant="secondary" onClick={() => toast.say(kind, undefined, { word: 'snorfle', moduleId: MODULE })}>{kind}</Button>)}
        </div>
      </Block>
      <WordToastHost />
    </div>
  );
}
