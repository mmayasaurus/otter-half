// Everything Tandem lets a person choose, in one sheet. Lantern settings live on this phone only.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { ListRow, SegmentedControl, Select, Sheet, Switch, formatTime, toast } from '@/core/ui';
import { useBreathPrefs } from '@/kits/pet-calm-kit';
import { useCoveSettings } from '@/kits/pet-cove-kit';
import type { CoveSettings } from '@/kits/pet-cove-kit';
import { BREATH_COPY } from '../content/breath';
import { LANTERN_COPY, SETUP_COPY } from '../content/lantern';
import { SETTINGS_COPY } from '../content/raft';
import { lanternItem, refKey, useEchoPrefs, useLanternPrefs } from '../data/prefs';
import { warn } from '../data/warn';
import { useRitual } from '../ritual';
import { LanternSetup } from './LanternSetup';

// A hoisted function, not a const: LanternSetup calls it while this file (which imports LanternSetup) is still loading.
export function clockLabel(h: number, m = 0): string {
  return formatTime(new Date(2026, 0, 1, h, m).getTime());
}
const HOURS = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 12), label: clockLabel(i + 12) }));

/** The three breath cues, shared with the echo player. */
export function CueSwitches(): ReactNode {
  const [prefs, setPrefs] = useBreathPrefs();
  const set = (key: 'sound' | 'haptics' | 'words') => (on: boolean): void => setPrefs({ cues: { ...prefs.cues, [key]: on } });
  return (
    <div className="flex flex-col">
      <Switch label={BREATH_COPY.cueSound} value={prefs.cues.sound} onChange={set('sound')} />
      <Switch label={BREATH_COPY.cueHaptics} value={prefs.cues.haptics} onChange={set('haptics')} />
      <Switch label={BREATH_COPY.cueWords} value={prefs.cues.words} onChange={set('words')} />
    </div>
  );
}
export function ThumbChoice(): ReactNode {
  const [echo, setEcho] = useEchoPrefs();
  return (
    <SegmentedControl label={BREATH_COPY.thumb} value={echo.input} onChange={(input) => setEcho({ input })}
      options={[{ value: 'hold', label: BREATH_COPY.hold }, { value: 'tap', label: BREATH_COPY.tap }]} />
  );
}
const Heading = ({ children }: { children: ReactNode }): ReactNode => <h3 className="font-display text-lg text-ink">{children}</h3>;

export function SettingsSheet({ open, onClose }: { open: boolean; onClose(): void }): ReactNode {
  const { partner } = useRitual();
  const [lantern, setLantern] = useLanternPrefs();
  const [cove, patchCove] = useCoveSettings();
  const [setup, setSetup] = useState(false);
  const save = (patch: Partial<CoveSettings>): void => {
    patchCove(patch).catch((error: unknown) => { warn('saving a setting', error); toast(LANTERN_COPY.hiccup); });
  };
  return (
    <>
      <Sheet open={open} onClose={onClose} title={SETTINGS_COPY.title}>
        <div className="flex flex-col gap-5">
          <div>
            <ListRow leading="🏮" title={SETTINGS_COPY.lantern} subtitle={lantern.items.map((r) => lanternItem(r).label).join(' · ')} clamp={false}
              onClick={() => { onClose(); setSetup(true); }} />
            <Switch label={SETUP_COPY.dim} value={lantern.dimScene} onChange={(dimScene) => setLantern({ dimScene })} />
          </div>
          <section className="flex flex-col gap-2"><Heading>{SETTINGS_COPY.thumb}</Heading><ThumbChoice /></section>
          <div className="flex flex-col gap-3">
            <Switch label={SETTINGS_COPY.tap} description={SETTINGS_COPY.tapHint} value={cove.tapToHold} onChange={(tapToHold) => save({ tapToHold })} />
            <Select label={SETTINGS_COPY.evening} hint={SETTINGS_COPY.eveningHint} options={HOURS} value={String(cove.eveningHour)} onChange={(h) => save({ eveningHour: Number(h) })} />
          </div>
          <section><Heading>{SETTINGS_COPY.cues}</Heading><CueSwitches /></section>
          <p className="text-sm text-ink-2">{SETTINGS_COPY.privacy(partner?.name ?? null)}</p>
        </div>
      </Sheet>
      <LanternSetup key={lantern.items.map(refKey).join()} open={setup} onClose={() => setSetup(false)} />
    </>
  );
}
