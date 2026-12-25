// For e2e.play.mjs only: a plain overlay that shows, live, what the kit's hooks return on this phone. The
// scenario loads it through the dev server, because a kit has no route. No shipped module imports it.
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import * as kit from './index';
import type { LexiconEvent } from './index';

type LexiconApi = ReturnType<typeof kit.useLexicon>;

interface ProbeHandle {
  kit: typeof kit;
  dict: kit.Dictionary | null;
  lexicon: Pick<LexiconApi, 'ask' | 'decide' | 'remove'> | null;
  events: LexiconEvent[];
}

declare global {
  // eslint-disable-next-line no-var
  var __wordKit: ProbeHandle | undefined;
}

const handle: ProbeHandle = { kit, dict: null, lexicon: null, events: [] };
globalThis.__wordKit = handle;
kit.onLexiconEvent((event) => handle.events.push(event));

const words = (entries: { word: string }[]): string => entries.map((entry) => entry.word).join(' ') || 'none';

function Probe() {
  const dictionary = kit.useDictionary('core');
  const lexicon = kit.useLexicon();
  const finds = kit.useFinds();
  const stats = kit.useFindStats();
  useEffect(() => {
    Object.assign(handle, { dict: dictionary.dict, lexicon });
  }, [dictionary.dict, lexicon]);
  const rows: Record<string, string> = {
    status: dictionary.status,
    version: dictionary.dict?.version ?? '',
    'for-me': words(lexicon.pendingForMe),
    mine: words(lexicon.pendingMine),
    vouched: words(lexicon.vouched),
    finds: finds.map((find) => `${find.word}:${find.foundBy}`).join(' ') || 'none',
    stats: `${stats.count} found, ${stats.mine} mine, ${stats.theirs} theirs, ${stats.queued} queued`,
  };
  return (
    <dl className="grid gap-3 p-4 text-ink">
      {Object.entries(rows).map(([name, value]) => (
        <div key={name}>
          <dt className="font-bold">{name}</dt>
          <dd data-testid={`word-kit-${name}`} className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const host = document.createElement('div');
host.className = 'bg-bg';
host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;overflow:auto';
document.body.append(host);
createRoot(host).render(<Probe />);
