// Twenty-four plain facts about a day, at most eight at a time (spec 3.2, card 3).
import type { ReactNode } from 'react';
import { haptics } from '@/core/fx';
import { cx, toast } from '@/core/ui';
import { TAGS, TAG_GROUPS } from '../content/tags';
import { LIMITS } from '../types';

export function TagGrid({ value, onChange }: { value: readonly string[]; onChange(next: string[]): void }): ReactNode {
  const toggle = (id: string): void => {
    if (value.includes(id)) return onChange(value.filter((t) => t !== id));
    if (value.length >= LIMITS.tags) {
      toast('Eight is the limit. Pick the ones that matter most.', { key: 'pet-checkin:tags' });
      return undefined;
    }
    haptics.light();
    return onChange([...value, id]);
  };
  return (
    <div className="grid gap-4">
      {TAG_GROUPS.map((group) => (
        <div key={group} role="group" aria-label={group}>
          <p className="mb-1.5 text-sm font-bold text-ink-2" aria-hidden="true">{group}</p>
          <div className="grid grid-cols-3 gap-2">
            {TAGS.filter((t) => t.group === group).map((t) => {
              const on = value.includes(t.id);
              return (
                <button key={t.id} type="button" aria-pressed={on} onClick={() => toggle(t.id)}
                  className={cx('flex min-h-16 min-w-16 flex-col items-center justify-center gap-0.5 rounded-control border-2 px-1 py-1.5 text-center text-sm font-bold leading-tight transition-transform active:scale-95',
                    on ? 'border-cove bg-cove-soft text-ink' : 'border-line bg-surface text-ink-2')}>
                  <span aria-hidden="true" className="text-xl leading-none">{t.icon}</span>{t.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
