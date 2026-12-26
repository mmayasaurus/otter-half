// /settings — the prompt kit's panel, then the four switches that belong to the lantern (spec sections 3.9 and 9).
import { useEffect, useRef } from 'react';
import type { ReactElement } from 'react';
import { prefersReducedMotion } from '@/core/fx';
import { link, useNav } from '@/core/nav';
import { Button, Screen, Section, SegmentedControl, Switch, toast } from '@/core/ui';
import { PromptSettings } from '@/kits/us-prompt-kit';
import { useIntroSeen, usePrefs } from './store';

export function Settings(): ReactElement {
  const nav = useNav();
  const [prefs, setPrefs] = usePrefs();
  const [introSeen, setIntroSeen] = useIntroSeen();
  const kit = useRef<HTMLDivElement>(null);
  const toWrite = nav.query.get('to') === 'write';
  useEffect(() => {
    if (!toWrite) return;
    // The kit's sections carry no names to jump to; its heading is the only landmark there is.
    const heading = [...(kit.current?.querySelectorAll('h2') ?? [])].find((h) => h.textContent === 'Written by us');
    heading?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }, [toWrite]);
  return (
    <Screen title="Lantern settings">
      <div ref={kit}><PromptSettings host={{ feature: 'us-decks', link: link('us-decks', '/') }} /></div>
      <Section title="Around the lantern">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <p className="font-bold text-ink">Card text size</p>
            <SegmentedControl label="Card text size" value={prefs.textSize} onChange={(textSize) => setPrefs({ textSize })}
              options={[{ value: 'table', label: 'Table' }, { value: 'full', label: 'In hand' }]} />
            <p className="text-sm text-ink-2">Table is big enough to read from across one.</p>
          </div>
          <Switch label="Keep the screen awake during a session" value={prefs.keepAwake} onChange={(keepAwake) => setPrefs({ keepAwake })} />
          <Switch label="Show listening hints" description="One small idea for whoever listens first." value={prefs.listenHints} onChange={(listenHints) => setPrefs({ listenHints })} />
          <Button variant="secondary" disabled={!introSeen} onClick={() => {
            setIntroSeen(false);
            toast('They come up before your next card.');
          }}>{introSeen ? 'Show the house rules again' : 'House rules come up next time'}</Button>
        </div>
      </Section>
    </Screen>
  );
}
