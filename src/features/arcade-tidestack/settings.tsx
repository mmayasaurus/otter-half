// The control rows: on /controls and in the pause sheet.

import { SegmentedControl, Slider, Switch } from '@/core/ui';
import { COPY } from './content';
import { DISTANCES, distanceOf, stepsToMs, useControls, useLeftHanded, type Distance, type Scheme } from './input/prefs';

const C = COPY.controls;

export function ControlRows() {
  const [prefs, change] = useControls();
  const [left, setLeft] = useLeftHanded();
  return (
    <div className="flex flex-col gap-4" data-testid="ts-settings">
      <div className="flex flex-col gap-2">
        <p className="font-bold">{C.scheme}</p>
        <SegmentedControl<Scheme>
          label={C.scheme} value={prefs.scheme} onChange={(scheme) => change({ scheme })}
          options={[{ value: 'drag', label: C.drag }, { value: 'pads', label: C.pads }]}
        />
        <p className="text-sm text-ink-2">{prefs.scheme === 'drag' ? C.dragHint : C.padsHint}</p>
      </div>
      <Switch label={C.left} description={C.leftHint} value={left} onChange={setLeft} />
      {prefs.scheme === 'drag' ? (
        <>
          <div className="flex flex-col gap-2">
            <p className="font-bold">{C.distance}</p>
            <SegmentedControl<Distance>
              label={C.distance} value={distanceOf(prefs)} onChange={(d) => change({ dragPerColumn: DISTANCES[d] })}
              options={(Object.keys(DISTANCES) as Distance[]).map((d) => ({ value: d, label: C.distances[d] }))}
            />
          </div>
          <Switch label={C.tapSides} value={prefs.tapSides} onChange={(tapSides) => change({ tapSides })} />
        </>
      ) : (
        <>
          <Slider
            label={C.delay} min={6} max={15} value={prefs.repeatDelay} onChange={(repeatDelay) => change({ repeatDelay })}
            formatValue={(n) => C.ms(stepsToMs(n))}
          />
          <Slider
            label={C.speed} min={1} max={6} value={prefs.repeatEvery} onChange={(repeatEvery) => change({ repeatEvery })}
            formatValue={(n) => C.ms(stepsToMs(n))}
          />
        </>
      )}
    </div>
  );
}
