// Row primitives, so every section of the Locker looks and behaves the same (spec 3.3, section 9). Real inputs, real
// labels. A row whose `onChange` returns a promise says so itself when saving fails, with a way to try again.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent, ReactElement, ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'wouter';
import { useReducedMotion } from '@/core/fx';
import { LABEL } from '@/core/copy';
import { useConnection } from '@/core/sdk';
import type {
  ActionRowProps, ChoiceRowProps, HoldButtonProps, InfoNoteProps, LinkRowProps, SegmentRowProps, SettingsGroupProps,
  SwitchRowProps, TimeRowProps,
} from '../types';
import { str } from '../strings';
import { IconTile } from './icons';
import './locker.css';

const KEPT_MS = 1_500;

/** Runs a save; without a connection it notes that the change waits on this phone; when it fails, `line` says so and offers to try again. The value itself goes back by itself. */
export function useSave(): { save(run: () => unknown): void; line: ReactElement | null } {
  const { online } = useConnection();
  const offline = useRef(!online);
  offline.current = !online;
  const [failed, setFailed] = useState<(() => unknown) | null>(null);
  const [kept, setKept] = useState(false);
  const save = useCallback((run: () => unknown) => {
    setFailed(null);
    Promise.resolve()
      .then(run)
      .then(() => setKept(offline.current), () => setFailed(() => run));
  }, []);
  useEffect(() => {
    if (!kept) return;
    const timer = setTimeout(() => setKept(false), KEPT_MS);
    return () => clearTimeout(timer);
  }, [kept]);
  const line = !failed ? (kept ? <p role="status" className="px-4 pb-2 text-sm text-ink-2">{str('save.local')}</p> : null) : (
    <p role="alert" className="flex flex-wrap items-center gap-x-2 px-4 pb-2 text-sm lk-clay">
      {str('save.failed')}
      <button type="button" className="min-h-11 font-bold underline" onClick={() => save(failed)}>
        {LABEL.tryAgain}
      </button>
    </p>
  );
  return { save, line };
}

export function SettingsGroup({ title, note, children }: SettingsGroupProps): ReactElement {
  return (
    <section className="lk mt-6 first:mt-0">
      {title && <h2 className="mb-2 px-1 text-lg">{title}</h2>}
      <div className="lk-rows overflow-hidden rounded-card border border-line bg-surface">{children}</div>
      {note && <p className="mt-2 px-1 text-sm text-ink-2">{note}</p>}
    </section>
  );
}

const NATIVE_SWITCH = typeof HTMLInputElement !== 'undefined' && 'switch' in HTMLInputElement.prototype;
/** React has no type for the attribute that asks iOS for its own switch. */
const SWITCH_ATTR = { switch: '' };

export function SwitchInput(p: {
  id?: string; value: boolean; disabled?: boolean; describedBy?: string; label?: string; onChange(v: boolean): void;
}): ReactElement {
  return (
    <input
      {...SWITCH_ATTR}
      id={p.id}
      type="checkbox"
      role="switch"
      className={NATIVE_SWITCH ? 'lk-switch-native' : 'lk-switch'}
      checked={p.value}
      disabled={p.disabled}
      aria-label={p.label}
      aria-describedby={p.describedBy}
      onChange={(e) => p.onChange(e.currentTarget.checked)}
    />
  );
}

export function SwitchRow({ label, hint, value, onChange, disabled, disabledWhy }: SwitchRowProps): ReactElement {
  const id = useId();
  const { save, line } = useSave();
  const below = (disabled && disabledWhy) || hint;
  return (
    <div className="lk">
      <label htmlFor={id} className="lk-row">
        <span className={disabled ? 'lk-row__text lk-off' : 'lk-row__text'}>
          <span className="lk-label block">{label}</span>
          {below && <span id={`${id}h`} className="lk-hint block">{below}</span>}
        </span>
        <SwitchInput
          id={id} value={value} disabled={disabled} describedBy={below ? `${id}h` : undefined}
          onChange={(v) => save(() => onChange(v))}
        />
      </label>
      {line}
    </div>
  );
}

export function ChoiceRow<T extends string>({ label, value, options, onChange }: ChoiceRowProps<T>): ReactElement {
  const name = useId();
  const { save, line } = useSave();
  return (
    // The divider sits on a box around the fieldset: browsers draw a fieldset's own from half-way down its legend.
    <div className="lk">
      <fieldset className="lk-set">
        <legend className="px-4 pt-3 text-sm font-bold text-ink-2">{label}</legend>
        <div className="lk-rows">
          {options.map((o) => (
            <label key={o.value} className="lk-row cursor-pointer">
              <span className="lk-row__text">
                <span className="lk-label block">{o.label}</span>
                {o.hint && <span className="lk-hint block">{o.hint}</span>}
              </span>
              <input
                type="radio" className="lk-dot" name={name} value={o.value} checked={o.value === value}
                onChange={() => save(() => onChange(o.value))}
              />
            </label>
          ))}
        </div>
      </fieldset>
      {line}
    </div>
  );
}

/** The bare segments, for rows that put something of their own underneath. */
export function Segments<T extends string>(p: {
  label: string; value: T | null; options: { value: T; label: string }[]; onChange(v: T): void; describedBy?: string; hideLabel?: boolean;
  disabled?: boolean;
}): ReactElement {
  const name = useId();
  return (
    <fieldset className="lk-set" aria-describedby={p.describedBy} disabled={p.disabled}>
      <legend className={p.hideLabel ? 'sr-only' : 'lk-label mb-2 p-0'}>{p.label}</legend>
      <div className={p.disabled ? 'lk-segments lk-off' : 'lk-segments'}>
        {p.options.map((o) => (
          <label key={o.value} className="lk-segment">
            <input type="radio" name={name} value={o.value} checked={o.value === p.value} onChange={() => p.onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SegmentRow<T extends string>({ label, value, options, onChange }: SegmentRowProps<T>): ReactElement {
  const { save, line } = useSave();
  return (
    <div className="lk lk-fit">
      <div className="lk-row" data-stack="true">
        <Segments label={label} value={value} options={options} onChange={(v) => save(() => onChange(v))} />
      </div>
      {line}
    </div>
  );
}

export function TimeRow({ label, value, onChange, clearable }: TimeRowProps): ReactElement {
  const id = useId();
  const { save, line } = useSave();
  return (
    <div className="lk">
      <div className="lk-row flex-wrap">
        <label htmlFor={id} className="lk-row__text lk-time-label lk-label">{label}</label>
        {clearable && value !== null && (
          <button type="button" className="min-h-11 px-2 text-sm font-bold text-ink-2 underline" onClick={() => save(() => onChange(null))}>
            {str('time.clear')}
          </button>
        )}
        <input
          id={id} type="time" className="lk-time" value={value ?? ''}
          onChange={(e) => {
            const next = e.currentTarget.value;
            if (/^\d\d:\d\d$/.test(next)) save(() => onChange(next));
          }}
        />
      </div>
      {line}
    </div>
  );
}

export function LinkRow({ label, value, link, icon }: LinkRowProps): ReactElement {
  return (
    <Link href={link} className="lk lk-row">
      {icon && <IconTile icon={icon} />}
      <span className="lk-row__text lk-label">{label}</span>
      {value && <span className="lk-value">{value}</span>}
      <ChevronRight size={18} aria-hidden="true" className="flex-none text-ink-3" />
    </Link>
  );
}

export function ActionRow({ label, hint, onPress, tone = 'plain', disabled, disabledWhy }: ActionRowProps): ReactElement {
  const id = useId();
  const { save, line } = useSave();
  const below = (disabled && disabledWhy) || hint;
  return (
    <div className="lk">
      <button
        type="button" className="lk-row" disabled={disabled} aria-describedby={below ? id : undefined}
        onClick={() => save(onPress)}
      >
        <span className={disabled ? 'lk-row__text lk-off' : 'lk-row__text'}>
          <span className={tone === 'calm-danger' ? 'lk-label lk-clay block' : 'lk-label block'}>{label}</span>
          {below && <span id={id} className="lk-hint block">{below}</span>}
        </span>
      </button>
      {line}
    </div>
  );
}

export function InfoNote({ tone = 'plain', children }: InfoNoteProps): ReactElement {
  return (
    <p className={tone === 'calm' ? 'mt-4 rounded-card bg-surface-2 px-4 py-3 text-[0.9375rem] text-ink-2' : 'mt-4 px-1 text-sm text-ink-2'}>
      {children}
    </p>
  );
}

const TAP_WINDOW_MS = 6_000;

/** Holding confirms; so do two taps on the quiet button underneath, for anyone who cannot or would rather not hold. */
export function HoldButton({ label, holdMs = 1500, onConfirm, tone = 'plain', disabled }: HoldButtonProps & { disabled?: boolean }): ReactElement {
  const still = useReducedMotion();
  const [state, setState] = useState<'idle' | 'holding' | 'done'>('idle');
  const [armed, setArmed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const tapTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => {
    clearTimeout(timer.current);
    clearTimeout(tapTimer.current);
  }, []);

  // Whatever makes the button rest (no connection, changes still waiting) also lets go of a hold that has begun.
  useEffect(() => {
    if (!disabled) return;
    clearTimeout(timer.current);
    setState((s) => (s === 'holding' ? 'idle' : s));
    setArmed(false);
  }, [disabled]);

  const confirm = () => {
    setState('done');
    setArmed(false);
    onConfirm();
  };
  const start = () => {
    if (disabled || state === 'holding') return;
    setState('holding');
    timer.current = setTimeout(confirm, holdMs);
  };
  const stop = () => {
    clearTimeout(timer.current);
    setState((s) => (s === 'holding' ? 'idle' : s));
  };
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    start();
  };
  const key = (e: KeyboardEvent) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      start();
    }
  };
  const tap = () => {
    if (armed) {
      clearTimeout(tapTimer.current);
      confirm();
      return;
    }
    setArmed(true);
    tapTimer.current = setTimeout(() => setArmed(false), TAP_WINDOW_MS);
  };
  return (
    <div className="lk" data-still={still}>
      <button
        type="button" className="lk-hold" data-tone={tone} data-holding={state === 'holding'} disabled={disabled}
        style={{ ['--lk-hold' as string]: `${holdMs}ms` }}
        onPointerDown={down} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
        onKeyDown={key} onKeyUp={stop} onBlur={stop} onContextMenu={(e) => e.preventDefault()}
      >
        {label}
      </button>
      <button type="button" disabled={disabled} className="mt-1 min-h-11 w-full text-sm font-bold text-ink-2 underline disabled:opacity-55" onClick={tap}>
        {armed ? str('hold.again') : str('hold.twice')}
      </button>
      <span role="status" className="sr-only">
        {state === 'holding' ? str('hold.keep') : state === 'done' ? str('hold.done') : ''}
      </span>
    </div>
  );
}

/** One quiet line where a group has nothing to switch. */
export function RowText({ children }: { children: ReactNode }): ReactElement {
  return <p className="px-4 py-3 text-[0.9375rem] text-ink-2">{children}</p>;
}
