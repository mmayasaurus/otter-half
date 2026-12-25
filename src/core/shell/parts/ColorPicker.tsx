// The colour a partner is known by across the app: rings around avatars, chat bubbles, game pieces.
import { Check } from 'lucide-react';
import { MEMBER_COLORS } from '@/core/ui';
import { haptics } from '@/core/fx';

export function ColorPicker({ value, onChange, taken }: { value: string; onChange: (color: string) => void; taken?: { color: string; name: string } | null }) {
  const clash = taken && taken.color.toLowerCase() === value.toLowerCase();
  return (
    <fieldset>
      <legend className="mb-2 font-extrabold text-ink">Your colour</legend>
      <div role="radiogroup" aria-label="Your colour" className="grid grid-cols-4 justify-items-center gap-x-2 gap-y-3">
        {MEMBER_COLORS.map((c) => {
          const on = c.color.toLowerCase() === value.toLowerCase();
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={c.name}
              onClick={() => {
                haptics.light();
                onChange(c.color);
              }}
              className="flex min-w-16 flex-col items-center gap-1 rounded-control p-1"
            >
              <span
                className="grid h-12 w-12 place-items-center rounded-full border-[3px] border-surface shadow-card transition-transform"
                style={{ backgroundColor: c.color, outline: on ? '3px solid var(--oh-ink)' : undefined, transform: on ? 'scale(1.06)' : undefined }}
              >
                {on && <Check size={22} strokeWidth={3.4} aria-hidden="true" className="text-white drop-shadow-[0_1px_1px_rgb(0_0_0/0.55)]" />}
              </span>
              <span className="text-[0.78rem] font-bold leading-tight text-ink-2">{c.name}</span>
            </button>
          );
        })}
      </div>
      {clash && <p className="mt-2 text-sm text-ink-2">{taken.name} has this one too. That is fine, but two colours are easier to tell apart in games.</p>}
    </fieldset>
  );
}
