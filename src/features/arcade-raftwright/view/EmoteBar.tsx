// Four emotes, one of them armed. With nothing selected, a tap on an empty cell drops the armed one there.
import { cx } from '@/core/ui';
import { EMOTES, copy } from '../content';
import type { EmoteId } from '../logic/types';

export function EmoteBar({ armed, onArm }: { armed: EmoteId; onArm: (id: EmoteId) => void }) {
  return (
    <div className="flex h-12 flex-none items-center gap-1.5 px-2.5" role="radiogroup" aria-label={copy.shared.emotes} data-testid="rw-emotes">
      {EMOTES.map(({ id, emoji, label }) => (
        <button
          key={id} type="button" role="radio" aria-checked={armed === id} aria-label={label} onClick={() => onArm(id)}
          data-testid={`rw-emote-${id}`}
          className={cx(
            'flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-pill border-2 px-2 text-sm font-bold',
            armed === id ? 'flex-[2.4] border-primary bg-primary-soft' : 'flex-1 border-line bg-surface',
          )}
        >
          <span aria-hidden="true" className="text-lg leading-none">{emoji}</span>
          {armed === id && <span className="truncate" aria-hidden="true">{label}</span>}
        </button>
      ))}
    </div>
  );
}
