// Unknot: a gentle squeeze, a long let-go, one area at a time. Setup first, then the kit's step deck.
import { useMemo, useState } from 'react';
import { useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { Button, Screen, SegmentedControl, Switch } from '@/core/ui';
import { SafetyNote, StepDeck } from '@/kits/pet-calm-kit';
import { Otter } from '@/kits/pet-otter-kit';
import { useQuery } from '../bridge';
import { COPY } from '../content/lines';
import { COUNT_AFTER } from '../logic/care';
import { getEntry } from '../logic/menu';
import { carry, pickStops, withQuery } from '../logic/params';
import { buildUnknot, stopsDone } from '../logic/unknot';
import { RESUME, useRunner, useUnknotPrefs } from '../store';
import type { UnknotStops, UnknotStyle } from '../types';
import { FavouriteBanner } from '../ui/FavouriteBanner';
import { MoreMenu, useHandOffs } from '../ui/HandOffRows';
import { OwnOtter } from '../ui/OwnOtter';
import { Pool } from '../ui/Pool';

export function Unknot() {
  const nav = useNav();
  const query = useQuery();
  const me = useMe();
  const runner = useRunner(query);
  const [prefs, setPrefs] = useUnknotPrefs();
  const [begun, setBegun] = useState(false);
  const stops = pickStops(query.stops, prefs.stops);
  const { style, auto } = prefs;
  const steps = useMemo(() => buildUnknot(stops, style), [stops, style]);
  const handOffs = useHandOffs(getEntry('unknot'), { stops }, {});
  const ref = `unknot-${stops}`;
  const variant = { stops, style };

  if (begun) {
    return (
      <Screen title="Unknot">
        <div className="pcl-unknot flex min-h-full flex-col">
          <StepDeck
            steps={steps}
            safety="stretch"
            autoAdvance={auto}
            keepAwake
            resumeKey={RESUME.unknot}
            countAfterSec={COUNT_AFTER.unknot}
            onDone={(d) => runner.finish({ tool: 'unknot', ref, summary: d, extra: { stopsDone: stopsDone(d.stepsDone) } }, { variant })}
            renderExtra={(step) => <OwnOtter pose={step.otterPose} />}
            onExit={() => undefined} // asks the kit for its "Finish here"; onDone does the rest
          />
        </div>
      </Screen>
    );
  }

  const begin = () => {
    setPrefs({ stops });
    runner.begin(RESUME.unknot, { tool: 'unknot', ref, variant });
    setBegun(true);
  };
  return (
    <Screen title="Unknot" actions={<MoreMenu handOffs={handOffs} />} footer={<Button block size="lg" onClick={begin}>Begin</Button>}>
      <div className="flex flex-col gap-4 pb-4">
        <FavouriteBanner query={query} />
        <Pool>
          <Otter memberId={me.id} pose="paws-up" face="calm" size={148} />
        </Pool>
        <SegmentedControl<UnknotStops>
          label="How many stops"
          className="pcl-two"
          options={[
            { value: 4, label: <Two top="Four stops" sub="about 2 min" />, ariaLabel: 'Four stops, about 2 minutes' },
            { value: 7, label: <Two top="Seven stops" sub="about 3 min" />, ariaLabel: 'Seven stops, about 3 minutes' },
          ]}
          value={stops}
          onChange={(n) => {
            setPrefs({ stops: n });
            nav.go(withQuery('/unknot', { stops: n, ...carry(query) }), { replace: true });
          }}
        />
        <SegmentedControl<UnknotStyle>
          label="Style"
          className="pcl-two"
          options={[
            { value: 'squeeze', label: <Two top="Squeeze" sub="and let go" />, ariaLabel: 'Squeeze and let go' },
            { value: 'notice', label: <Two top="No squeezing" sub="just notice" />, ariaLabel: 'No squeezing, just notice' },
          ]}
          value={style}
          onChange={(next) => setPrefs({ style: next })}
        />
        <Switch label="Move on by itself" description="Off: each stop waits for Next." value={auto} onChange={(next) => setPrefs({ auto: next })} />
        <SafetyNote kind="stretch" />
        <p className="text-center text-sm text-ink-2">{COPY.skipStops}</p>
      </div>
    </Screen>
  );
}

function Two({ top, sub }: { top: string; sub: string }) {
  return (
    <span className="flex flex-col py-1 leading-tight whitespace-normal">
      <span>{top}</span>
      <span className="text-xs font-normal">{sub}</span>
    </span>
  );
}
