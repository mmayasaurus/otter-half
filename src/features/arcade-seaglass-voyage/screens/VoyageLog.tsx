// How far we have come, and the voyage's own two settings. Opened from the lobby and from the chart's pill.
import { campaignChapters } from '../logic/levels';
import { OtterAvatar, Section, Sheet, Switch } from '@/core/ui';
import type { Member } from '@/core/sdk';
import { useVoyageSettings, type Voyage } from '../data/store';
import { GoldPin, StarIcon, fmt } from './bits';

export function VoyageLog({ open, onClose, voyage }: { open: boolean; onClose(): void; voyage: Voyage }) {
  const { chart, me, partner } = voyage;
  const { hint, setHint, replayFast, setReplayFast } = useVoyageSettings();
  const tile = (value: number, label: string) => (
    <div className="flex min-w-24 flex-1 flex-col items-center rounded-card bg-surface-2 px-2 py-3 text-center">
      <span className="font-display text-2xl leading-none nums">{fmt(value)}</span>
      <span className="mt-1 text-sm text-ink-2">{label}</span>
    </div>
  );
  return (
    <Sheet open={open} onClose={onClose} title="The voyage so far" tone="play">
      <div className="flex flex-col gap-4 pb-3" data-testid="sgv-log">
        <div className="flex flex-wrap gap-3">
          <Sailor member={me} name="You" stars={chart.stars.me} full={chart.threeStars.me} />
          {partner && <Sailor member={partner} name={partner.name} stars={chart.stars.partner} full={chart.threeStars.partner} />}
        </div>
        <div className="flex flex-wrap gap-2">
          {tile(chart.highestCleared, chart.highestCleared === 1 ? 'level charted' : 'levels charted')}
          {partner && tile(chart.pairedCount, 'paired')}
          {tile(chart.chaptersDone, `of ${campaignChapters()} islands`)}
        </div>
        <p className="flex items-center gap-2 text-sm text-ink-2"><GoldPin size={22} />A gold pin marks every level you have both cleared.</p>
        <Section title="Settings">
          <Switch label="Idle hint" description="A gentle nudge when you have been looking for a while." value={hint} onChange={setHint} />
          <Switch label="Quicker replays" description="Shorter pauses when you watch a board that came back." value={replayFast} onChange={setReplayFast} />
        </Section>
      </div>
    </Sheet>
  );
}

function Sailor({ member, name, stars, full }: { member: Member; name: string; stars: number; full: number }) {
  return (
    <div className="flex min-w-36 flex-1 items-center gap-3 rounded-card border-2 border-line px-3 py-2.5">
      <OtterAvatar look={member.otter} size={48} mood="happy" />
      <div className="min-w-0">
        <p className="truncate font-bold">{name}</p>
        <p className="flex items-center gap-1 nums"><StarIcon on size={18} />{fmt(stars)}</p>
        <p className="text-sm text-ink-2 nums">{fmt(full)} with all three</p>
      </div>
    </div>
  );
}
