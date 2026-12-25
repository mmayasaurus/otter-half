// Breathing alone with the calm kit's pacer, and a dozing otter for company.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Screen, SegmentedControl, toast } from '@/core/ui';
import { BreathPacer, getPattern, lengthsFor, patternsFor, takeLeftover, toCare, useBreathPrefs } from '@/kits/pet-calm-kit';
import type { BreathSummary } from '@/kits/pet-calm-kit';
import { ShareDial, useShareDefault, useWhereabouts } from '@/kits/pet-cove-kit';
import type { ShareLevel } from '@/kits/pet-cove-kit';
import { DozingStrip } from '../components/DozingStrip';
import { MODULE } from '../constants';
import { BREATH_COPY } from '../content/breath';
import { logRitual } from '../data/care';
import { useRitual } from '../ritual';
import { TwoButtons, quietly, useOnce } from './shared';

const RESUME = 'pet-rituals.solo';
const PATTERNS = patternsFor('settle');

function Company({ memberId, name }: { memberId: string; name: string }): ReactNode {
  return useWhereabouts(memberId).state === 'voyage' ? null : <DozingStrip memberId={memberId} name={name} />;
}

export function SoloBreath(): ReactNode {
  const { me, partner, their, toastCare, done } = useRitual();
  const [prefs, setPrefs] = useBreathPrefs();
  const [usual] = useShareDefault('calm');
  const [picked, setPicked] = useState<ShareLevel | null>(null);
  const [stage, setStage] = useState<'ready' | 'under-way' | 'done'>('ready');
  const [round, setRound] = useState(0);
  const share = picked ?? usual;

  // The pattern last used elsewhere may be one that is not offered here.
  const offered = PATTERNS.some((p) => p.id === prefs.patternId);
  const pattern = offered ? getPattern(prefs.patternId) : PATTERNS[0];
  const lengths = lengthsFor(pattern, prefs);
  const seconds = offered && lengths.some((l) => l.seconds === prefs.seconds) ? prefs.seconds : lengths[0].seconds;

  const log = async (s: Pick<BreathSummary, 'counted' | 'minutes'>, quiet = false): Promise<void> => {
    const care = toCare(s, { kind: 'breath' as const, source: MODULE, refId: pattern.id });
    if (!care) return;
    const result = await logRitual({ ...care, label: pattern.name, share });
    toastCare(result);
    if (quiet && result) toast(BREATH_COPY.leftover);
  };
  useOnce(() => {
    const left = takeLeftover(RESUME);
    if (left) quietly('an earlier float', log(left, true));
  });

  return (
    <Screen title={BREATH_COPY.soloTitle} back
      footer={stage === 'done' ? <TwoButtons quiet={BREATH_COPY.once} onQuiet={() => { setRound(round + 1); setStage('ready'); }} main={BREATH_COPY.done} onMain={done} /> : undefined}>
      <div className="rt-fit flex min-h-full flex-col gap-3">
        {stage === 'ready' && (
          <>
            <SegmentedControl label="Pattern" value={pattern.id} options={PATTERNS.map((p) => ({ value: p.id, label: p.name }))}
              onChange={(patternId) => setPrefs({ patternId, seconds: lengthsFor(getPattern(patternId), prefs).find((l) => l.seconds === seconds)?.seconds ?? 60 })} />
            <SegmentedControl label="Length" value={seconds} options={lengths.map((l) => ({ value: l.seconds, label: l.label }))} onChange={(s) => setPrefs({ patternId: pattern.id, seconds: s })} />
          </>
        )}
        <BreathPacer key={`${pattern.id}|${seconds}|${round}`} className="flex-1" pattern={pattern} seconds={seconds} gentler={prefs.gentler} skipHolds={prefs.skipHolds}
          otters={[me.id]} resumeKey={RESUME} controls="full" onPaceChange={setPrefs}
          onProgress={() => { if (stage === 'ready') setStage('under-way'); }}
          onDone={(s) => { setStage('done'); quietly('a solo float', log(s)); }} />
        {partner && <Company memberId={partner.id} name={their} />}
        {stage === 'ready' && <ShareDial compact category="calm" value={share} onChange={setPicked} />}
      </div>
    </Screen>
  );
}
