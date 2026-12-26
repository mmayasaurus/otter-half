// The copy desk: a page for writers. Try a line against the lint, read the whole bank, look up a word.
// Dev only, never part of the app: http://127.0.0.1:5173/src/kits/meta-voice/dev/demo.html
import { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Badge, Card, Chip, OtterAvatar, Row, SegmentedControl, Stack, Switch, Tabs, TextArea, TextField, OTTER_FURS } from '@/core/ui';
import { useSession } from '@/core/sdk';
import {
  GLOSSARY, lintCopy, lintShape, RULE_HINT, say, ToneScope, useNames, usePlainWords, useSay, useTone,
  type LineKey, type Tone, type Vars,
} from '..';
import { BANK } from '../lines';

const KINDS = [
  { value: 'line', label: 'Screen', key: 'line' },
  { value: 'notice', label: 'Notice', key: 'notice.partner.x.title' },
  { value: 'feed', label: 'Wake', key: 'feed.x' },
  { value: 'calm', label: 'Calm', key: 'calm.x' },
] as const;
const TRY = [
  '{sender} left you something',
  "You haven't answered today's question!",
  '{partner} is waiting for you',
  'A new question washed up.',
  'Hurry, only 2 hours left',
  'Opens when your partner answers',
  'Enter your Tide Code',
];
const VARS: Vars = {
  sender: 'Sam', name: 'Sam', a: 'Sam', b: 'Alex', n: 3, otter: 'Pebble', raft: 'the Raft', me: 'Sam', game: 'Sea Battle',
  feature: 'Word Dive', list: 'Groceries', album: 'Spring', title: 'First Light', thing: 'a hammock', touch: 'chirp',
};
const FAMILIES = [...new Set(Object.keys(BANK).map((key) => key.split('.')[0]!))];

function Check() {
  const [text, setText] = useState(TRY[1]!);
  const [kind, setKind] = useState<(typeof KINDS)[number]['value']>('line');
  const issues = useMemo(() => {
    const strings = { [KINDS.find((item) => item.value === kind)!.key]: text };
    return [...lintCopy(strings), ...lintShape(strings)];
  }, [text, kind]);
  return (
    <Stack gap={4}>
      <SegmentedControl label="Where it appears" options={KINDS} value={kind} onChange={setKind} />
      <TextArea label="Your line" value={text} onChange={setText} />
      <div aria-live="polite">
        {issues.length === 0 ? (
          <Card>
            <Row gap={3} align="center">
              <OtterAvatar look={{ ...OTTER_FURS[2]! }} mood="happy" size={56} />
              <p className="font-display text-lg text-ink">Ready to sail.</p>
            </Row>
          </Card>
        ) : (
          <Stack gap={3}>
            {issues.map((issue) => (
              <Card key={issue.rule}>
                <Badge tone="accent">{issue.rule}</Badge>
                <p className="mt-2 font-bold break-words text-ink">“{issue.excerpt}”</p>
                <p className="mt-1 text-sm text-ink-2">{RULE_HINT[issue.rule]}</p>
              </Card>
            ))}
          </Stack>
        )}
      </div>
      <div>
        <p className="mb-2 px-1 text-sm font-bold text-ink-2">Or try one of these</p>
        <Row gap={2} wrap>
          {TRY.map((line) => <Chip key={line} selected={line === text} onClick={() => setText(line)}>{line}</Chip>)}
        </Row>
      </div>
    </Stack>
  );
}

function Lines({ family, solo, search }: { family: string; solo: boolean; search: string }) {
  const tone = useTone();
  const keys = (Object.keys(BANK) as LineKey[]).filter((key) => key.split('.')[0] === family || search !== '');
  const rows = keys.map((key) => {
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) seen.add(say(key, { ...VARS, partner: solo ? null : 'Alex' }, { tone, seed: `${key}|${i}` }));
    return { key, lines: [...seen] };
  }).filter((row) => `${row.key} ${row.lines.join(' ')}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <Stack gap={2}>
      {rows.map((row) => (
        <Card key={row.key}>
          <p className="text-xs font-bold break-words text-ink-3">{row.key}</p>
          {row.lines.map((line) => <p key={line} className="mt-1 text-ink">{line}</p>)}
        </Card>
      ))}
      {rows.length === 0 && <p className="text-ink-2">{say('empty.search.body')}</p>}
    </Stack>
  );
}

function Bank() {
  const [family, setFamily] = useState('greet');
  const [tone, setTone] = useState<Tone>('warm');
  const [solo, setSolo] = useState(false);
  const [search, setSearch] = useState('');
  const [plainWords, setPlainWords] = usePlainWords();
  return (
    <Stack gap={4}>
      <SegmentedControl label="Tone" options={['warm', 'playful', 'plain', 'calm'] as const} value={tone} onChange={setTone} />
      <Card>
        <Switch label="Nobody has joined yet" value={solo} onChange={setSolo} />
        <Switch label="Plain words" value={plainWords} onChange={setPlainWords} />
      </Card>
      <TextField label="Find a line" value={search} onChange={setSearch} clearable />
      {/* One scrolling row, so the lines themselves start on the first screen. */}
      <div role="group" aria-label="Families" className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1">
        {FAMILIES.map((name) => (
          <Chip key={name} className="shrink-0" selected={search === '' && name === family} onClick={() => { setFamily(name); setSearch(''); }}>{name}</Chip>
        ))}
      </div>
      <ToneScope tone={tone}><Lines family={family} solo={solo} search={search} /></ToneScope>
    </Stack>
  );
}

function Words() {
  return (
    <Stack gap={2}>
      {GLOSSARY.map((entry) => (
        <Card key={entry.id}>
          <Row gap={2} align="baseline" justify="between">
            <h2 className="font-display text-lg text-ink">{entry.term}</h2>
            <span className="text-right text-sm text-ink-3">{entry.plain}</span>
          </Row>
          <p className="mt-1 text-sm text-ink-2">{entry.meaning}</p>
        </Card>
      ))}
    </Stack>
  );
}

/** What this phone would say right now, with the real names when the page is signed in. */
function Host() {
  const names = useNames();
  const line = useSay();
  // Without this the page says "friend" for a blink before the session is read.
  const { status } = useSession();
  return (
    <Row gap={3} align="center">
      <OtterAvatar look={{ ...OTTER_FURS[0]! }} mood="calm" size={72} />
      <div className={status === 'loading' ? 'invisible min-w-0' : 'min-w-0'}>
        <h1 className="font-display text-2xl text-ink">Copy desk</h1>
        <p className="text-ink-2" data-testid="greeting">{line('greet.morning')}</p>
        <p className="text-sm text-ink-3" data-testid="sent">{line('toast.sentFor')}</p>
        <p className="sr-only" data-testid="names">{`${names.me} / ${names.partner ?? 'nobody yet'}`}</p>
        <p className="sr-only" data-testid="shared">{line('level.line', undefined, { seed: 'the-same-raft|2026-03-14' })}</p>
      </div>
    </Row>
  );
}

type Tab = 'check' | 'bank' | 'words';
const TABS: { value: Tab; label: string }[] = [
  { value: 'check', label: 'Check a line' },
  { value: 'bank', label: 'Line bank' },
  { value: 'words', label: 'Words' },
];

function App() {
  const wanted = new URLSearchParams(location.search).get('tab');
  const [tab, setTab] = useState<Tab>(wanted === 'bank' || wanted === 'words' ? wanted : 'check');
  return (
    <main className="mx-auto h-dvh max-w-[430px] overflow-x-hidden overflow-y-auto bg-bg p-4">
      <Stack gap={4}>
        <Host />
        <Tabs label="Copy desk" tabs={TABS} value={tab} onChange={setTab} fit />
        {tab === 'check' ? <Check /> : tab === 'bank' ? <Bank /> : <Words />}
      </Stack>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
