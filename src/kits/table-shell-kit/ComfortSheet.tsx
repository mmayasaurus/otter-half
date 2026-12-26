// How the table feels to me (spec 4.13). Every change is saved and applied at once.
import type { ComponentType, ReactElement, ReactNode } from 'react';
import { usePartner } from '@/core/sdk';
import { go } from '@/core/nav';
import { Button, SegmentedControl, Switch, cx } from '@/core/ui';
import { useComfort } from '@/kits/table-core-kit';
import type { Comfort } from '@/kits/table-core-kit';
import { SheetOrInline } from './small/SheetOrInline';
import type { ComfortCards, ComfortLook } from './types';

export interface ComfortSheetProps {
  open?: boolean;
  onClose?(): void;
  looks?: ComfortLook[];
  cards?: ComfortCards;
  extra?: ComponentType;
}

function Group({ title, children }: { title: string; children: ReactNode }): ReactElement {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-display text-lg">{title}</h3>
      {children}
    </section>
  );
}

function Labelled({ label, help, children }: { label: string; help?: string; children: ReactNode }): ReactElement {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-semibold" aria-hidden="true">{label}</span>
      {children}
      {help && <span className="text-sm text-ink-2">{help}</span>}
    </div>
  );
}

const SPEEDS: { value: string; label: string; speed: Comfort['speed'] }[] = [
  { value: '0.5', label: '0.5×', speed: 0.5 }, { value: '1', label: '1×', speed: 1 }, { value: '2', label: '2×', speed: 2 },
  { value: 'off', label: 'Off', speed: 'off' },
];

export function ComfortSheet({ open, onClose, looks, cards, extra: Extra }: ComfortSheetProps = {}): ReactElement {
  const [comfort, set] = useComfort();
  const partner = usePartner();
  const four = cards === true || (typeof cards === 'object' && cards.fourColour === true);
  const large = cards === true || (typeof cards === 'object' && cards.largeIndex === true);
  return (
    <SheetOrInline open={open} onClose={onClose} title="Comfort">
      <Group title="Moves">
        <Labelled label="Confirm my moves" help="Auto asks when you're playing at your own pace and skips it when you're both here.">
          <SegmentedControl
            label="Confirm my moves" value={comfort.confirm} onChange={(confirm) => set({ confirm })}
            options={[{ value: 'auto', label: 'Auto' }, { value: 'always', label: 'Always' }, { value: 'never', label: 'Never' }]}
          />
        </Labelled>
        <Switch label="Drag pieces" description="Tapping always works too." value={comfort.drag} onChange={(drag) => set({ drag })} />
        <Switch label="Play forced moves for me" description="When there is only one thing to do." value={comfort.autoForced} onChange={(autoForced) => set({ autoForced })} />
        <Labelled label="Learner hints" help="Auto shows them for your first few games.">
          <SegmentedControl
            label="Learner hints" value={comfort.learnerHints} onChange={(learnerHints) => set({ learnerHints })}
            options={[{ value: 'auto', label: 'Auto' }, { value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]}
          />
        </Labelled>
      </Group>
      <Group title="Pace">
        <Labelled label="Animation speed">
          <SegmentedControl
            label="Animation speed" value={String(comfort.speed)} options={SPEEDS.map(({ value, label }) => ({ value, label }))}
            onChange={(v) => set({ speed: SPEEDS.find((s) => s.value === v)!.speed })}
          />
        </Labelled>
      </Group>
      <Group title="Hands">
        <Switch label="Left-handed layout" description="Swaps the buttons under the board." value={comfort.leftHanded} onChange={(leftHanded) => set({ leftHanded })} />
      </Group>
      {(four || large) && (
        <Group title="Cards">
          {four && <Switch label="Four-colour suits" value={comfort.fourColourSuits} onChange={(fourColourSuits) => set({ fourColourSuits })} />}
          {large && <Switch label="Large corner numbers" value={comfort.largeIndex} onChange={(largeIndex) => set({ largeIndex })} />}
        </Group>
      )}
      {(looks?.length || Extra) && (
        <Group title="Look">
          {looks?.map((look) => <LookRow key={look.key} look={look} value={comfort[look.key]} onPick={(id) => set({ [look.key]: id })} />)}
          {Extra && <Extra />}
        </Group>
      )}
      <div className="rounded-control bg-surface-2 p-3 text-sm text-ink-2">
        <p>These are yours alone. {partner ? `${partner.name}'s` : "Your other half's"} table can look different.</p>
        <Button variant="ghost" size="sm" className="mt-1 -ml-2 justify-start px-2 text-left" onClick={() => go('/settings')}>Sound, buzz and motion are in Settings</Button>
      </div>
    </SheetOrInline>
  );
}

function LookRow({ look, value, onPick }: { look: ComfortLook; value: string; onPick(id: string): void }): ReactElement {
  const known = look.options.some((o) => o.id === value);
  const pick = (from: number, step: number, root: HTMLElement): void => {
    const next = (from + step + look.options.length) % look.options.length;
    onPick(look.options[next]!.id);
    root.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  };
  return (
    <Labelled label={look.label}>
      <div role="radiogroup" aria-label={look.label} className="flex flex-wrap gap-2">
        {look.options.map((o, i) => {
          const on = known ? o.id === value : i === 0;
          const Swatch = o.swatch;
          return (
            <button
              key={o.id} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} onClick={() => onPick(o.id)}
              onKeyDown={(e) => {
                const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
                if (!step) return;
                e.preventDefault();
                pick(i, step, e.currentTarget.parentElement!);
              }}
              className="flex w-[72px] flex-col items-center gap-1 rounded-control p-1 text-xs font-semibold"
            >
              <span className={cx('flex size-14 items-center justify-center overflow-hidden rounded-control border-2 bg-surface-2', on ? 'border-primary ring-2 ring-primary-soft' : 'border-line')}>
                {Swatch ? <Swatch /> : <span aria-hidden="true" className="font-display text-lg">{o.label.charAt(0)}</span>}
              </span>
              <span className={cx('w-full truncate text-center', on && 'text-primary')}>{on ? `✓ ${o.label}` : o.label}</span>
            </button>
          );
        })}
      </div>
    </Labelled>
  );
}
