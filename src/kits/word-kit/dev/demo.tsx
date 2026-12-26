// The kit's own page: type a word and see everything the kit knows about it. Signed in, the asks and the finds are
// the Raft's real ones, which is what e2e.play.mjs drives on two phones. ?theme=dark and ?word=otter preset it.
// Development only; the app never loads this file.
import { StrictMode, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { useSession } from '@/core/sdk';
import { Button, Card, Chip, EmptyState, ListRow, Row, Screen, Section, Skeleton, Stack, TextField, UiRoot, toast } from '@/core/ui';
import * as kit from '..';
import type { CheckResult, Dictionary, LexiconEntry, LexiconEvent } from '..';

const MODULE = 'word-tidepool';
const query = new URLSearchParams(location.search);
const theme = query.get('theme');
if (theme) document.documentElement.dataset.theme = theme;

interface Handle {
  kit: typeof kit;
  dict: Dictionary | null;
  events: LexiconEvent[];
}
declare global {
  // eslint-disable-next-line no-var
  var __wordKit: Handle | undefined;
}
/** For the two-phone scenario: the functions of the kit and the events this phone has heard. */
const handle: Handle = { kit, dict: null, events: [] };
globalThis.__wordKit = handle;
kit.onLexiconEvent((event) => handle.events.push(event));

const TIER_TEXT = {
  common: 'An answer word: the app may choose it',
  familiar: 'Well known: a player is expected to find it',
  all: 'A real word: it may be played',
  lexicon: 'Vouched for by the two of you',
} as const;

const REASON_TEXT: Record<Exclude<CheckResult, { ok: true }>['reason'], string> = {
  'not-letters': 'Letters only, please',
  'too-short': 'Three letters or more',
  'too-long': 'Eight letters at most',
  rule: 'Breaks a rule of the round',
  repeat: 'Played already',
  unknown: 'Not in our dictionary',
};

const message = (error: unknown): string => (error instanceof kit.LexiconError ? error.code : String(error));
const attempt = (job: Promise<unknown>): void => void job.catch((error: unknown) => toast(message(error)));

/** Related words. Tapping one tries it. */
function Words({ label, words, onTry }: { label: string; words: readonly string[]; onTry: (word: string) => void }) {
  if (words.length === 0) return null;
  return (
    <div>
      <p className="mb-1 text-sm font-bold text-ink-2">{label}</p>
      <Row wrap gap={2}>
        {words.slice(0, 8).map((word) => <Chip key={word} onClick={() => onTry(word)}>{word}</Chip>)}
        {words.length > 8 && <span className="self-center text-sm text-ink-2">and {words.length - 8} more</span>}
      </Row>
    </div>
  );
}

function Verdict({ dict, raw, onAsk, onTry }: {
  dict: Dictionary;
  raw: string;
  onAsk: (word: string) => void;
  onTry: (word: string) => void;
}) {
  const result = kit.checkWord(dict, raw);
  const word = result.word;
  if (!result.ok) {
    return (
      <Card tone="warn">
        <Stack gap={3}>
          <p role="status" className="font-bold">{REASON_TEXT[result.reason]}</p>
          {result.vouch && <p className="text-ink-2">{result.vouch === 'asked' ? 'Already asked. Waiting for an answer.' : 'Not this time. You can ask again after a day.'}</p>}
          {result.canVouch && word && <Button size="sm" variant="secondary" onClick={() => onAsk(word)}>Ask to vouch for “{word}”</Button>}
        </Stack>
      </Card>
    );
  }
  const found = result.word;
  const others = (words: readonly string[]) => words.filter((other) => other !== found);
  const related: [string, readonly string[]][] = [
    ['Same letters', others(dict.anagrams(found))],
    ['One letter away', dict.neighbours(found, 'familiar')],
    ['Hidden inside', others(dict.subWords(found, { min: 4, tier: 'familiar' }))],
    ['Same pattern', others(dict.byPattern(found, 'common'))],
  ];
  return (
    <Stack gap={3}>
      <Card tone="good">
        <Stack gap={3}>
          <div>
            <p className="font-display text-3xl break-words">{found}</p>
            <p role="status" className="text-ink-2">{TIER_TEXT[result.tier]}</p>
          </div>
          {result.deepFind && (
            <Row justify="between" wrap>
              <span className="font-bold">{kit.isKnownFind(found) ? 'A deep find, already in the Pocket' : 'A deep find'}</span>
              {!kit.isKnownFind(found) && <Button size="sm" onClick={() => attempt(kit.recordFind(found, MODULE))}>Keep it</Button>}
            </Row>
          )}
        </Stack>
      </Card>
      {related.some(([, words]) => words.length > 0) && (
        <Card>
          <Stack gap={4}>
            {related.map(([label, words]) => <Words key={label} label={label} words={words} onTry={onTry} />)}
          </Stack>
        </Card>
      )}
    </Stack>
  );
}

function EntryRows({ label, entries, empty, children }: {
  label: string;
  entries: LexiconEntry[];
  empty: string;
  children: (entry: LexiconEntry) => ReactNode;
}) {
  return (
    <Section title={label}>
      {entries.length === 0 ? <p className="text-ink-2">{empty}</p> : (
        <ul aria-label={label} className="flex flex-col gap-2">
          {entries.map((entry) => (
            <li key={entry.word}>
              <Card padded="sm">
                <Row justify="between" wrap><span className="min-w-0 font-bold break-words">{entry.word}</span><Row>{children(entry)}</Row></Row>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Demo() {
  const { space } = useSession();
  const { dict, status, error, retry } = kit.useDictionary('core');
  const { pendingForMe, pendingMine, vouched, ask, decide, remove } = kit.useLexicon();
  const finds = kit.useFinds();
  const stats = kit.useFindStats();
  const [raw, setRaw] = useState(query.get('word') ?? '');
  useEffect(() => {
    handle.dict = dict;
  }, [dict]);
  const nameOf = (id: string): string => space?.members.find((member) => member.id === id)?.name ?? 'Someone';

  return (
    <Screen title="Word Kit" back={false} tone="play">
      <Stack gap={5}>
        <TextField label="Try a word" value={raw} onChange={setRaw} autoCapitalize="none" autoComplete="off" clearable />
        {status === 'loading' && <Skeleton variant="card" />}
        {error && <EmptyState title="No dictionary" body={error.code} action={<Button onClick={retry}>Try again</Button>} />}
        {dict && raw.trim() !== '' && <Verdict dict={dict} raw={raw} onTry={setRaw} onAsk={(word) => attempt(ask(word, MODULE))} />}
        {dict && <p data-testid="version" className="text-sm text-ink-2">{dict.size.toLocaleString('en')} words · {dict.version}</p>}

        <EntryRows label="Waiting for your verdict" entries={pendingForMe} empty="Nothing to decide.">
          {(entry) => (
            <>
              <Button size="sm" variant="ghost" onClick={() => attempt(decide(entry.word, 'declined'))}>Not this time</Button>
              <Button size="sm" onClick={() => attempt(decide(entry.word, 'vouched'))}>Vouch</Button>
            </>
          )}
        </EntryRows>
        <EntryRows label="You asked" entries={pendingMine} empty="No open asks.">
          {(entry) => <Button size="sm" variant="ghost" onClick={() => attempt(remove(entry.word))}>Withdraw</Button>}
        </EntryRows>
        <EntryRows label="Words of this Raft" entries={vouched} empty="None yet. Type something the dictionary does not know.">
          {(entry) => <Button size="sm" variant="ghost" onClick={() => attempt(remove(entry.word))}>Take back</Button>}
        </EntryRows>

        <Section title="Deep finds" description={`${stats.count} found, ${stats.mine} mine, ${stats.theirs} theirs, ${stats.queued} queued`}>
          {finds.length === 0 ? <p className="text-ink-2">None yet. Try “sposh”.</p> : (
            <Card padded={false}>
              <div role="group" aria-label="Finds">
                {finds.map((find) => <ListRow key={find.word} leading="🫧" title={find.word} subtitle={`Found by ${nameOf(find.foundBy)}`} />)}
              </div>
            </Card>
          )}
        </Section>
      </Stack>
    </Screen>
  );
}

const root = document.getElementById('root');
if (root) createRoot(root).render(<StrictMode><Demo /><UiRoot /></StrictMode>);
