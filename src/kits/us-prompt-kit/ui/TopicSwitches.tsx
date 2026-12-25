import type { ReactElement } from 'react';
import { CircleDashed, EyeOff, LockKeyhole, Waves } from 'lucide-react';
import { Menu, Switch } from '@/core/ui';
import { useTopicSwitches } from '../hooks';
import { COPY } from '../text';
import { TOPICS, TOPIC_ORDER } from '../topics';
import type { TopicTag } from '../types';
import { usePeople } from './people';
import './prompts.css';

export type TopicState = ReturnType<typeof useTopicSwitches>;

/** One row per topic: my own switch and whether the topic is open for the two of us. */
export function TopicSwitches({ showMutes = true }: { showMutes?: boolean }): ReactElement {
  return <TopicSwitchesView topics={useTopicSwitches()} showMutes={showMutes} />;
}

export function TopicSwitchesView({ topics, showMutes = true }: { topics: TopicState; showMutes?: boolean }): ReactElement {
  const { partner } = usePeople();
  const anyMuted = showMutes && TOPIC_ORDER.some((t) => topics.isMuted(t));
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col divide-y divide-line">
        {TOPIC_ORDER.map((tag) => <TopicRow key={tag} tag={tag} topics={topics} showMutes={showMutes} paired={partner !== null} />)}
      </ul>
      <p className="text-sm text-ink-2">{COPY.topicsRule}</p>
      {anyMuted && <p className="text-sm text-ink-2">Muted: {COPY.muteRule.charAt(0).toLowerCase() + COPY.muteRule.slice(1)}</p>}
    </div>
  );
}

function TopicRow({ tag, topics, showMutes, paired }: { tag: TopicTag; topics: TopicState; showMutes: boolean; paired: boolean }): ReactElement {
  const { label, emoji, blurb } = TOPICS[tag];
  const mine = topics.mine(tag);
  const muted = showMutes && topics.isMuted(tag);
  const [Icon, status] = !mine
    ? [LockKeyhole, 'Off for you']
    : topics.isOn(tag) && paired
      ? [Waves, 'Open for you two']
      : [CircleDashed, paired ? "On for you. Opens when it's on for you both." : 'On for you'];
  return (
    <li className="flex items-center gap-2.5 py-3">
      <span className="grid size-10 flex-none place-items-center self-start rounded-control bg-tone-soft text-xl" aria-hidden="true">{emoji}</span>
      <div className="min-w-0 flex-1">
        <p className="font-bold text-ink">{label}</p>
        <p className="text-sm text-ink-2">{blurb}</p>
        <p className="mt-0.5 flex items-start gap-1.5 text-sm font-semibold text-ink"><Icon size={15} className="mt-[3px] flex-none" aria-hidden="true" />{status}</p>
        {muted && <p className="flex items-start gap-1.5 text-sm font-semibold text-ink-2"><EyeOff size={15} className="mt-[3px] flex-none" aria-hidden="true" />muted (only you can see this)</p>}
      </div>
      <div className="-ml-2 flex flex-none items-center">
        {showMutes && (
          <Menu label={`More for ${label}`} items={[{
            label: topics.isMuted(tag) ? 'Unmute' : 'Mute quietly', icon: EyeOff, onSelect: () => topics.muteQuietly(tag, !topics.isMuted(tag)),
          }]} />
        )}
        <Switch label={label} hideLabel value={mine} onChange={(on) => topics.setMine(tag, on)} />
      </div>
    </li>
  );
}
