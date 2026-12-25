// How much of one topic is shared, and what that means in one sentence (spec 4.2).
import { useId, useState } from 'react';
import type { ReactElement } from 'react';
import { useNames } from '@/core/copy';
import { useReducedMotion } from '@/core/fx';
import type { PrivacyTopic, ShareLevel } from '../types';
import { Segments, useSave } from '../sections/rows';
import { str } from '../strings';
import { SHARE_ORDER, isLowered } from './levels';
import { topicLine } from './map-lines';
import { setMyLevel, useMyLevels } from './store';

/** `compact` hides the topic's name, for a place that already says it. */
export function ShareLevelPicker({ topic, compact }: { topic: PrivacyTopic; compact?: boolean }): ReactElement {
  const { ready, levelOf } = useMyLevels();
  const { partner } = useNames();
  const { save, line } = useSave();
  const [first, setFirst] = useState(false);
  const still = useReducedMotion();
  const id = useId();
  const level = levelOf(topic);
  return (
    <div className="lk" data-still={still}>
      <div className="lk-row" data-stack="true">
        <Segments
          label={str(`privacy.topic.${topic}`)} hideLabel={compact} value={ready ? level : null} disabled={!ready} describedBy={id}
          options={SHARE_ORDER.map((value) => ({ value, label: str(`privacy.level.${value}`) }))}
          onChange={(next: ShareLevel) => save(async () => setFirst(await setMyLevel(topic, next)))}
        />
        <p id={id} key={level} className="lk-fade text-sm text-ink-2">
          {ready ? topicLine(topic, level, partner) : str('privacy.loading')}
        </p>
        {!compact && (topic === 'presence' || topic === 'purchases') && <p className="text-sm text-ink-2">{str(`privacy.also.${topic}`)}</p>}
        {first && <p role="status" className="rounded-control bg-surface-2 px-3 py-2 text-sm text-ink">{str('privacy.fromNowOn')}</p>}
      </div>
      {line}
    </div>
  );
}

/** One line beside an item's own dial, only while the Locker is stricter than that dial. */
export function ShareCeilingHint({ topic, itemLevel }: { topic: PrivacyTopic; itemLevel: ShareLevel }): ReactElement | null {
  const { ready, levelOf } = useMyLevels();
  const cap = levelOf(topic);
  if (!ready || cap === 'full' || !isLowered(itemLevel, cap)) return null;
  return <p className="text-sm text-ink-2">{str(`privacy.ceiling.${cap}`, { topic: str(`privacy.ceiling.topic.${topic}`) })}</p>;
}
