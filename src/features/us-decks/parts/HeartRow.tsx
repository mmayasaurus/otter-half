// Hearts on a card (spec section 4.7): two toggles on one shared phone, my own plus my partner's status on two.
import { useEffect, useRef } from 'react';
import type { ReactElement } from 'react';
import { Heart } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { Avatar, cx } from '@/core/ui';
import type { Prompt } from '@/kits/us-prompt-kit';
import { setHeart, useCardHearts } from '../store';
import { useCouple } from '../useCouple';

export function HeartRow({ prompt, sid, shared, compact = false }: {
  prompt: Prompt;
  sid?: string;
  /** One phone between the two of you: it lights both hearts. */
  shared: boolean;
  compact?: boolean;
}): ReactElement {
  const { me, partner } = useCouple();
  const { mine, theirs } = useCardHearts(prompt.id, me.id, partner?.id ?? null);
  const ours = mine && theirs;
  const calm = prompt.depth >= 3;                              // no reward sounds on deeper cards
  const was = useRef({ id: prompt.id, ours });
  useEffect(() => {
    const before = was.current;
    was.current = { id: prompt.id, ours };
    if (before.id !== prompt.id || before.ours || !ours) return;
    if (!calm) sfx.play('match');
    haptics.light();
  }, [prompt.id, ours, calm]);

  const toggle = (who: string, on: boolean, completes: boolean): void => {
    setHeart(prompt, who, on, sid);
    haptics.tap();
    if (on && !completes && !calm) sfx.play('pop');
  };
  const size = compact ? 28 : 34;
  return (
    <div className="dk-hearts" role="group" aria-label="Hearts">
      <button type="button" className="dk-heart justify-self-start" data-on={mine} aria-pressed={mine} aria-label={`${me.name} hearts this`}
        onClick={() => toggle(me.id, !mine, theirs)}>
        <Avatar member={me} size={size} decorative mood={mine ? 'love' : 'calm'} />
        <Mark on={mine} />
        {!compact && <span className="min-w-0 truncate">{me.name}</span>}
      </button>
      {ours ? (
        <span className="dk-ours" role="status">
          <span className="dk-ours__pair" aria-hidden="true"><Heart size={22} fill="currentColor" /><Heart size={22} fill="currentColor" /></span>Ours
        </span>
      ) : <span />}
      {partner && (shared ? (
        <button type="button" className="dk-heart justify-self-end" data-on={theirs} aria-pressed={theirs} aria-label={`${partner.name} hearts this`}
          onClick={() => toggle(partner.id, !theirs, mine)}>
          <Avatar member={partner} size={size} decorative mood={theirs ? 'love' : 'calm'} />
          <Mark on={theirs} />
          {!compact && <span className="min-w-0 truncate">{partner.name}</span>}
        </button>
      ) : (
        <span className={cx('dk-heart justify-self-end')} data-plain="" data-on={theirs} role="img" aria-label={theirs ? `${partner.name} hearted this` : `No heart from ${partner.name} on this one`}>
          <Avatar member={partner} size={size} decorative mood={theirs ? 'love' : 'calm'} />
          <Mark on={theirs} />
        </span>
      ))}
    </div>
  );
}

function Mark({ on }: { on: boolean }): ReactElement {
  return <span className="dk-heart__mark" aria-hidden="true"><Heart size={20} strokeWidth={2.4} fill={on ? 'currentColor' : 'none'} /></span>;
}
