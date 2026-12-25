// Per-member settings (spec 9).
import { useMe, usePartner } from '@/core/sdk';
import { useMySetting, useSpaceSetting } from '@/core/services';
import { SegmentedControl, Section, Sheet, Switch } from '@/core/ui';
import { DrawSettings } from '@/kits/party-canvas-kit';
import { ComfortPanel } from '@/kits/party-deck-kit';
import { KEY } from '../config';
import type { TimerSetting } from '../config';
import type { RoundKind } from '../logic/types';

const TIMER_HINT: Record<TimerSetting, string> = {
  standard: '75 seconds from your first line.', relaxed: '150 seconds from your first line.', off: 'Draw as long as you like.',
};

export function SettingsSheet({ open, onClose }: { open: boolean; onClose(): void }) {
  const me = useMe();
  const partner = usePartner();
  const [timer, setTimer] = useMySetting<TimerSetting>(KEY.timer, 'standard');
  const [input, setInput] = useMySetting<RoundKind>(KEY.input, 'ink');
  const [speed, setSpeed] = useMySetting<1 | 2>(KEY.replaySpeed, 1);
  const [clues, setClues] = useSpaceSetting<boolean>(KEY.cluesFor(me.id), false);
  return (
    <Sheet open={open} onClose={onClose} title="Doodle settings" size="full">
      <div className="flex flex-col gap-6 pb-4">
        <Section title="When I draw" description={TIMER_HINT[timer]}>
          <SegmentedControl<TimerSetting> label="Drawing timer" value={timer} onChange={(v) => void setTimer(v)} options={[
            { value: 'standard', label: 'Standard', ariaLabel: 'Standard, 75 seconds' }, { value: 'relaxed', label: 'Relaxed', ariaLabel: 'Relaxed, 150 seconds' }, { value: 'off', label: 'Off' },
          ]} />
        </Section>
        <Section title="I usually" description="You can still switch for every doodle.">
          <SegmentedControl<RoundKind> label="Draw or describe" value={input} onChange={(v) => void setInput(v)} options={[{ value: 'ink', label: 'Draw' }, { value: 'clue', label: 'Describe' }]} />
        </Section>
        <Section title="When I guess">
          <div className="flex flex-col gap-3">
            <SegmentedControl<1 | 2> label="Replay speed" value={speed} onChange={(v) => void setSpeed(v)} options={[{ value: 1, label: '1×', ariaLabel: 'Drawing speed' }, { value: 2, label: '2×', ariaLabel: 'Twice as fast' }]} />
            <Switch label="Send me word clues" value={clues} onChange={(v) => void setClues(v)}
              description={`${partner?.name ?? 'Your partner'} sees that you play best with words. They can still draw.`} />
          </div>
        </Section>
        <Section title="Pen"><DrawSettings /></Section>
        <Section title="Topics to leave out"><ComfortPanel /></Section>
      </div>
    </Sheet>
  );
}
