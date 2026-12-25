// One breathing session. The kit owns the swell, the cues and the clock; this screen owns what happens around it.
import { useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { Button, Screen, SegmentedControl } from '@/core/ui';
import { BreathPacer, getPattern, lengthsFor, useBreathPrefs } from '@/kits/pet-calm-kit';
import type { BreathPatternId, BreathSummary } from '@/kits/pet-calm-kit';
import { useQuery } from '../bridge';
import { COUNT_AFTER, lengthWords } from '../logic/care';
import { getEntry, lengthLabelFor, variantOf } from '../logic/menu';
import { carry, pickSeconds, withQuery } from '../logic/params';
import { RESUME, useRecents, useRunner } from '../store';
import { FavouriteBanner } from '../ui/FavouriteBanner';
import { MoreMenu, useHandOffs } from '../ui/HandOffRows';

/** How long the swell's own closing words stay up. */
const END_FRAME_MS = 1200;

export function Breath() {
  const nav = useNav();
  const query = useQuery();
  const me = useMe();
  const recents = useRecents();
  const runner = useRunner(query);
  const [prefs, setPrefs] = useBreathPrefs();
  const [started, setStarted] = useState(false);
  const begun = useRef(false);
  const [left, setLeft] = useState(false);
  const leaving = useRef(false); // the pacer still holds the callbacks of the render before it went away

  const id = query.pattern as BreathPatternId; // App.tsx sends anything else to the list
  const pattern = getPattern(id);
  const lee = query.lee === '1';
  const pace = { gentler: prefs.gentler, skipHolds: prefs.skipHolds };
  const lengths = lengthsFor(pattern, pace);
  const seconds = pickSeconds(query.seconds, lengths.map((l) => l.seconds), variantOf(recents, id).seconds);
  const variant = { seconds };
  const kept = carry(query);
  const handOffs = useHandOffs(getEntry(id), variant, { length: lengthLabelFor(id, seconds, pace) });

  const onProgress = () => {
    if (begun.current) return;
    begun.current = true;
    setStarted(true);
    setPrefs({ patternId: id, seconds });
    runner.begin(RESUME.breath, { tool: 'breath', ref: id, variant });
  };
  const finish = (summary: Pick<BreathSummary, 'counted' | 'completed' | 'minutes'>, holdMs: number) => {
    const lengthLabel = lengthWords(lengthLabelFor(id, seconds, pace), summary);
    runner.finish({ tool: 'breath', ref: id, summary, extra: { patternName: pattern.name, lengthLabel } }, { variant, holdMs });
  };
  const finishHere = () => {
    leaving.current = true;
    setLeft(true); // the pacer reports what was breathed as it goes
    if (!begun.current) finish({ counted: false, completed: false, minutes: 0 }, 0);
  };

  return (
    <Screen
      title={pattern.name}
      scroll={false}
      actions={lee ? undefined : <MoreMenu handOffs={handOffs} patterns={() => nav.go(withQuery('/breath', kept))} />}
      footer={lee ? <Button block size="lg" variant="ghost" onClick={finishHere}>Finish here</Button> : undefined}
    >
      <div className="flex h-full min-h-0 flex-col gap-3">
        <FavouriteBanner query={query} />
        {!lee && !started && lengths.length > 1 && (
          <SegmentedControl
            label="Length"
            options={lengths.map((l) => ({ value: l.seconds, label: l.label }))}
            value={seconds}
            onChange={(s) => nav.go(withQuery('/breath/go', { pattern: id, seconds: s, ...kept }), { replace: true })}
          />
        )}
        {!left && (
          <BreathPacer
            // A pattern with one length keeps its pacer when the pace changes, so its sheet stays open.
            key={`${id}:${lengths.length > 1 ? seconds : 'own'}`}
            pattern={pattern}
            seconds={seconds}
            gentler={prefs.gentler}
            skipHolds={prefs.skipHolds}
            otters={[me.id]}
            controls={lee ? 'none' : 'full'}
            resumeKey={RESUME.breath}
            countAfterSec={COUNT_AFTER.breath}
            onPaceChange={setPrefs}
            onProgress={onProgress}
            onDone={(s) => finish(s, leaving.current ? 0 : END_FRAME_MS)}
          />
        )}
      </div>
    </Screen>
  );
}
