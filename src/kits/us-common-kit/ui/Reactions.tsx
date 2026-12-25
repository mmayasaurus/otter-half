// One reaction each, in the colours of whoever left them (spec 3.6, 4.6).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Plus, SmilePlus, X } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { EmojiPicker, Sheet, cx } from '@/core/ui';
import { usePeople } from '../ctx';
import { DEFAULT_REACTIONS, REACTION_NAMES } from '../content/copy';
import { background } from '../platform';
import { react, useReactions } from '../reactions';
import { possessive } from '../whoRules';
import type { UsRef } from '../types';

const spoken = (emoji: string): string => REACTION_NAMES[emoji] ?? emoji;

/** True for a moment after `value` changes to something new, but not for what was there on mount. */
function useArrival(value: string | undefined): boolean {
  const before = useRef(value);
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    if (before.current === value) return;
    before.current = value;
    if (!value) return;
    setFresh(true);
    const timer = setTimeout(() => setFresh(false), 260);
    return () => clearTimeout(timer);
  }, [value]);
  return fresh;
}

export function ReactionRow({ target, palette = DEFAULT_REACTIONS, size = 'md', align = 'start' }: {
  target: UsRef;
  palette?: string[];
  size?: 'sm' | 'md';
  align?: 'start' | 'end';
}): ReactElement {
  const { me, partner } = usePeople();
  const { mine, theirs } = useReactions(target);
  const [choosing, setChoosing] = useState(false);
  const [picking, setPicking] = useState(false);
  const minePops = useArrival(mine);
  const theirsPops = useArrival(theirs);
  const small = size === 'sm';
  const same = mine != null && mine === theirs;

  const choose = (emoji: string): void => {
    setChoosing(false);
    setPicking(false);
    if (emoji !== mine) {
      sfx.play('pop');
      haptics.light();
    }
    background('reacting', react(target, emoji));
  };

  const face = cx('inline-flex items-center justify-center gap-1 rounded-pill bg-surface font-bold text-ink-2', small ? 'min-h-7 min-w-9 px-2 text-sm' : 'min-h-9 min-w-11 px-2.5 text-lg');
  const ring = (inner: string, outer?: string) => ({ boxShadow: outer ? `inset 0 0 0 2px ${inner}, 0 0 0 2px ${outer}` : `inset 0 0 0 2px ${inner}` });
  const hit = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill transition-transform duration-150 active:scale-90 motion-reduce:transition-none';

  return (
    <div className={cx('flex flex-wrap items-center gap-x-1', align === 'end' && 'justify-end')} data-reactions>
      {mine ? (
        <button type="button" className={hit} aria-pressed="true" aria-label={same ? `Both of you: ${spoken(mine)}. Tap to take yours back` : `Your reaction: ${spoken(mine)}`} onClick={() => choose(mine)}>
          <span className={cx(face, (minePops || (same && theirsPops)) && 'uck-pop')} style={ring(me.color, same ? partner?.color : undefined)}>
            <span aria-hidden="true">{mine}</span>
            {same ? <span aria-hidden="true" className="nums text-xs">×2</span> : null}
          </span>
        </button>
      ) : null}
      {theirs && !same ? (
        <button type="button" className={hit} aria-pressed="false" aria-label={`${possessive(partner?.name)} reaction: ${spoken(theirs)}. Tap to agree`} onClick={() => choose(theirs)}>
          <span className={cx(face, theirsPops && 'uck-pop')} style={ring(partner?.color ?? 'var(--oh-line-strong)')} aria-hidden="true">{theirs}</span>
        </button>
      ) : null}

      {choosing ? (
        <span role="group" aria-label="Choose a reaction" className={cx('flex flex-wrap items-center rounded-card bg-surface-2 px-1', align === 'end' && 'justify-end')}>
          {palette.map((emoji) => (
            <button key={emoji} type="button" className={cx(hit, 'text-xl', emoji === mine && 'bg-tone-soft')} aria-pressed={emoji === mine} aria-label={spoken(emoji)} onClick={() => choose(emoji)}>
              <span aria-hidden="true">{emoji}</span>
            </button>
          ))}
          <button type="button" className={cx(hit, 'text-ink-2')} aria-label="More emoji" onClick={() => setPicking(true)}>
            <Plus className="size-5" strokeWidth={2.6} aria-hidden="true" />
          </button>
          <button type="button" className={cx(hit, 'text-ink-3')} aria-label="Close reactions" onClick={() => setChoosing(false)}>
            <X className="size-4" strokeWidth={2.6} aria-hidden="true" />
          </button>
        </span>
      ) : (
        <button type="button" className={cx(hit, 'text-ink-3')} aria-expanded="false" aria-label={mine ? 'Change your reaction' : 'React'} onClick={() => setChoosing(true)}>
          <SmilePlus className={small ? 'size-[1.125rem]' : 'size-5'} strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
      <Sheet open={picking} onClose={() => setPicking(false)} title="React with anything">
        <EmojiPicker label="Reaction" value={mine} onChange={choose} />
      </Sheet>
    </div>
  );
}
